import { Group } from 'three';
import { CONFIG } from '../config.js';
import { Pool } from '../kit/Pool.js';
import { buildObstacle, configureObstacle } from '../entities/Obstacles.js';
import { buildIcePatch, configureIcePatch } from '../entities/IcePatch.js';
import { buildPickup } from '../entities/Pickups.js';
import { Generator, pathXOf } from './Generator.js';

// Manages the endless chunk stream: spawn ahead, recycle behind, collisions.
// World z is kept near the origin by rebasing (shift everything +z) every few thousand units.
export class ChunkManager {
  constructor(scene, seed) {
    this.group = new Group();
    scene.add(this.group);
    this.obstaclePool = new Pool(buildObstacle, this.group);
    this.icePool = new Pool(() => buildIcePatch(), this.group);
    this.pickupPool = new Pool(buildPickup, this.group);
    this.generator = new Generator(seed);
    this.chunks = [];
    this.originOffset = 0;      // total distance removed by rebasing (for score / frost)
    this.time = 0;
    this.reset(seed);
  }

  reset(seed) {
    for (const c of this.chunks) this.recycle(c);
    this.chunks.length = 0;
    if (seed !== undefined) this.generator.seed = seed;
    this.generator.reset();
    this.originOffset = 0;
    this.nextZ = 0;
    this.lastSpawn = null;
  }

  recycle(c) {
    for (const e of c.entries) {
      if (e.kind === 'obstacle') this.obstaclePool.release(e.mesh);
      else if (e.kind === 'ice') this.icePool.release(e.mesh);
      else this.pickupPool.release(e.mesh);
    }
    c.entries.length = 0;
  }

  // Spawn one chunk from the generator's next spec.
  spawn() {
    const spec = this.generator.next();
    const chunk = { spec, z: spec.z - this.originOffsetZ(), entries: [] };
    const baseZ = chunk.z;
    const add = (kind, mesh, x, z, extra) => {
      mesh.position.set(x, 0, baseZ - z);
      mesh.rotation.y = 0;
      const e = { kind, mesh, x, z: baseZ - z, ...extra };
      chunk.entries.push(e);
      return e;
    };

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

    for (const p of spec.pickups) {
      let key = 'presentRed';
      if (p.type === 'gold') key = 'presentGold';
      else if (p.type === 'present') key = ((Math.round(p.x * 3) + spec.index) % 3 + 3) % 3 === 2 ? 'presentBlue' : 'presentRed';
      const m = this.pickupPool.acquire(key);
      m.userData.phase = (p.x * 1.7 + p.z * 0.9);
      const base = p.y ?? 0;
      m.userData.baseY = CONFIG.pickups.floatHeight + base;
      m.userData.body.position.y = m.userData.baseY;
      m.userData.body.rotation.set(0, 0, 0);
      add('pickup', m, p.x, p.z, { type: p.type, alive: true, y: m.userData.baseY });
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
    // Pickup idle animation: bob and spin.
    const P = CONFIG.pickups;
    for (const c of this.chunks) {
      if (c.z < playerZ - C.ahead - 10 || c.z - c.spec.length > playerZ + C.behind) continue;
      for (const e of c.entries) {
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

  // Santa's trail: a line of presents on the chunk's declared safe corridor, skipping obstacles.
  addTrail(chunk, count, spacing, z0) {
    const spots = [];
    for (let i = 0; i < count; i++) {
      const lz = z0 + i * spacing;
      if (lz > chunk.spec.length - 1) break;
      if (chunk.spec.objects.some((o) => o.type !== 'ice' && o.type !== 'bump' && Math.abs(o.z - lz) < (o.type === 'gap' ? o.len / 2 + 2 : 2.5))) continue;
      const x = pathXOf(chunk.spec.path, lz);
      const m = this.pickupPool.acquire('presentBlue');
      m.userData.phase = lz;
      m.userData.baseY = CONFIG.pickups.floatHeight;
      m.userData.body.position.y = m.userData.baseY;
      const wz = chunk.z - lz;
      m.position.set(x, 0, wz);
      chunk.entries.push({ kind: 'pickup', mesh: m, x, z: wz, type: 'present', alive: true, y: m.userData.baseY });
      spots.push({ x, z: wz });
    }
    return spots;
  }

  stats() {
    return { chunks: this.chunks.length, obstacles: this.obstaclePool.created, pickups: this.pickupPool.created, ice: this.icePool.created };
  }
}
