import { Scene } from 'three';
import { CONFIG } from '../config.js';
import { Run } from '../core/Run.js';
import { pathXOf } from '../world/Generator.js';

// Autoplay bot: follows the declared safe corridor and jumps at gaps. If it ever takes a hit,
// the generator has a fairness bug. Runs renderer-free (used by test/run-bot.mjs and in-browser).
export class Bot {
  constructor(run) { this.run = run; }

  corridorX(z) {
    for (const c of this.run.chunks.chunks) {
      if (z <= c.z && z > c.z - c.spec.length) return pathXOf(c.spec.path, c.z - z);
    }
    return this.run.penguin.x;
  }

  // Returns an input-like object for this step.
  decide() {
    const p = this.run.penguin, B = CONFIG.bot;
    // Head for the corridor of the next obstacle row as soon as the previous row is passed.
    let tx = null, bestZ = -Infinity;
    for (const c of this.run.chunks.chunks) {
      for (const e of c.entries) {
        if (e.kind !== 'obstacle' || !e.alive || e.type === 'bump') continue;
        const half = e.type === 'gap' ? e.len / 2 : 1.2;
        if (e.z + half > p.z - 0.2) continue;              // already passed
        if (p.z - e.z > 90) continue;
        if (e.z > bestZ) { bestZ = e.z; tx = pathXOf(c.spec.path, c.z - e.z); }
      }
    }
    if (tx === null) tx = this.corridorX(p.z - B.lookahead - p.speed * 0.1);
    const dx = tx - p.x;
    // Brake lateral velocity when close (P-controller on position with velocity damping).
    const want = Math.max(-1, Math.min(1, dx * 1.2 - p.vx * 0.18));
    const steer = Math.abs(dx) < B.deadzone && Math.abs(p.vx) < 1 ? 0 : (want > 0.15 ? 1 : want < -0.15 ? -1 : 0);
    let jump = false;
    // Jump so we are airborne across the whole gap: take off ~ (jump distance - gap) / 2 before the edge.
    const jd = (2 * CONFIG.jump.liftOff / CONFIG.jump.gravity) * p.speed;
    for (const c of this.run.chunks.chunks) {
      for (const e of c.entries) {
        if (e.kind !== 'obstacle' || !e.alive) continue;
        if (e.type !== 'gap' && !(e.type === 'rock' && Math.abs(e.x - p.x) < 1.6)) continue;
        const half = e.type === 'gap' ? e.len / 2 : 0.8;
        const edge = p.z - (e.z + half);                    // distance to the near edge
        const lead = Math.max(0.5, (jd - (e.type === 'gap' ? e.len : 1.6)) / 2);
        if (p.grounded && edge > 0 && edge < lead + p.speed * 0.03 && edge > lead - p.speed * 0.05) jump = true;
      }
    }
    return { steer, consumeJump: () => jump };
  }
}

// Run one seed headless. Returns { seed, survived, time, distance, hits }.
export function runSeed(seed, { seconds = CONFIG.bot.testSeconds, startDist = CONFIG.bot.testStartDist } = {}) {
  const run = new Run(new Scene(), seed, Math.max(0, startDist - 3 * CONFIG.chunk.length));
  const bot = new Bot(run);
  const dt = CONFIG.subStep;
  let t = 0, firstHit = null;
  while (t < seconds && run.alive) {
    run.update(dt, bot.decide());
    run.events.length = 0;
    if (run.hits > 0 && !firstHit) {
      firstHit = { t, dist: run.distance, speed: run.penguin.speed, pattern: run.chunks.chunks.find((c) => run.penguin.z <= c.z && run.penguin.z > c.z - c.spec.length)?.spec.id };
      break;
    }
    t += dt;
  }
  return { seed, survived: !firstHit, time: t, distance: run.distance, hit: firstHit, stats: run.chunks.stats() };
}
