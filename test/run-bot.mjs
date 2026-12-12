// Usage: node test/run-bot.mjs [seeds=20] [seconds=300] [startDist=2800]
import { runSeed } from '../src/test/Bot.js';
const greedy = process.argv.includes('--greedy'); process.argv = process.argv.filter((a) => a !== '--greedy');
const seeds = Number(process.argv[2] ?? 20), seconds = Number(process.argv[3] ?? 300), start = Number(process.argv[4] ?? 2800);
let fail = 0;
const t0 = Date.now();
for (let s = 1; s <= seeds; s++) {
  const r = runSeed(s * 7919, { seconds, startDist: start, greedy });
  if (!r.survived) fail++;
  console.log(`seed ${r.seed}: ${r.survived ? 'OK  ' : 'FAIL'} ${r.time.toFixed(0)}s ${r.distance | 0}m`, r.hit ? JSON.stringify(r.hit) : '', JSON.stringify(r.stats));
}
console.log(`${seeds - fail}/${seeds} survived (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
process.exit(fail ? 1 : 0);
