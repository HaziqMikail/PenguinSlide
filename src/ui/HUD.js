import { CONFIG } from '../config.js';

// DOM HUD: hearts, score + distance, frost crystals, combo text, hints.
export class HUD {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = 'hud';
    this.el.innerHTML = `
      <div><div class="panel hearts" id="hearts" style="display:flex;gap:6px"></div></div>
      <div class="center"><div class="panel center"><div id="score">0</div><div id="dist">0 m</div></div></div>
      <div class="right"><div class="panel crystals" id="crystals"></div></div>`;
    root.appendChild(this.el);
    this.combo = Object.assign(document.createElement('div'), { id: 'combo' });
    this.hint = Object.assign(document.createElement('div'), { id: 'hint' });
    root.append(this.combo, this.hint);
    this.q = (id) => this.el.querySelector('#' + id);
    this.hearts = Array.from({ length: CONFIG.hit.hearts }, () => { const h = document.createElement('div'); h.className = 'heart'; this.q('hearts').appendChild(h); return h; });
    this.crystals = Array.from({ length: CONFIG.frost.maxLevel }, () => { const c = document.createElement('div'); c.className = 'crystal'; this.q('crystals').appendChild(c); return c; });
    this.scoreEl = this.q('score'); this.distEl = this.q('dist');
    this.cache = {}; this.comboT = 0;
  }
  show(v) { this.el.style.display = v ? 'flex' : 'none'; if (!v) { this.hint.textContent = ''; this.combo.style.opacity = 0; } }
  set(state) {
    const c = this.cache;
    if (c.hearts !== state.hearts) { this.hearts.forEach((h, i) => h.classList.toggle('off', i >= state.hearts)); c.hearts = state.hearts; }
    if (c.score !== state.score) { this.scoreEl.textContent = state.score; c.score = state.score; }
    const d = Math.floor(state.meters);
    if (c.dist !== d) { this.distEl.textContent = d + ' m'; c.dist = d; }
    if (c.level !== state.level) { this.crystals.forEach((x, i) => x.classList.toggle('on', i < state.level)); c.level = state.level; }
  }
  flashCombo(text) { this.combo.textContent = text; this.combo.style.opacity = 1; this.comboT = 1.2; }
  setHint(t) { if (this.hint.textContent !== t) this.hint.textContent = t; }
  update(dt) { if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo.style.opacity = 0; } }
}
