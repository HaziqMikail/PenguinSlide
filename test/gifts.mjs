import { Scene } from 'three';
import { Run } from '../src/core/Run.js';
let chunks = 0, total = 0, maxPer = 0, sideBySide = 0, minPer = 99; const hist = {};
for (const level of [0, 2, 5]) for (let seed = 1; seed <= 25; seed++) {
  const run = new Run(new Scene(), seed * 101, level * 500);
  for (let i = 0; i < 40; i++) {
    const c = run.chunks.generator.next(); if (c.index < level * 12 + 4) continue;
    const g = c.pickups.filter((p) => p.type === 'present' || p.type === 'gold');
    chunks++; total += g.length; maxPer = Math.max(maxPer, g.length); minPer = Math.min(minPer, g.length); hist[g.length] = (hist[g.length] || 0) + 1;
    for (const a of g) for (const b of g) if (a !== b && Math.abs(a.z - b.z) < 1.5 && Math.abs(a.x - b.x) > 0.5) sideBySide++;
  }
}
console.log(`gifts per chunk: avg ${(total / chunks).toFixed(1)}, min ${minPer}, max ${maxPer}, histogram`, hist, `side-by-side pairs: ${sideBySide}`);
let ice = {}; 
for (const level of [0, 1, 2, 3, 5]) { let n = 0, withIce = 0; for (let seed = 1; seed <= 40; seed++) { const run = new Run(new Scene(), seed * 101, level * 500); for (let i = 0; i < 30; i++) { const c = run.chunks.generator.next(); if (c.index < level * 12 + 3) continue; n++; if (c.objects.some((o) => o.type === 'ice')) withIce++; } } ice[level] = (100 * withIce / n).toFixed(0) + '%'; }
console.log('chunks with any ice booster by level:', ice);
