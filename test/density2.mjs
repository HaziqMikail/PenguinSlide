import { Scene } from 'three';
import { Run } from '../src/core/Run.js';
const solid = new Set(['tree', 'rock', 'snowman', 'hole', 'wall', 'gap', 'boulder', 'spike']);
const causes = {};
for (const level of [0, 2, 5]) for (let seed = 1; seed <= 40; seed++) {
  const run = new Run(new Scene(), seed * 101, level * 500);
  const items = [];
  for (let i = 0; i < 40; i++) {
    const c = run.chunks.generator.next();
    for (const o of c.objects) if (solid.has(o.type)) items.push({ z: c.index * 40 + o.z, id: c.id });
  }
  items.sort((a, b) => a.z - b.z);
  for (let i = 1; i < items.length; i++) {
    const g = items[i].z - items[i - 1].z;
    if (items[i].z > 200 && g > 20) { const k = `${items[i - 1].id} -> ${items[i].id}`; causes[k] = (causes[k] || 0) + 1; }
  }
}
console.log(Object.entries(causes).sort((a, b) => b[1] - a[1]).slice(0, 12));
