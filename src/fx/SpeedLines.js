import { css } from '../kit/Materials.js';

// White (cyan on ice) speed lines streaking from the screen edges. Fixed pool, one 2D canvas.
export class SpeedLines {
  constructor(parent, n = 36) {
    this.c = document.createElement('canvas');
    Object.assign(this.c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '4' });
    parent.appendChild(this.c);
    this.ctx = this.c.getContext('2d');
    this.lines = Array.from({ length: n }, () => ({ a: Math.random() * 6.283, r: Math.random(), l: 0.1 }));
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  resize() { this.c.width = window.innerWidth; this.c.height = window.innerHeight; }
  update(dt, intensity, ice) {
    const { ctx, c } = this;
    ctx.clearRect(0, 0, c.width, c.height);
    if (intensity <= 0.02) return;
    const cx = c.width / 2, cy = c.height / 2, R = Math.hypot(cx, cy);
    ctx.strokeStyle = ice ? css('frostCyan') : css('snowWhite');
    ctx.lineWidth = 2;
    ctx.globalAlpha = Math.min(0.75, intensity);
    ctx.beginPath();
    for (const l of this.lines) {
      l.r += dt * (0.9 + intensity * 1.6);
      if (l.r > 1) { l.r = 0.55 + Math.random() * 0.1; l.a = Math.random() * 6.283; }
      const r0 = R * l.r, r1 = R * (l.r + 0.08 + intensity * 0.12);
      ctx.moveTo(cx + Math.cos(l.a) * r0, cy + Math.sin(l.a) * r0 * 0.75);
      ctx.lineTo(cx + Math.cos(l.a) * r1, cy + Math.sin(l.a) * r1 * 0.75);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
