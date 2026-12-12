import { CONFIG } from '../config.js';

const KEY = 'penguinPlungeBest';
const mem = { best: 0 };

export function loadBest() {
  try { const v = Number(localStorage.getItem(KEY)); if (v > 0) mem.best = v; } catch (e) { /* in-memory fallback */ }
  return mem.best;
}
export function saveBest(v) {
  if (v <= mem.best) return false;
  mem.best = v;
  try { localStorage.setItem(KEY, String(v)); } catch (e) { /* ignore */ }
  return true;
}

export class Score {
  constructor() { this.reset(); }
  reset() { this.meters = 0; this.presents = 0; this.points = 0; }
  addDistance(m) { this.meters = Math.max(this.meters, m); }
  present(value) {
    this.presents++;
    this.points += value;
  }
  get total() { return Math.floor(this.meters * CONFIG.score.perMeter) + this.points; }
}
