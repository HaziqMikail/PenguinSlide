import { CONFIG, levelForDistance, speedForDistance, zoneAt } from '../config.js';
import { PATTERNS } from './patterns.js';

// Seeded RNG (mulberry32).
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  return next;
}

const HALF_X = CONFIG.slope.width / 2 - 0.8;
const clampX = (x) => Math.max(-CONFIG.fair.slopeHalf, Math.min(CONFIG.fair.slopeHalf, x));

// Max speed the player can have in a chunk at distance d (includes ice boost).
export function maxSpeedAt(d, hasIce) {
  const s = speedForDistance(d + CONFIG.chunk.length);
  return hasIce ? s * CONFIG.ice.boost : s;
}
export const jumpDistance = (speed) => (2 * CONFIG.jump.liftOff / CONFIG.jump.gravity) * speed;

function mirrorPattern(p) {
  const flipX = (x) => -x;
  return {
    ...p, mirrored: !p.mirrored,
    entryX: [-p.entryX[1], -p.entryX[0]], exitX: [-p.exitX[1], -p.exitX[0]],
    path: p.path.map(([z, x]) => [z, flipX(x)]),
    objects: p.objects.map((o) => ({ ...o, x: flipX(o.x) })),
  };
}

// Same pattern with every obstacle row moved along z by `off` (keeps objects inside the chunk).
function shiftPattern(p, off) {
  if (!off || p.calm || !p.objects.length) return p;
  const zs = p.objects.map((o) => o.z);
  const lo = Math.min(...zs) + off, hi = Math.max(...zs) + off + (p.objects.some((o) => o.type === 'gap') ? 6 : 0);
  if (lo < 6 || hi > 36) return null;
  return {
    ...p, shifted: off,
    path: p.path.map(([z, x], i, a) => (i === 0 || i === a.length - 1 ? [z, x] : [z + off, x])),
    objects: p.objects.map((o) => ({ ...o, z: o.z + off })),
  };
}
const SHIFTS = [0, -8, 8, -14, 14];

// Corridor x at local z for a path of [z, x] points.
export function pathXOf(pts, z) {
  if (z <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (z <= pts[i][0]) {
      const [za, xa] = pts[i - 1], [zb, xb] = pts[i];
      return xa + (xb - xa) * ((z - za) / (zb - za));
    }
  }
  return pts[pts.length - 1][1];
}

// Cave version of a pattern: trees become ice spikes / boulders, snowmen become boulders (deterministic by position).
function caveify(p) {
  const swap = (o) => {
    if (o.type === 'tree') return { ...o, type: (Math.round(o.x * 3) + Math.round(o.z)) % 3 === 0 ? 'boulder' : 'spike' };
    if (o.type === 'snowman') return { ...o, type: 'boulder' };
    return o;
  };
  return { ...p, cave: true, objects: p.objects.map(swap) };
}

export class Generator {
  constructor(seed) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.rng = makeRng(this.seed);
    this.index = 0;
    this.openUntil = 0;         // chunks below this index are forced open (lead-in for mid-run starts)
    this.prevExit = 0;          // corridor centre at the end of the previous chunk
    this.sinceRow = 1e3;        // distance from the last obstacle row to the current chunk start
    this.rowX = 0;              // corridor x at that row
    this.sinceBump = 1e3;       // distance since the last bump (bumps launch the penguin)
    this.sinceIce = 1e3;        // distance from the end of the last ice patch to the chunk start
    this.iceTail = [];          // every ice patch of recent chunks as { x, gap } (gap = distance from patch end to the current chunk start)
    this.lastPattern = null;
    this.lastWasHard = false;
  }

  // Pick a weighted random item.
  pick(list, rng = this.rng) {
    let total = 0;
    for (const p of list) total += p.w;
    let r = rng() * total;
    for (const p of list) { r -= p.w; if (r <= 0) return p; }
    return list[list.length - 1];
  }

  // Distinct obstacle rows of a pattern (ice and harmless bumps are not rows).
  rowsOf(p) {
    const zs = [...new Set(p.objects.filter((o) => o.type !== 'ice' && o.type !== 'bump').map((o) => o.z))].sort((a, b) => a - b);
    return zs.map((z) => ({ z, x: this.pathX(p, z), gap: p.objects.some((o) => o.z === z && o.type === 'gap') }));
  }

  // Fairness check of `p` against the current state (rules 1-5, plan section 5).
  isFair(p, startDist) {
    const F = CONFIG.fair, steerMax = CONFIG.steer.maxLateralSpeed;
    const vmax = speedForDistance(startDist + p.length);          // fastest speed in this chunk
    const rows = this.rowsOf(p);
    const ice = p.objects.find((o) => o.type === 'ice');
    const iceEnd = ice ? ice.z + ice.len : -1;
    const iceAhead = this.sinceIce < 90;                          // boosted speed carries into this chunk

    // Rule 1: a clear corridor of at least 3.2 units at every row.
    for (const r of rows) if (!r.gap && !this.corridorOpen(p, r.z, r.x)) return false;

    // A booster at the end of the previous chunk leaves the player in its lane: the first row here must be reachable from every such lane.
    if (rows.length) {
      for (const t of this.iceTail) {
        const dzI = t.gap + rows[0].z, v = vmax * CONFIG.ice.boost;
        if (dzI < 90 && Math.abs(rows[0].x - t.x) > steerMax * F.iceLateralFactor * (dzI / v) * F.lateralFactor) return false;
      }
    }

    let prevZ = -this.sinceRow, prevX = this.rowX;
    for (const r of rows) {
      const boosted = (ice && iceEnd < r.z) || (iceAhead && !ice);
      const v = boosted ? vmax * CONFIG.ice.boost : vmax;
      const dz = r.z - prevZ, dx = Math.abs(r.x - prevX);
      // Rule 2: reaction distance (a row straight behind the same lane needs no new reaction).
      if (dz < Math.max(F.minReaction, v * F.reactionTime) && dx > 0.5) return false;
      // Rule 3: the lateral shift must be reachable in the time between rows.
      if (!r.gap && dx > steerMax * (dz / v) * F.lateralFactor) return false;
      // Rule 4/5: a crevasse needs room to line up.
      if (r.gap && (dz < Math.max(F.minReaction, v * F.reactionTime))) return false;
      prevZ = r.z; prevX = r.x;
    }
    // Rule 5: no row right after an ice patch (boosted speed, no time to react).
    if (iceAhead && rows.length) {
      const need = vmax * CONFIG.ice.boost * F.reactionTime;
      if (this.sinceIce + rows[0].z < need) return false;
    }
    if (ice) {
      const after = rows.filter((r) => r.z > iceEnd);
      if (after.length && after[0].z - iceEnd < vmax * CONFIG.ice.boost * F.reactionTime) return false;
      if (rows.some((r) => r.z < iceEnd + 0.1 && r.z > ice.z - 6)) return false;
    }
    // Rule 5: a bump launches the penguin, so jump rows (gap / rock / hole) never follow one closely.
    const jumpRow = p.objects.find((o) => o.type === 'gap' || o.type === 'rock' || o.type === 'hole');
    const bump = p.objects.find((o) => o.type === 'bump');
    if (jumpRow && this.sinceBump < 60) return false;
    if (jumpRow && bump) return false;
    // Rule 4: gap length must be jumpable (<= jump distance x 0.8).
    for (const o of p.objects) {
      if (o.type === 'gap' && this.gapLength(startDist) > jumpDistance(vmax) * F.jumpFactor) return false;
    }
    return true;
  }

  gapLength(dist) {
    const F = CONFIG.fair;
    const speed = maxSpeedAt(dist, false);
    const cap = jumpDistance(speed) * F.jumpFactor;
    return Math.max(F.gapMin, Math.min(F.gapMax, cap * 0.75));
  }

  // Is there an open lane at least corridorMin wide at path point (z,x)?
  corridorOpen(p, z, x) {
    const half = CONFIG.fair.corridorMin / 2;
    for (const o of p.objects) {
      if (o.type === 'ice' || o.type === 'bump') continue;
      if (Math.abs(o.z - z) > (o.type === 'gap' ? 0 : 1.2)) continue;
      if (o.type === 'gap' || (o.type === 'rock' && p.pathJumps)) continue; // jumped, not dodged
      const r = o.type === 'wall' ? (o.w ?? 4) / 2 : CONFIG.obstacles[o.type].r;
      if (x + half > o.x - r && x - half < o.x + r) return false;
    }
    return true;
  }

  pathX(p, z) { return pathXOf(p.path, z); }

  // Build the next chunk description. Returns a plain-data chunk spec.
  next() {
    const idx = this.index++;
    const startDist = idx * CONFIG.chunk.length;
    const level = levelForDistance(startDist);
    const rng = this.rng;
    const cave = zoneAt(startDist) === 'cave';
    let chosen = null;

    // Fresh start: first 60 units are open slope with presents, then a simple tree gate.
    if (idx === 0 || idx < this.openUntil) chosen = this.find('open_slope');
    else if (idx === 1) chosen = cave ? caveify(this.find('tree_gate_c')) : this.find('tree_gate_c');
    else {
      const calm = idx % CONFIG.chunk.calmEvery === 0;
      const pool = PATTERNS.filter((p) => p.minLevel <= level && (calm ? p.calm : true) && !(p.id === this.lastPattern && !p.calm));
      const weighted = pool.map((p) => {
        let w = p.weight * (1 + (p.minLevel > 0 ? level * 0.15 * p.minLevel : 0));
        if (p.hasIce) w *= CONFIG.boost.patternBase + CONFIG.boost.patternPerLevel * level;   // ice patterns are rare at the start
        if (cave && p.hasIce) w *= 1 + CONFIG.cave.extraIce * 3;       // the icy floor: more ice patches
        if (cave && p.cave === false) w = 0;                           // outside-only patterns
        if (!cave && p.caveOnly) w = 0;
        return { p, w };
      }).filter((x) => x.w > 0);
      for (let tries = 0; tries < 12 && !chosen; tries++) {
        const { p } = this.pick(weighted);
        const src = cave ? caveify(p) : p;
        const base = src.noMirror ? [src] : (rng() < 0.5 ? [src, mirrorPattern(src)] : [mirrorPattern(src), src]);
        const off = SHIFTS[(rng() * SHIFTS.length) | 0];
        const cands = [];
        for (const b of base) { for (const o of [off, ...SHIFTS]) { const c = shiftPattern(b, o); if (c) cands.push(c); } }
        for (const c of cands) if (this.isFair(c, startDist)) { chosen = c; break; }
      }
      if (!chosen) chosen = this.find('open_slope'); // last resort (an open slope has no obstacles to swap)
    }
    return this.finish(chosen, idx, startDist, level);
  }

  find(id) { return PATTERNS.find((p) => p.id === id); }

  fillGaps(p, finalObjects) {
    const maxGap = CONFIG.boost.fillMaxGap, rng = this.rng, L = p.length;
    const xs = [this.prevExit, ...p.path.map((q) => q[1])];
    const bandLo = Math.min(...xs) - 3, bandHi = Math.max(...xs) + 3;
    const zs = finalObjects.filter((o) => o.type !== 'ice').map((o) => o.z).sort((a, b) => a - b);
    let prev = -this.sinceRow;
    const add = (z) => {
      for (let t = 0; t < 30; t++) {
        const x = rng.range(-HALF_X, HALF_X);
        if (x > bandLo && x < bandHi) continue;
        if (finalObjects.some((o) => o.type !== 'ice' && Math.hypot(o.x - x, o.z - z) < 3)) continue;
        finalObjects.push({ type: 'bump', x, z, fill: true });
        return true;
      }
      return false;
    };
    for (const z of [...zs, L + maxGap]) {
      while (z - prev > maxGap) {
        const at = prev + maxGap * 0.5 + (z - prev - maxGap) * 0.5;
        if (at > 1 && at < L - 1) add(at);
        prev = at;
      }
      prev = Math.max(prev, z);
    }
  }

  // Extra ice boosters anywhere across the slope (sides included). More as the level rises.
  // Off the corridor they are optional risk (the declared safe path never crosses them);
  // on the corridor they are only allowed in chunks with no obstacle rows.
  boosters(p, objects, idx, level) {
    const B = CONFIG.boost, F = CONFIG.fair, W = CONFIG.ice.width, rng = this.rng;
    if (idx < B.startChunk || p.hasIce || objects.some((o) => o.type === 'gap')) return [];
    let n = 0;
    if (rng() < Math.min(B.maxChance, B.baseChance + B.perLevel * level + (p.cave ? B.caveBonus : 0))) n++;
    if (level >= B.secondFromLevel && rng() < Math.min(B.secondMax, B.secondPerLevel * (level - B.secondFromLevel + 1))) n++;
    if (!n) return [];
    // Booster lanes must stay clear of obstacles for the boosted reaction distance, so too many at once would leave
    // no room for obstacles at all. Cap the lanes that are still active (this chunk + the tail of earlier ones).
    const active = () => this.iceTail.filter((t) => t.gap < 60).length + out.length;
    const hasRows = this.rowsOf({ ...p, objects }).length > 0;
    const xs = [this.prevExit, ...p.path.map((q) => q[1])];
    const bandLo = Math.min(...xs), bandHi = Math.max(...xs);
    const need = F.corridorMin / 2 + W / 2 + B.margin;
    const solid = objects.filter((o) => o.type !== 'ice');
    const out = [];
    for (let k = 0; k < n; k++) {
      if (active() >= B.maxActiveLanes) break;
      for (let t = 0; t < 24; t++) {
        const len = rng.range(B.minLen, B.maxLen + level * B.lenPerLevel);
        const x = rng.range(-B.xRange, B.xRange), zMax = p.length - len - 1;
        if (zMax < 2) continue;
        const z = rng.range(2, zMax);
        const offBand = x < bandLo - need || x > bandHi + need;
        if (!offBand && hasRows) continue;
        const overlap = (o) => Math.abs(o.x - x) < W + 0.5 && z < o.z + o.len + 1 && o.z < z + len + 1;
        if (objects.some((o) => o.type === 'ice' && overlap(o)) || out.some(overlap)) continue;
        if (solid.some((o) => z - 3 < o.z && o.z < z + len + 3 && Math.abs(o.x - x) < W / 2 + (o.type === 'wall' ? (o.w ?? 4) / 2 : (CONFIG.obstacles[o.type]?.r ?? 1)) + 1)) continue;
        // Fairness: after the booster the player carries boosted speed with slippery steering. The next row must be
        // far enough for the reaction rule, and its corridor reachable from the booster lane.
        const startDist = idx * CONFIG.chunk.length, vmax = speedForDistance(startDist + p.length);
        const next = this.rowsOf({ ...p, objects }).find((r) => r.z > z + len - 0.5);
        if (next) {
          const dz = next.z - (z + len), v = vmax * CONFIG.ice.boost;
          if (dz < Math.max(F.minReaction, v * F.reactionTime)) continue;
          if (Math.abs(next.x - x) > CONFIG.steer.maxLateralSpeed * F.iceLateralFactor * (dz / v) * F.lateralFactor) continue;
        }
        out.push({ type: 'ice', x, z, len, booster: true, offBand });
        break;
      }
    }
    return out;
  }

  // Scatter single trees / rocks / holes / snowmen so there is never a long empty stretch.
  // Positions are stratified along z (one per slice), kept clear of the whole corridor band,
  // of obstacle rows, crevasses and ice patches, and at least `guarantee` always get placed.
  scatter(p, objects, idx, level) {
    const S = CONFIG.scatter, F = CONFIG.fair, rng = this.rng;
    const solid = objects.filter((o) => o.type !== 'ice' && o.type !== 'bump');
    const ices = objects.filter((o) => o.type === 'ice');
    const light = idx === 0 || p.calm || p.hasIce || objects.some((o) => o.type === 'gap' || o.type === 'bump');
    const want = light
      ? Math.round(rng.range(S.lightMin, S.lightMax))
      : Math.min(S.maxCountCap, Math.round(rng.range(S.minCount, S.maxCount + level * S.perLevel)));
    const xs = [this.prevExit, ...p.path.map((q) => q[1])];
    const bandLo = Math.min(...xs), bandHi = Math.max(...xs);
    const types = [];
    if (p.cave) {                                   // ice cave: rock and ice
      types.push(['spike', 3], ['rock', 2.5], ['boulder', S.caveBoulderWeight]);
      if (level >= S.holeMinLevel) types.push(['hole', 1.5]);
    } else {
      types.push(['tree', 3]);
      if (level >= S.rockMinLevel) types.push(['rock', 2]);
      if (level >= S.holeMinLevel) types.push(['hole', 2]);
      if (level >= S.snowmanMinLevel) types.push(['snowman', 1.5]);
    }
    const total = types.reduce((a, t) => a + t[1], 0);
    const out = [];

    const ok = (type, x, z) => {
      const need = F.corridorMin / 2 + CONFIG.obstacles[type].r + S.margin;
      if (x > bandLo - need && x < bandHi + need) return false;
      for (const o of solid) {
        const zone = o.type === 'gap' ? o.len / 2 + 3 : 3.5;
        if (Math.abs(o.z - z) < zone) return false;
        if (Math.hypot(o.x - x, o.z - z) < 3.2) return false;
      }
      // Keep the lane after a booster clear for the boosted reaction distance (also across the chunk boundary).
      const rad = CONFIG.obstacles[type].r, lane = CONFIG.ice.width / 2 + rad + CONFIG.boost.laneMargin;
      const reach = Math.max(F.minReaction, speedForDistance(idx * CONFIG.chunk.length + CONFIG.chunk.length) * CONFIG.ice.boost * F.reactionTime * CONFIG.boost.reachFactor);
      // The player leaves a booster on slippery ice and has to cross sideways to rejoin the corridor, so the whole span
      // between the booster lane and the corridor band is kept clear for the boosted reaction distance.
      const crosses = (bx) => x > Math.min(bx, bandLo) - lane && x < Math.max(bx, bandHi) + lane;
      for (const o of ices) if (crosses(o.x) && z > o.z - 3 && z < o.z + o.len + reach) return false;
      for (const t of this.iceTail) if (crosses(t.x) && z < reach - t.gap) return false;
      for (const o of out) if (Math.hypot(o.x - x, o.z - z) < S.minSpacing) return false;
      return true;
    };
    const tryPlace = (zlo, zhi) => {
      for (let t = 0; t < 24; t++) {
        let r = rng() * total, type = types[0][0];
        for (const [name, w] of types) { r -= w; if (r <= 0) { type = name; break; } }
        const z = rng.range(zlo, zhi), x = rng.range(-HALF_X, HALF_X);
        if (ok(type, x, z)) { out.push({ type, x, z, scatter: true }); return true; }
      }
      return false;
    };

    // Evenly spaced slots with a little jitter: keeps the longest empty stretch short.
    const seg = (S.zMax - S.zMin) / Math.max(1, want);
    for (let i = 0; i < want; i++) {
      const mid = S.zMin + (i + 0.5) * seg, j = seg * S.jitter;
      if (!tryPlace(mid - j, mid + j)) tryPlace(S.zMin + i * seg, S.zMin + (i + 1) * seg);
    }
    for (let t = 0; out.length < S.guarantee && t < 60; t++) tryPlace(S.zMin, S.zMax);
    return out;
  }

  finish(p, idx, startDist, level) {
    const rng = this.rng;
    if (p.id === 'open_slope') {   // an open slope simply continues from where the last chunk ended
      const x = this.prevExit;
      p = { ...p, path: [[0, x], [40, x]], exitX: [x - 1.2, x + 1.2], entryX: [x - 1.2, x + 1.2] };
    }
    const pickups = [];
    let gapLen = 0;
    if (zoneAt(startDist) === 'cave' && !p.cave) p = { ...p, cave: true };
    const objects = p.objects.map((o) => {
      if (o.type !== 'gap') return { ...o };
      gapLen = this.gapLength(startDist);
      return { ...o, len: gapLen };
    });

    // Random single obstacles scattered over the slope (not only in rows).
    const dist = startDist;
    const withBoost = objects.concat(this.boosters(p, objects, idx, level));
    const finalObjects = withBoost.concat(this.scatter(p, withBoost, idx, level));

    // Fill long empty stretches with harmless bumps. Booster lanes must stay free of solid obstacles, which can
    // leave the slope bare; a bump is a mini obstacle that needs no reaction, so it may sit anywhere off the corridor.
    this.fillGaps(p, finalObjects);

    // One line of 4-5 gifts along the safe corridor, never side by side. Over a crevasse the line lifts into an arc.
    const G = CONFIG.gifts;
    const count = rng() < 0.5 ? G.min : G.max;
    const span = (count - 1) * G.spacing;
    const z0_ = rng.range(3, Math.max(3.5, p.length - 4 - span));
    const curve = rng.range(-G.curve, G.curve);
    const gaps = finalObjects.filter((o) => o.type === 'gap');
    for (let i = 0; i < count; i++) {
      const z = z0_ + i * G.spacing;
      const x = clampX(this.pathX(p, z) + Math.sin((i / (count - 1)) * Math.PI) * curve);
      // Keep gifts clear of anything solid (incl. scattered obstacles).
      if (finalObjects.some((o) => o.type !== 'ice' && o.type !== 'gap' && Math.hypot(o.x - x, o.z - z) < 2.2)) continue;
      const over = gaps.some((o) => Math.abs(o.z - z) < o.len / 2 + 1.5);
      const gold = rng() < CONFIG.gold.chance && (p.hasIce || finalObjects.length > 4);
      pickups.push({ type: gold ? 'gold' : 'present', x, z, y: over ? G.airHeight : 0, air: over });
    }
    // Track corridor state for the next chunk (rows AND scattered obstacles count).
    // Every booster counts for the next chunk's boosted-speed reaction rule, even side ones a player may choose to take.
    const ices = finalObjects.filter((o) => o.type === 'ice');
    const lastZ = finalObjects.reduce((m, o) => (o.type === 'ice' || o.type === 'bump' ? m : Math.max(m, o.z)), -1);
    if (lastZ >= 0) {
      this.sinceRow = p.length - lastZ;
      this.rowX = this.pathX(p, lastZ);
    } else {
      this.sinceRow += p.length;
      this.rowX = (p.exitX[0] + p.exitX[1]) / 2;
    }
    const bumps = p.objects.filter((o) => o.type === 'bump');
    this.sinceBump = bumps.length ? p.length - Math.max(...bumps.map((b) => b.z)) : this.sinceBump + p.length;
    this.iceTail = this.iceTail.map((t) => ({ x: t.x, gap: t.gap + p.length })).filter((t) => t.gap < 90)
      .concat(ices.map((o) => ({ x: o.x, gap: p.length - (o.z + o.len) })));
    this.sinceIce = ices.length ? p.length - Math.max(...ices.map((o) => o.z + o.len)) : this.sinceIce + p.length;
    this.prevExit = (p.exitX[0] + p.exitX[1]) / 2;
    this.lastPattern = p.id;

    return {
      index: idx, z: -idx * CONFIG.chunk.length, length: p.length,
      id: p.id, level, zone: p.cave ? 'cave' : (zoneAt(startDist) === 'cave' ? 'cave' : 'outside'), path: p.path, entryX: p.entryX, exitX: p.exitX,
      objects: finalObjects, pickups, hasIce: finalObjects.some((o) => o.type === 'ice'), gapLen,
    };
  }
}
