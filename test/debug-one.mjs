import { Scene } from 'three';
import { Run } from '../src/core/Run.js';
import { Bot } from '../src/test/Bot.js';
import { CONFIG } from '../src/config.js';
const run = new Run(new Scene(), Number(process.argv[2]), 2800);
const bot = new Bot(run);
let n = 0;
while (run.alive && run.time < 60) {
  const inp = bot.decide();
  const p = run.penguin;
  const near = [];
  run.chunks.forNear(p.z, 30, (e) => { if (e.kind === 'obstacle' && (e.type === 'gap' || e.type === 'rock')) near.push(`${e.type}@${(p.z - e.z).toFixed(1)}`); });
  if (near.length && n++ % 4 === 0 && p.z - 0 < 1e9) console.log(run.time.toFixed(2), 'spd', p.speed.toFixed(1), 'h', p.height.toFixed(2), 'gr', p.grounded, 'jumpCmd', inp.consumeJump(), near.join(' '));
  run.update(CONFIG.subStep, inp);
  run.events.length = 0;
  if (run.hits) { console.log('HIT', run.time.toFixed(2)); break; }
}
