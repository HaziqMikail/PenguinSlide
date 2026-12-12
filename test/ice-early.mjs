import { Scene } from 'three';
import { Run } from '../src/core/Run.js';
// How often does the player meet ice in the first N metres of a normal run (start at 0)?
const bands = [[0, 500], [500, 1000], [1000, 1500], [1500, 2000]];
for (const [lo, hi] of bands) {
  let chunks = 0, ice = 0, pat = 0, extra = 0, firstIce = [];
  for (let seed = 1; seed <= 60; seed++) {
    const run = new Run(new Scene(), seed * 101, 0);
    let first = null;
    for (let i = 0; i < 52; i++) {
      const c = run.chunks.generator.next(), d = c.index * 40;
      const here = c.objects.filter((o) => o.type === 'ice');
      if (here.length && first === null) first = d;
      if (d < lo || d >= hi) continue;
      chunks++; if (here.length) ice++; if (c.id.startsWith('ice_')) pat++; if (here.some((o) => o.booster)) extra++;
    }
    if (lo === 0) firstIce.push(first);
  }
  const avgFirst = lo === 0 ? `, first ice at ~${Math.round(firstIce.filter((x) => x !== null).reduce((a, b) => a + b, 0) / firstIce.length)}m avg` : '';
  console.log(`${lo}-${hi}m: ${(100 * ice / chunks).toFixed(0)}% of chunks have ice (patterns ${(100 * pat / chunks).toFixed(0)}%, extra boosters ${(100 * extra / chunks).toFixed(0)}%)${avgFirst}`);
}
