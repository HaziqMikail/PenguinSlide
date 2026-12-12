import { CONFIG, levelForDistance, speedForDistance } from '../config.js';
import { Penguin } from '../entities/Penguin.js';
import { ChunkManager } from '../world/Chunk.js';
import { makeRng, pathXOf } from '../world/Generator.js';
import { Score } from './Score.js';

// The rules of one run (movement, collisions, items, hearts, frost levels, Santa's trail).
// Renderer-free so the autoplay bot can run it headless. Emits events for the Game to show/hear.
export class Run {
  constructor(scene, seed, startDist = 0) {
    this.penguin = new Penguin();
    scene.add(this.penguin.root);
    this.chunks = new ChunkManager(scene, seed);
    this.score = new Score();
    this.events = [];
    this.start(seed, startDist);
  }

  start(seed, startDist = 0) {
    this.seed = seed;
    this.chunks.reset(seed);
    const len = CONFIG.chunk.length;
    const idx = Math.round(startDist / len);
    this.chunks.generator.index = idx;
    this.chunks.generator.openUntil = idx > 0 ? idx + 1 : 0;   // mid-run starts get an open lead-in chunk
    this.chunks.nextZ = -idx * len;
    this.penguin.reset();
    this.penguin.z = -idx * len;
    this.penguin.targetSpeed = speedForDistance(idx * len);
    this.penguin.speed = this.penguin.targetSpeed;
    this.score.reset();
    this.score.addDistance(idx * len);
    this.rng = makeRng((seed ^ 0x9e3779b9) >>> 0);
    this.hearts = CONFIG.hit.hearts;
    this.alive = true;
    this.hits = 0;
    this.time = 0;
    this.level = levelForDistance(idx * len);
    this.trailTimer = CONFIG.sleigh.throwEvery * 0.6;
    this.wasIce = false;
    this.startDist = idx * len;
    this.chunks.update(this.penguin.z, 0);
    this.penguin.animate(0, 0);
  }

  get distance() { return -this.penguin.z - this.chunks.originOffset; }
  emit(type, data) { this.events.push({ type, ...data }); }

  update(dt, input) {
    if (!this.alive) return;
    const p = this.penguin;
    this.time += dt;

    const dist = this.distance;
    const lvl = levelForDistance(dist);
    if (lvl !== this.level) { this.level = lvl; this.emit('frost', { level: lvl }); }
    p.targetSpeed = speedForDistance(dist);

    // Ice patch under the penguin: boosted speed + slippery steering.
    const ice = p.grounded ? this.chunks.iceAt(p.x, p.z) : null;
    p.onIce = !!ice;
    if (ice) { p.iceTimer = CONFIG.ice.extraTime; if (!this.wasIce) this.emit('ice', {}); }
    this.wasIce = !!ice;

    p.update(dt, input);
    if (p.justJumped) this.emit('jump', {});
    if (p.justLanded) this.emit('land', { x: p.x, z: p.z });

    this.chunks.update(p.z, dt);
    this.collide();

    // Santa's trail: presents on the already-approved corridor of an upcoming chunk.
    this.trailTimer -= dt;
    if (this.trailTimer <= 0) { this.trailTimer = CONFIG.sleigh.throwEvery; this.santaTrail(); }

    this.score.addDistance(this.distance);
    const shift = this.chunks.rebase(p.z);
    if (shift) {
      p.z += shift;
      this.emit('rebase', { shift });
    }
  }

  takeHit(kind) {
    const p = this.penguin;
    if (!p.hit()) return;
    this.hits++;
    this.hearts--;
    this.score.hit();
    this.emit('hit', { kind, hearts: this.hearts });
    if (this.hearts <= 0) { this.alive = false; this.emit('dead', {}); }
  }

  collide() {
    const p = this.penguin, O = CONFIG.obstacles, P = CONFIG.pickups, hr = CONFIG.penguin.hitRadius;
    this.chunks.forNear(p.z, 4, (e) => {
      const dx = p.x - e.x, dz = p.z - e.z;
      if (e.kind === 'obstacle') {
        if (e.type === 'tree' || e.type === 'snowman' || e.type === 'rock') {
          const o = O[e.type];
          if (dx * dx + dz * dz < (o.r + hr) ** 2 && p.height < o.h) this.takeHit(e.type);
        } else if (e.type === 'bump') {
          if (dx * dx + dz * dz < (O.bump.r + 0.2) ** 2 && p.height < 0.3 && p.vy <= 0) { p.launch(CONFIG.bump.launch); this.emit('bump', { x: e.x, z: e.z }); }
        } else if (e.type === 'wall') {
          if (Math.abs(dx) < e.w / 2 + hr && Math.abs(dz) < O.wall.depth / 2 + hr && p.height < O.wall.h) this.takeHit('wall');
        } else if (e.type === 'hole') {
          if (dx * dx + dz * dz < (O.hole.r - 0.15) ** 2 && p.height < 0.15) this.takeHit('hole');
        } else if (e.type === 'gap') {
          if (Math.abs(dz) < e.len / 2 - O.gapEdgeForgive && Math.abs(dx) < e.w / 2 && p.height < 0.15) this.takeHit('gap');
        }
      } else if (e.kind === 'pickup') {
        if (Math.abs(dx) < P.collectRadius && Math.abs(dz) < P.collectRadius && Math.abs(p.height + 0.6 - e.y) < P.collectHeight) this.collect(e);
      }
    });
  }

  collect(e) {
    e.alive = false;
    e.mesh.visible = false;
    const at = { x: e.x, y: e.y, z: e.z };
    if (e.type === 'present' || e.type === 'gold') {
      const had = this.score.combo;
      const mul = this.score.present(e.type === 'gold' ? CONFIG.pickups.goldScore : CONFIG.pickups.presentScore);
      this.emit(e.type === 'gold' ? 'gold' : 'present', { ...at, streak: this.score.streak, combo: this.score.combo, comboStart: this.score.combo && !had, mul });
    }
  }

  santaTrail() {
    const C = CONFIG.sleigh, p = this.penguin;
    const targetZ = p.z - C.throwDistance;
    const chunk = this.chunks.chunks.find((c) => targetZ <= c.z && targetZ > c.z - c.spec.length);
    if (!chunk) return;
    const spots = this.chunks.addTrail(chunk, C.trailCount, C.trailSpacing, this.rng.range(2, 8));
    if (spots.length) this.emit('trail', { spots });
  }
}
