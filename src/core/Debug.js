import { Group, Mesh, CylinderGeometry, BoxGeometry, LineSegments, BufferGeometry, Float32BufferAttribute, LineBasicMaterial } from 'three';
import { CONFIG } from '../config.js';
import { PALETTE } from '../kit/Materials.js';

// F3: collision shapes + corridor lines. F4: cycle the frost level (shows a readout).
export class Debug {
  constructor(scene) {
    this.on = false;
    this.group = new Group();
    this.group.visible = false;
    scene.add(this.group);
    this.pool = [];
    this.readout = document.createElement('div');
    Object.assign(this.readout.style, { position: 'fixed', left: '8px', bottom: '8px', zIndex: 20, font: '12px monospace', color: '#1F4E8C', background: '#E8F3FB', padding: '4px 8px', display: 'none', pointerEvents: 'none' });
    document.body.appendChild(this.readout);
    this.mat = new LineBasicMaterial({ color: PALETTE.santaRed });
    this.line = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: PALETTE.beltGold }));
    this.line.frustumCulled = false;
    this.group.add(this.line);
    this.fps = 60; this.frames = 0; this.acc = 0;
  }
  handle(input, game) {
    if (input.wasPressed('F3')) { this.on = !this.on; this.group.visible = this.on; this.readout.style.display = this.on ? 'block' : 'none'; }
    if (input.wasPressed('F4') && game.state === 'playing') {
      const next = (game.run.level + 1) % (CONFIG.frost.maxLevel + 1);
      game.run.start(game.seed, next * CONFIG.frost.metersPerLevel);
    }
    return false;
  }
  update(game, run) {
    this.frames++; this.acc += 1;
    if (!this.on) return;
    const p = run.penguin;
    const shapes = [];
    run.chunks.forNear(p.z, 40, (e) => {
      if (e.kind === 'obstacle') {
        if (e.type === 'gap') shapes.push({ x: e.x, z: e.z, w: e.w, d: e.len, c: 1 });
        else if (e.type === 'wall') shapes.push({ x: e.x, z: e.z, w: e.w, d: CONFIG.obstacles.wall.depth, c: 1 });
        else if (e.type !== 'bump') { const r = CONFIG.obstacles[e.type].r; shapes.push({ x: e.x, z: e.z, w: r * 2, d: r * 2, c: 1 }); }
      }
    });
    const v = [];
    const box = (x, z, w, d) => { const a = [x - w / 2, z - d / 2], b = [x + w / 2, z + d / 2]; const y = 0.3;
      v.push(a[0], y, a[1], b[0], y, a[1], b[0], y, a[1], b[0], y, b[1], b[0], y, b[1], a[0], y, b[1], a[0], y, b[1], a[0], y, a[1]); };
    for (const s of shapes) box(s.x, s.z, s.w, s.d);
    box(p.x, p.z, CONFIG.penguin.hitRadius * 2, CONFIG.penguin.hitRadius * 2);
    for (const c of run.chunks.chunks) {          // corridor lines
      const pts = c.spec.path;
      for (let i = 1; i < pts.length; i++) v.push(pts[i - 1][1], 0.4, c.z - pts[i - 1][0], pts[i][1], 0.4, c.z - pts[i][0]);
    }
    this.line.geometry.setAttribute('position', new Float32BufferAttribute(v, 3));
    const st = run.chunks.stats();
    this.readout.textContent = `seed ${run.seed} | dist ${run.distance | 0} | lvl ${run.level} | spd ${p.speed.toFixed(1)} | chunks ${st.chunks} | pooled obs ${st.obstacles} pick ${st.pickups} ice ${st.ice} | calls ${game.renderer.info.render.calls} tris ${game.renderer.info.render.triangles}`;
  }
}
