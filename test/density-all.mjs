import { Scene } from 'three';
import { Run } from '../src/core/Run.js';
const SOLID = new Set(['tree','rock','snowman','hole','wall','gap','boulder','spike']);
const ANY = new Set([...SOLID, 'bump']);
for (const [name, set] of [['solid only', SOLID], ['solid + bumps', ANY]]) {
  let worst = 0, sum = 0, n = 0;
  for (const level of [0, 1, 2, 3, 4, 5]) for (let seed = 1; seed <= 25; seed++) {
    const run = new Run(new Scene(), seed * 101, level * 500);
    const zs = []; for (let i = 0; i < 40; i++) { const c = run.chunks.generator.next(); for (const o of c.objects) if (set.has(o.type)) zs.push(c.index * 40 + o.z); }
    zs.sort((a, b) => a - b); for (let i = 1; i < zs.length; i++) if (zs[i] > 200) { const g = zs[i] - zs[i - 1]; worst = Math.max(worst, g); sum += g; n++; }
  }
  console.log(name.padEnd(14), 'longest empty', worst.toFixed(1) + 'u', 'avg gap', (sum / n).toFixed(1) + 'u');
}
