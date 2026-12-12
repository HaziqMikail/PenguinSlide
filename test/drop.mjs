// Checks Santa's drops: every gift lands before the penguin gets to it (even at boosted top speed), none pops in unseen.
import { Scene } from 'three';
import { Run } from '../src/core/Run.js';
import { Bot } from '../src/test/Bot.js';
import { CONFIG } from '../src/config.js';
let drops = 0, late = 0, popIn = 0, minLead = 1e9, gifts = 0, minLandLead = 1e9;
for (const [start, greedy] of [[0, false], [2800, false], [2800, true], [5000, true]]) for (let seed = 1; seed <= 6; seed++) {
  const run = new Run(new Scene(), seed * 977, start), bot = new Bot(run, greedy), p = run.penguin;
  const seen = new Set();
  for (let t = 0; t < 90 && run.alive; t += CONFIG.subStep) {
    run.update(CONFIG.subStep, bot.decide());
    for (const e of run.events) if (e.type === 'drop') { drops++; minLead = Math.min(minLead, p.z - e.z); }
    run.events.length = 0;
    for (const c of run.chunks.chunks) for (const e of c.entries) {
      if (e.kind !== 'pickup' || seen.has(e)) continue;
      seen.add(e); gifts++;
      if (!e.fall && p.z - e.z < CONFIG.sleigh.ahead - 5 && p.z - e.z > 5 && t > 2) popIn++;   // appeared landed, close, without a drop
    }
    for (const c of run.chunks.chunks) for (const e of c.entries) if (e.kind === 'pickup' && e.fall && p.z - e.z < 1.5 && p.z - e.z > -1) late++;
  }
}
console.log({ gifts, drops, minDropLeadUnits: +minLead.toFixed(1), stillFallingWhenReached: late, poppedInWithoutDrop: popIn, sleighAhead: CONFIG.sleigh.ahead, fastestSpeedApprox: 57 });
