import { InstancedMesh, BoxGeometry, Object3D, Color } from 'three';
import { mat } from '../kit/Materials.js';
import { CONFIG } from '../config.js';

// One pooled InstancedMesh of small cubes shared by snow spray, puffs and sparkles.
// Colours come from the palette via per-instance colour on a white base material.
import { PALETTE } from '../kit/Materials.js';

export class Particles {
  constructor(scene) {
    const max = CONFIG.particles.max;
    this.max = max;
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), mat('snowWhite'), max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(35048);
    scene.add(this.mesh);
    this.p = Array.from({ length: max }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.1, g: 0 }));
    this.cursor = 0;
    this.dummy = new Object3D();
    this.color = new Color();
    const hidden = new Object3D();
    hidden.scale.setScalar(0);
    hidden.updateMatrix();
    for (let i = 0; i < max; i++) { this.mesh.setMatrixAt(i, hidden.matrix); this.mesh.setColorAt(i, this.color.set(PALETTE.snowWhite)); }
    this.mesh.instanceColor.needsUpdate = true;
  }

  emit(x, y, z, vx, vy, vz, life, size, color = 'snowWhite', gravity = 6) {
    const p = this.p[this.cursor];
    this.mesh.setColorAt(this.cursor, this.color.set(PALETTE[color]));
    this.mesh.instanceColor.needsUpdate = true;
    this.cursor = (this.cursor + 1) % this.max;
    p.life = p.max = life; p.s = size; p.g = gravity;
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
  }

  burst(x, y, z, n, speed, color = 'snowWhite', size = 0.14, life = 0.6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random();
      this.emit(x, y, z, Math.cos(a) * speed * u, speed * (0.4 + Math.random() * 0.8), Math.sin(a) * speed * u, life * (0.6 + Math.random() * 0.6), size, color);
    }
  }

  update(dt) {
    const d = this.dummy;
    for (let i = 0; i < this.max; i++) {
      const p = this.p[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { d.position.set(0, -50, 0); d.scale.setScalar(0); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix); continue; }
      p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.03) { p.y = 0.03; p.vy = 0; p.vx *= 0.9; p.vz *= 0.9; }
      const k = p.life / p.max;
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(p.x, p.y, 0);
      d.scale.setScalar(p.s * (0.4 + k * 0.6));
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
