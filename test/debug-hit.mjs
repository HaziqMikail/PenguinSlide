import { Scene } from 'three';
import { Run } from '../src/core/Run.js';
import { Bot } from '../src/test/Bot.js';
import { CONFIG } from '../src/config.js';
const run = new Run(new Scene(), Number(process.argv[2]), Math.max(0, Number(process.argv[3] ?? 2800) - 120));
const bot = new Bot(run, process.argv.includes("--greedy"));
const hist = [];
while (run.alive && run.time < 300) {
  const p = run.penguin;
  hist.push({ t: run.time, x: p.x, vx: p.vx, z: p.z, h: p.height, spd: p.speed, ice: p.iceTimer });
  if (hist.length > 60) hist.shift();
  run.update(CONFIG.subStep, bot.decide());
  run.events.length = 0;
  if (run.hits) {
    const p = run.penguin;
    console.log('HIT at', p.x.toFixed(2), 'z', p.z.toFixed(1));
    const ch = run.chunks.chunks.filter((c) => p.z + 60 > c.z - c.spec.length && p.z - 40 < c.z);
    for (const c of ch) console.log(c.spec.id, 'z', c.z, JSON.stringify(c.spec.path), c.spec.objects.map((o) => `${o.type}@${o.x},${o.z}`).join(' '));
    for (let i = 0; i < hist.length; i += 6) { const h = hist[i]; console.log(h.t.toFixed(2), 'x', h.x.toFixed(2), 'vx', h.vx.toFixed(1), 'z', h.z.toFixed(1), 'ice', h.ice.toFixed(2), 'spd', h.spd.toFixed(1)); }
    break;
  }
}
