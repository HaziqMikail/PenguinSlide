import { Scene } from 'three';
import { Run } from '../src/core/Run.js';
const solid = new Set(['tree','rock','snowman','hole','wall','gap','boulder','spike']);
let shown = 0;
for (let seed = 1; seed <= 40 && shown < 2; seed++) {
  const run = new Run(new Scene(), seed * 101, 2500);
  const chunks = []; for (let i = 0; i < 40; i++) chunks.push(run.chunks.generator.next());
  const items = []; for (const c of chunks) for (const o of c.objects) if (solid.has(o.type)) items.push(c.index * 40 + o.z);
  items.sort((a, b) => a - b);
  for (let i = 1; i < items.length; i++) if (items[i] > 200 && items[i] - items[i - 1] > 60) {
    const lo = Math.floor(items[i - 1] / 40), hi = Math.floor(items[i] / 40); shown++;
    for (const c of chunks.filter((c) => c.index >= lo && c.index <= hi)) console.log(seed, 'chunk', c.index, c.id, c.zone, 'objs', c.objects.map((o) => o.type + (o.booster ? '*' : '')).join(','));
    console.log('---'); break;
  }
}
