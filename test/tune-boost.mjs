import { Scene } from 'three';
import { CONFIG } from '../src/config.js';
import { Run } from '../src/core/Run.js';
import { runSeed } from '../src/test/Bot.js';
const solid = new Set(['tree','rock','snowman','hole','wall','gap','boulder','spike']);
function density() {
  let worst = 0;
  for (const level of [1, 3, 5]) for (let seed = 1; seed <= 25; seed++) {
    const run = new Run(new Scene(), seed * 101, level * 500);
    const zs = []; for (let i = 0; i < 40; i++) { const c = run.chunks.generator.next(); for (const o of c.objects) if (solid.has(o.type)) zs.push(c.index * 40 + o.z); }
    zs.sort((a, b) => a - b); for (let i = 1; i < zs.length; i++) if (zs[i] > 200) worst = Math.max(worst, zs[i] - zs[i - 1]);
  }
  return worst;
}
function mix() {
  let n = 0, b = 0;
  for (const level of [2, 5]) for (let seed = 1; seed <= 25; seed++) {
    const run = new Run(new Scene(), seed * 101, level * 500);
    for (let i = 0; i < 40; i++) { const c = run.chunks.generator.next(); n++; b += c.objects.filter((o) => o.type === 'ice' && o.booster).length; }
  }
  return b / n;
}
for (const lanes of [1, 2]) for (const margin of [0.4, 1.0, 1.4]) for (const reach of [0.6, 0.8, 1.0]) {
  Object.assign(CONFIG.boost, { maxActiveLanes: lanes, laneMargin: margin, reachFactor: reach });
  let ok = 0, tot = 0;
  for (const st of [0, 1500, 2800]) for (let s = 1; s <= 20; s++) { tot++; if (runSeed(s * 7919, { seconds: 120, startDist: st, greedy: true }).survived) ok++; }
  console.log(`lanes ${lanes} margin ${margin} reach ${reach}: greedy ${ok}/${tot}, longest empty ${density().toFixed(0)}u, boosters/chunk ${mix().toFixed(2)}`);
}
