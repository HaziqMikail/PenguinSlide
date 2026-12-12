import { WebGLRenderer, PerspectiveCamera, Mesh, SphereGeometry, Group, DoubleSide } from 'three';
import { CONFIG, levelForDistance, caveAmount, zoneAt } from '../config.js';
import { Input } from './Input.js';
import { Scenery } from '../world/Scenery.js';
import { Sleigh } from '../entities/Sleigh.js';
import { Run } from './Run.js';
import { Particles } from '../fx/Particles.js';
import { FrostOverlay } from '../fx/FrostOverlay.js';
import { SpeedLines } from '../fx/SpeedLines.js';
import { HUD } from '../ui/HUD.js';
import { Menus } from '../ui/Menus.js';
import { AudioSys } from './Audio.js';
import { loadBest, saveBest } from './Score.js';
import { sphere } from '../kit/Primitives.js';
import { mat } from '../kit/Materials.js';
import { Debug } from './Debug.js';

const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const params = new URLSearchParams(location.search);

// State machine: title | playing | paused | gameover.
export class Game {
  constructor() {
    this.renderer = new WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    document.body.appendChild(this.renderer.domElement);
    this.camera = new PerspectiveCamera(CONFIG.camera.fov, 1, CONFIG.camera.near, CONFIG.camera.far);

    this.input = new Input();
    this.scenery = new Scenery();
    const scene = this.scenery.scene;
    this.seed = params.has('seed') ? Number(params.get('seed')) >>> 0 : (Math.random() * 4294967296) >>> 0;
    this.run = new Run(scene, this.seed);
    this.sleigh = new Sleigh();
    scene.add(this.sleigh.root);
    this.particles = new Particles(scene);
    this.snowfall = this.makeSnowfall();

    this.ui = document.createElement('div');
    this.ui.id = 'ui';
    document.body.appendChild(this.ui);
    this.frost = new FrostOverlay(document.body);
    this.lines = new SpeedLines(document.body);
    this.hud = new HUD(this.ui);
    this.audio = new AudioSys();
    this.debug = new Debug(scene);
    this.best = loadBest();
    this.menus = new Menus(this.ui, {
      start: () => this.startRun(), retry: () => this.startRun(), restart: () => this.startRun(),
      resume: () => this.resume(), menu: () => this.toTitle(),
      how: () => this.menus.show('how'), credits: () => this.menus.show('credits'), back: () => this.menus.show('title'),
    });

    this.camX = 0; this.camRoll = 0; this.shake = 0; this.fov = CONFIG.camera.fov;
    this.state = 'title';
    this.hintT = 0;
    this.speedK = 0;
    this.frostLevelSmooth = 0;
    this.toTitle();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('blur', () => { if (this.state === 'playing') this.pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.pause(); });

    this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
    window.__game = this;     // handle for the browser autoplay bot / debugging
  }

  makeSnowfall() {
    return { t: 0 };
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.applyView();
  }

  // On the title the menu sits on the left, so the live scene is shifted to the right.
  applyView() {
    const w = window.innerWidth, h = window.innerHeight;
    if (this.state === 'title' && w > 800) this.camera.setViewOffset(w, h, -w * 0.22, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  // ---- state transitions ----
  toTitle() {
    this.state = 'title';
    this.run.start(this.seed, 0);
    this.run.penguin.targetSpeed = CONFIG.frost.baseSpeed[0];
    this.hud.show(false);
    this.menus.setBest(this.best);
    this.menus.show('title');
    this.titleBot = true;
    this.applyView();
  }

  startRun() {
    this.audio.init();
    this.audio.play('click');
    if (!params.has('seed')) this.seed = (Math.random() * 4294967296) >>> 0;
    const startAt = params.has('dist') ? Number(params.get('dist')) : params.get('zone') === 'cave' ? CONFIG.cave.every : params.has('level') ? Number(params.get('level')) * CONFIG.frost.metersPerLevel : 0;
    this.run.start(this.seed, startAt);
    this.input.clearLatches();
    this.menus.hide();
    this.hud.show(true);
    this.state = 'playing';
    this.titleBot = false;
    this.applyView();
    this.hintT = 0;
    this.shake = 0;
    this.camX = this.run.penguin.x;
  }

  pause() { if (this.state !== 'playing') return; this.state = 'paused'; this.menus.show('pause'); }
  resume() { if (this.state !== 'paused') return; this.state = 'playing'; this.menus.hide(); this.input.clearLatches(); this.last = performance.now(); }

  gameOver() {
    this.state = 'gameover';
    const s = this.run.score;
    const total = s.total;
    const newBest = total > this.best;
    if (newBest) { saveBest(total); this.best = total; }
    this.menus.setOver({ meters: s.meters, presents: s.presents, total, best: this.best, newBest });
    this.audio.play('over');
    this.menus.show('over');
    this.hud.show(false);
  }

  // ---- events from the run: sound, particles, camera ----
  handleEvents() {
    const run = this.run, p = run.penguin;
    for (const e of run.events) {
      switch (e.type) {
        case 'jump': this.audio.play('jump'); this.particles.burst(p.x, 0.2, p.z, 6, 2.5); break;
        case 'land': this.audio.play('land'); this.particles.burst(e.x, 0.15, e.z, 10, 3); break;
        case 'bump': this.audio.play('jump'); this.particles.burst(e.x, 0.3, e.z, 8, 3); break;
        case 'present': this.audio.play('present'); this.particles.burst(e.x, e.y + 0.3, e.z, 8, 2.5, 'beltGold', 0.12, 0.5); break;
        case 'gold': this.audio.play('gold'); this.particles.burst(e.x, e.y + 0.3, e.z, 12, 3, 'beltGold', 0.14, 0.6); break;
        case 'hit':
          this.audio.play(e.kind === 'gap' || e.kind === 'hole' ? 'crack' : 'crash'); this.audio.play('heart');
          this.shake = CONFIG.hit.shake; this.frost.hit(CONFIG.hit.flash);
          this.particles.burst(p.x, 0.6, p.z, 18, 4, 'snowWhite', 0.18, 0.8);
          break;
        case 'dead': this.gameOver(); break;
        case 'ice': this.audio.play('ice'); break;
        case 'drop': this.particles.burst(e.x, e.y - 0.4, e.z, 3, 1.5, 'beltGold', 0.12, 0.5); if (e.first) this.audio.play('drop'); break;
        case 'frost': this.audio.play('bells'); break;
        case 'rebase': this.shift(e.shift); break;
      }
    }
    run.events.length = 0;
  }

  // World rebase: move everything that holds absolute z along with it.
  shift(s) {
    this.camera.position.z += s;
    this.particles.p.forEach((q) => { if (q.life > 0) q.z += s; });
    this.scenery.rebase?.(s);
  }

  // ---- camera ----
  placeCamera(dt) {
    const C = CONFIG.camera, p = this.run.penguin;
    const targetX = p.x * C.followLateral;
    this.camX = dt === 0 ? targetX : damp(this.camX, targetX, C.smoothing, dt);
    // FOV rises from 60 to 75 as speed rises.
    const k = Math.min(1, Math.max(0, (p.speed - CONFIG.frost.baseSpeed[0]) / (CONFIG.frost.maxSpeed - CONFIG.frost.baseSpeed[0])));
    this.speedK = damp(this.speedK, k, 3, dt || 1);
    this.camera.fov = C.fov + (C.fovMax - C.fov) * this.speedK;
    this.applyView();
    let sx = 0, sy = 0;
    if (this.shake > 0) { const a = this.shake / CONFIG.hit.shake * 0.35; sx = (Math.random() - 0.5) * a; sy = (Math.random() - 0.5) * a; }
    this.camera.position.set(this.camX + C.offset.x + sx, C.offset.y + p.height * 0.3 + sy, p.z + C.offset.z);
    this.camera.lookAt(this.camX * 0.5 + p.x * 0.5, 0.5, p.z - C.lookAhead);
    const roll = -p.vx / CONFIG.steer.maxLateralSpeed * C.leanAmount;
    this.camRoll = dt === 0 ? roll : damp(this.camRoll, roll, 6, dt);
    this.camera.rotation.z += this.camRoll;
  }

  // ---- title attract mode: an easy bot slides on the generated slope ----
  titleSteer() {
    const run = this.run, p = run.penguin;
    let tx = 0;
    for (const c of run.chunks.chunks) {
      const lz = c.z - p.z - 7;     // distance ahead relative to lookahead
      if (c.z >= p.z - 7 && c.z - c.spec.length <= p.z - 7) {
        tx = pathXOf(c.spec.path, c.z - (p.z - 7));
        break;
      }
    }
    return tx;
  }

  // ---- main loop ----
  loop(now) {
    requestAnimationFrame(this.loop);
    const frameDt = Math.min((now - this.last) / 1000, CONFIG.maxDelta);
    this.last = now;
    const input = this.input;

    // Global keys.
    if (input.wasPressed('KeyM')) { const m = this.audio.toggleMute(); this.hud.setHint(m ? 'Muted' : ''); }
    if (input.wasPressed('Escape', 'KeyP')) { if (this.state === 'playing') this.pause(); else if (this.state === 'paused') this.resume(); }
    if (this.state === 'gameover' && input.wasPressed('Space', 'Enter')) this.startRun();
    if (this.state === 'title' && input.wasPressed('Enter', 'Space')) this.startRun();
    if (this.debug.handle(input, this)) { /* handled */ }

    const running = this.state === 'playing' || this.state === 'title';
    if (running) {
      let dt = frameDt;
      // Fixed sub-steps keep collisions reliable at high speed.
      while (dt > 0) {
        const step = Math.min(dt, CONFIG.subStep);
        this.stepRun(step);
        dt -= step;
      }
      this.handleEvents();
    }
    const pl = this.run.penguin;
    this.audio.update(this.state === 'playing' || this.state === 'title' ? pl.speed : 0, this.run.level, this.state === 'playing', this.state, this.cave || 0);
    this.input.endFrame();
    this.render(running ? frameDt : 0);
  }

  stepRun(dt) {
    const run = this.run;
    let input = this.input;
    if (this.state === 'title') input = this.attractInput();
    run.update(dt, input);
    if (this.state === 'gameover') return;
  }

  // Attract-mode input: follow the corridor, jump never needed on the easy opening patterns.
  attractInput() {
    const p = this.run.penguin;
    const tx = this.targetX();
    const dx = tx - p.x;
    return {
      steer: Math.abs(dx) < 0.3 ? 0 : Math.sign(dx),
      consumeJump: () => false,
    };
  }

  targetX() {
    const run = this.run, p = run.penguin;
    const look = p.z - CONFIG.bot.lookahead - p.speed * 0.15;
    for (const c of run.chunks.chunks) {
      if (look <= c.z && look > c.z - c.spec.length) return pathXOf(c.spec.path, c.z - look);
    }
    return 0;
  }

  render(dt) {
    const run = this.run, p = run.penguin;
    // Title attract: restart the easy slope when the penguin reaches the first real obstacles.
    if (this.state === 'title' && (run.distance > 150 || !run.alive)) { run.start(this.seed, 0); }
    if (this.state === 'title' && run.hearts < 3) run.hearts = 3;

    if (dt > 0) {
      this.shake = Math.max(0, this.shake - dt);
      this.hud.update(dt);
      const dist = run.distance + 6;
      this.cave = caveAmount(dist);
      this.scenery.update(p.z, this.frostLevelSmooth, this.cave, run.chunks.originOffset);
      this.sleigh.update(dt, run.santa);
      this.particles.update(dt);
      this.chunksAnim();
      this.effects(dt);
    }
    this.placeCamera(dt);

    if (this.state === 'playing') {
      this.hud.set({ hearts: run.hearts, score: run.score.total, meters: run.score.meters, level: run.level });
      this.hintT += dt;
      const best = this.best;
      this.hud.setHint(this.hintT < 4 && run.score.meters < 80 ? 'A / D to steer' : this.hintT < 8 && run.score.meters < 150 ? 'Space to jump' : '');
    }
    this.debug.update(this, run);
    this.renderer.render(this.scenery.scene, this.camera);
  }

  chunksAnim() {}

  // Snow spray, ice trail, speed lines, frost vignette and ambient snowfall.
  effects(dt) {
    const p = this.run.penguin, run = this.run;
    const fast = Math.max(0, (p.speed - 16) / 22);
    this.frostLevelSmooth = damp(this.frostLevelSmooth, run.level, 1.5, dt);
    if (p.grounded && this.state !== 'paused') {
      this.sprayT = (this.sprayT || 0) - dt;
      const every = 0.07 - fast * 0.045;
      while (this.sprayT <= 0) {
        this.sprayT += Math.max(0.02, every);
        const ice = p.iceTimer > 0;
        this.particles.emit(p.x + (Math.random() - 0.5) * 0.5, 0.15, p.z + 0.7, (Math.random() - 0.5) * 2, 1.2 + Math.random() * 1.5 + fast, 3 + Math.random() * 2, 0.45, 0.12 + fast * 0.08, ice ? 'frostCyan' : 'snowWhite');
      }
    }
    // Ambient snowfall around the camera (none inside the cave).
    this.fallT = (this.fallT || 0) - dt;
    while (this.fallT <= 0) {
      if ((this.cave || 0) > 0.5) { this.fallT = 0.1; break; }
      this.fallT += 0.03;
      const cam = this.camera.position;
      this.particles.emit(cam.x + (Math.random() - 0.5) * 36, 14 + Math.random() * 4, cam.z - Math.random() * 40, (Math.random() - 0.5) * 0.6, -5 - Math.random() * 2, 0, 3, 0.1, 'snowWhite', 0);
    }
    this.frost.update(dt, run.level, fast);
    this.lines.update(dt, Math.max(0, fast - 0.1) + (p.iceTimer > 0 ? 0.4 : 0), p.iceTimer > 0);
    // Pale sky with frost level.
  }
}

function pathXOf(pts, z) {
  if (z <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (z <= pts[i][0]) { const [za, xa] = pts[i - 1], [zb, xb] = pts[i]; return xa + (xb - xa) * ((z - za) / (zb - za)); }
  }
  return pts[pts.length - 1][1];
}
