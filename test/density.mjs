// Measures the longest stretch of slope with no solid obstacle (tree/rock/snowman/hole/wall/gap).
import { Scene } from 'three';
import { Run } from '../src/core/Run.js';
import { CONFIG } from '../src/config.js';
const solid = new Set(['tree', 'rock', 'snowman', 'hole', 'wall', 'gap', 'boulder', 'spike']);
for (const level of [0, 1, 2, 3, 5]) {
  let worst = 0, sum = 0, n = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const run = new Run(new Scene(), seed * 101, level * 500);
    const zs = [];
    for (let i = 0; i < 40; i++) {
      const c = run.chunks.generator.next();
      for (const o of c.objects) if (solid.has(o.type)) zs.push(c.index * 40 + o.z);
    }
    zs.sort((a, b) => a - b);
    for (let i = 1; i < zs.length; i++) { const g = zs[i] - zs[i - 1]; if (zs[i] > 200) { worst = Math.max(worst, g); sum += g; n++; } }
  }
  console.log(`level ${level}: longest empty stretch ${worst.toFixed(1)}u, avg gap ${(sum / n).toFixed(1)}u`);
}
