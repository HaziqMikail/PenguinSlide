import { CONFIG } from '../config.js';

// DOM HUD: heart-shaped hearts, score + distance, hints.
export class HUD {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = 'hud';
    this.el.innerHTML = `
      <div><div class="panel hearts" id="hearts" style="display:flex;gap:6px"></div></div>
      <div class="center"></div>
      <div class="right"><div class="panel center"><div id="score">0</div><div id="dist">0 m</div></div></div>`;
    root.appendChild(this.el);
    this.hint = Object.assign(document.createElement('div'), { id: 'hint' });
    root.append(this.hint);
    this.q = (id) => this.el.querySelector('#' + id);
    // Heart shape as inline SVG: Santa Red fill, Deep Frost outline, small highlight.
    const HEART = `<svg viewBox="0 0 32 30" width="34" height="32"><path d="M16 28 C4 19 1.5 12.5 1.5 8.6 C1.5 4.6 4.6 1.8 8.4 1.8 C11.6 1.8 14.5 3.8 16 6.8 C17.5 3.8 20.4 1.8 23.6 1.8 C27.4 1.8 30.5 4.6 30.5 8.6 C30.5 12.5 28 19 16 28 Z" fill="#D62839" stroke="#1F4E8C" stroke-width="3" stroke-linejoin="round"/><path d="M7 7.5 C7.6 5.9 9 5 10.4 5" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    this.hearts = Array.from({ length: CONFIG.hit.hearts }, () => { const h = document.createElement('div'); h.className = 'heart'; h.innerHTML = HEART; this.q('hearts').appendChild(h); return h; });
    this.scoreEl = this.q('score'); this.distEl = this.q('dist');
    this.cache = {};
  }
  show(v) { this.el.style.display = v ? 'flex' : 'none'; if (!v) this.hint.textContent = ''; }
  set(state) {
    const c = this.cache;
    if (c.hearts !== state.hearts) { this.hearts.forEach((h, i) => h.classList.toggle('off', i >= state.hearts)); c.hearts = state.hearts; }
    if (c.score !== state.score) { this.scoreEl.textContent = state.score; c.score = state.score; }
    const d = Math.floor(state.meters);
    if (c.dist !== d) { this.distEl.textContent = d + ' m'; c.dist = d; }
  }
  setHint(t) { if (this.hint.textContent !== t) this.hint.textContent = t; }
  update(dt) {}
}
