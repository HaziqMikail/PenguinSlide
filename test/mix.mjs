import { Scene } from 'three';
import { Run } from '../src/core/Run.js';
for (const level of [0, 2, 4, 5]) {
  const c = { open: 0, total: 0, boosters: 0, chunksWithBooster: 0 };
  for (let seed = 1; seed <= 30; seed++) {
    const run = new Run(new Scene(), seed * 101, level * 500);
    for (let i = 0; i < 40; i++) {
      const k = run.chunks.generator.next(); if (k.index < level * 12 + 4) continue;
      c.total++; if (k.id === 'open_slope') c.open++;
      const b = k.objects.filter((o) => o.type === 'ice' && o.booster);
      c.boosters += b.length; if (b.length) c.chunksWithBooster++;
    }
  }
  console.log(`level ${level}: open_slope ${(100 * c.open / c.total).toFixed(0)}%, chunks with side/extra booster ${(100 * c.chunksWithBooster / c.total).toFixed(0)}%, boosters/chunk ${(c.boosters / c.total).toFixed(2)}`);
}
