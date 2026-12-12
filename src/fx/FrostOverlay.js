import { css } from '../kit/Materials.js';

// Cold blue-white vignette at the screen edges; grows with frost level. Also the hit flash.
export class FrostOverlay {
  constructor(parent) {
    this.el = document.createElement('div');
    Object.assign(this.el.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '5' });
    this.flash = document.createElement('div');
    Object.assign(this.flash.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '6', background: css('snowWhite'), opacity: '0' });
    parent.append(this.el, this.flash);
    this.level = 0; this.shown = -1; this.flashT = 0;
  }
  setLevel(l) { this.level = l; }
  hit(t) { this.flashT = t; this.flashMax = t; }
  update(dt, frostLevel, speedK) {
    this.level += (frostLevel - this.level) * Math.min(1, dt * 1.5);
    const a = Math.round((0.08 + this.level * 0.11) * 100) / 100;
    if (a !== this.shown) {
      this.shown = a;
      const inner = 62 - this.level * 5;
      this.el.style.background =
        `radial-gradient(ellipse at center, transparent ${inner}%, ${css('iceLight')}${hex(a * 0.7)} 82%, ${css('iceBlue')}${hex(a * 1.6)} 100%)`;
    }
    this.flashT = Math.max(0, this.flashT - dt);
    this.flash.style.opacity = this.flashT > 0 ? String(0.55 * (this.flashT / this.flashMax)) : '0';
  }
}
const hex = (a) => Math.round(Math.min(1, a) * 255).toString(16).padStart(2, '0');
