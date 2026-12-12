import { Group } from 'three';
import { CONFIG } from '../config.js';
import { Pool } from '../kit/Pool.js';
import { buildObstacle, configureObstacle } from '../entities/Obstacles.js';
import { buildIcePatch, configureIcePatch } from '../entities/IcePatch.js';
import { buildPickup } from '../entities/Pickups.js';
import { Generator } from './Generator.js';
import { buildCaveObject, warmCave } from './Cave.js';

// Manages the endless chunk stream: spawn ahead, recycle behind, collisions.
// World z is kept near the origin by rebasing (shift everything +z) every few thousand units.
export class ChunkManager {
  constructor(scene, seed) {
    this.group = new Group();
    scene.add(this.group);
    this.obstaclePool = new Pool(buildObstacle, this.group);
    this.icePool = new Pool(() => buildIcePatch(), this.group);
    this.pickupPool = new Pool(buildPickup, this.group);
    this.cavePool = new Pool(buildCaveObject, this.group);
    warmCave();
    this.generator = new Generator(seed);
    this.chunks = [];
    this.originOffset = 0;      // total distance removed by rebasing (for score / frost)
    this.time = 0;
    this.drops = [];             // gifts dropped this frame, read (and cleared) by the Run for effects
    this.santa = { x: 0, y: CONFIG.sleigh.height, z: 0 };
    this.reset(seed);
  }

  reset(seed) {
    for (const c of this.chunks) this.recycle(c);
    this.chunks.length = 0;
    if (seed !== undefined) this.generator.seed = seed;
    this.generator.reset();
    this.lastZone = undefined;
    this.originOffset = 0;
    this.nextZ = 0;
    this.lastSpawn = null;
  }

  recycle(c) {
    c.pending.length = 0;
    for (const e of c.entries) {
      if (e.kind === 'obstacle') this.obstaclePool.release(e.mesh);
      else if (e.kind === 'ice') this.icePool.release(e.mesh);
      else if (e.kind === 'cave') this.cavePool.release(e.mesh);
      else this.pickupPool.release(e.mesh);
    }
    c.entries.length = 0;
  }

  // Spawn one chunk from the generator's next spec.
  spawn() {
    const spec = this.generator.next();
    const chunk = { spec, z: spec.z - this.originOffsetZ(), entries: [], pending: [] };
    const baseZ = chunk.z;
    const add = (kind, mesh, x, z, extra) => {
      mesh.position.set(x, 0, baseZ - z);
      mesh.rotation.y = 0;
      const e = { kind, mesh, x, z: baseZ - z, ...extra };
      chunk.entries.push(e);
      return e;
    };

    // Ice cave: a shell around every cave chunk, plus a rock mouth at the entrance and the exit.
    if (spec.zone === 'cave') {
      const shell = this.cavePool.acquire('shell' + (spec.index % CONFIG.cave.variants));
      shell.position.set(0, 0, baseZ);
      chunk.entries.push({ kind: 'cave', mesh: shell, x: 0, z: baseZ, alive: false });
    }
    const prevZone = this.lastZone;
    if (prevZone !== undefined && prevZone !== spec.zone) {   // entrance (outside -> cave) or exit (cave -> outside)
      const mouth = this.cavePool.acquire('mouth');
      mouth.position.set(0, 0, baseZ);
      mouth.rotation.y = 0;
      chunk.entries.push({ kind: 'cave', mesh: mouth, x: 0, z: baseZ, alive: false });
    }
    this.lastZone = spec.zone;

    for (const o of spec.objects) {
      if (o.type === 'ice') {
        const m = this.icePool.acquire('ice');
        configureIcePatch(m, o);
        add('ice', m, o.x, o.z + 0, { len: o.len, w: CONFIG.ice.width, zc: baseZ - (o.z + o.len / 2) }).mesh.position.z = baseZ - (o.z + o.len / 2);
        continue;
      }
      let key = o.type;
      if (key === 'rock') key = 'rock' + (Math.abs(Math.round(o.x * 7 + o.z)) % 3);
      const m = this.obstaclePool.acquire(key);
      m.scale.set(1, 1, 1);
      m.userData.type = o.type;
      configureObstacle(m, o);
      const e = add('obstacle', m, o.x, o.z, { type: o.type, w: o.w, len: o.len, alive: true });
      if (o.type === 'gap') { e.z = baseZ - o.z; e.len = o.len; e.w = o.w ?? CONFIG.slope.width; }
      if (o.type === 'wall') e.w = o.w ?? 4;
      m.visible = true;
    }

    // Gifts are dropped by Santa. A gift Santa has already flown past (run start) is simply there; every other
    // one waits in `pending` until the sleigh is above it.
    for (const p of spec.pickups) {
      let key = 'presentRed';
      if (p.type === 'gold') key = 'presentGold';
      else if (p.type === 'present') key = ((Math.round(p.x * 3) + spec.index) % 3 + 3) % 3 === 2 ? 'presentBlue' : 'presentRed';
      const g = { key, type: p.type, x: p.x, z: baseZ - p.z, y: CONFIG.pickups.floatHeight + (p.y ?? 0), first: chunk.pending.length === 0 };
      if (g.z >= this.santa.z) this.placeGift(chunk, g, null);
      else chunk.pending.push(g);
    }

    this.chunks.push(chunk);
    this.nextZ = chunk.z - spec.length;
    return chunk;
  }

  originOffsetZ() { return this.originOffset; }

  // Keep chunks generated ahead of the player; recycle those behind.
  update(playerZ, dt) {
    this.time += dt;
    const C = CONFIG.chunk;
    while (this.nextZ > playerZ - C.ahead) this.spawn();
    while (this.chunks.length && this.chunks[0].z - this.chunks[0].spec.length > playerZ + C.behind) {
      this.recycle(this.chunks.shift());
    }
    // Santa drops every gift he is now above.
    const S = this.santa;
    for (const c of this.chunks) {
      for (let i = c.pending.length - 1; i >= 0; i--) {
        const g = c.pending[i];
        if (g.z < S.z) continue;
        c.pending.splice(i, 1);
        this.placeGift(c, g, { x: S.x, y: S.y });
        this.drops.push({ x: S.x, y: S.y, z: g.z, first: g.first });
      }
    }
    // Pickup animation: falling from the sleigh, a small bounce on landing, then bob and spin.
    const P = CONFIG.pickups;
    for (const c of this.chunks) {
      if (c.z < playerZ - C.ahead - 10 || c.z - c.spec.length > playerZ + C.behind) continue;
      for (const e of c.entries) {
        if (e.kind === 'pickup' && e.fall) {
          const f = e.fall, body = e.mesh.userData.body;
          f.t += dt;
          if (f.t < P.fallTime) {
            const s = f.t / P.fallTime;
            e.mesh.position.x = f.x0 + (e.x - f.x0) * s;
            body.position.y = f.y0 + (e.y - f.y0) * s * s;           // accelerating fall
            body.rotation.y += 10 * dt;
          } else if (f.t < P.fallTime + P.bounceTime) {
            const b = (f.t - P.fallTime) / P.bounceTime;
            e.mesh.position.x = e.x;
            body.position.y = e.y + P.bounceHeight * Math.sin(Math.PI * b);
          } else { e.fall = null; e.alive = true; e.mesh.position.x = e.x; body.position.y = e.y; }
          continue;
        }
        if (e.kind !== 'pickup' || !e.alive) continue;
        const body = e.mesh.userData.body;
        body.position.y = e.y + Math.sin(this.time * 3 + e.mesh.userData.phase) * P.bobAmount;
        body.rotation.y += P.spinSpeed * dt;
      }
    }
  }

  // Shift the world back toward the origin. Returns the shift applied to z.
  rebase(playerZ) {
    if (-playerZ < CONFIG.chunk.rebaseAt) return 0;
    const shift = Math.floor(-playerZ / CONFIG.chunk.length) * CONFIG.chunk.length;
    for (const c of this.chunks) {
      c.z += shift;
      for (const g of c.pending) g.z += shift;
      for (const e of c.entries) { e.z += shift; e.mesh.position.z += shift; if (e.zc !== undefined) e.zc += shift; }
    }
    this.nextZ += shift;
    this.originOffset -= shift;
    return shift;
  }

  // Visit entries that could touch the player (a few units around playerZ).
  forNear(playerZ, range, fn) {
    for (const c of this.chunks) {
      if (c.z + 1 < playerZ - range || c.z - c.spec.length > playerZ + range) continue;
      for (const e of c.entries) if (e.alive !== false) fn(e, c);
    }
  }

  // Current ice patch under (x, z), or null.
  iceAt(x, z) {
    let hit = null;
    this.forNear(z, 12, (e) => {
      if (e.kind === 'ice' && Math.abs(x - e.x) < e.w / 2 && Math.abs(z - e.zc) < e.len / 2) hit = e;
    });
    return hit;
  }

  // Put a gift into the world. `from` = { x, y } of the sleigh to start a drop, or null to place it landed.
  placeGift(chunk, g, from) {
    const m = this.pickupPool.acquire(g.key);
    m.userData.phase = g.x * 1.7 + g.z * 0.9;
    m.userData.baseY = g.y;
    m.position.set(from ? from.x : g.x, 0, g.z);
    const body = m.userData.body;
    body.position.y = from ? from.y : g.y;
    body.rotation.set(0, 0, 0);
    chunk.entries.push({ kind: 'pickup', mesh: m, x: g.x, z: g.z, type: g.type, alive: !from, y: g.y, fall: from ? { t: 0, x0: from.x, y0: from.y } : null });
  }

  setSanta(x, y, z) { this.santa.x = x; this.santa.y = y; this.santa.z = z; }

  // Next gift Santa will drop (the closest undropped one ahead of him), or null.
  nextDrop() {
    let best = null;
    for (const c of this.chunks) for (const g of c.pending) if (!best || g.z > best.z) best = g;
    return best;
  }

  stats() {
    return { chunks: this.chunks.length, obstacles: this.obstaclePool.created, pickups: this.pickupPool.created, ice: this.icePool.created };
  }
}
