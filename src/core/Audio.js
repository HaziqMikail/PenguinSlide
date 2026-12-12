import { Howler } from 'howler';

// All sound is synthesised with WebAudio (no asset files). It runs on Howler's context and
// master gain, starts only after the first user interaction, and M mutes everything.
const MUSIC_VOL = 0.4, SFX_VOL = 0.8;
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

// A bouncy jingle in C major: 4 bars of 16 steps (sixteenth notes), looped forever.
// Chords per bar: C, Am, F, G. 0 = rest.
const MELODY = [
  79, 0, 0, 76, 0, 79, 0, 84,   0, 0, 83, 0, 79, 0, 0, 0,
  81, 0, 0, 77, 0, 81, 0, 84,   0, 0, 81, 0, 77, 0, 76, 0,
  77, 0, 0, 81, 0, 84, 0, 89,   0, 0, 88, 0, 84, 0, 0, 0,
  86, 0, 83, 0, 79, 0, 83, 0,   86, 0, 0, 0, 84, 0, 0, 0,
];
const ROOTS = [48, 45, 41, 43];                       // bass root per bar
const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
const STEPS = 64;

export class AudioSys {
  constructor() {
    this.ctx = null; this.muted = false; this.ready = false; this.level = 0;
    this.step = 0; this.nextTime = 0; this.loops = null; this.duck = 1;
    const unlock = () => { this.init(); window.removeEventListener('keydown', unlock); window.removeEventListener('pointerdown', unlock); };
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
  }

  init() {
    if (this.ready) return;
    try {
      this.ctx = Howler.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.out = this.ctx.createGain();
      this.out.connect(Howler.masterGain || this.ctx.destination);
      this.music = this.ctx.createGain(); this.music.gain.value = MUSIC_VOL;
      // Cave: muffled (low-pass) music with a short echo that fades in with the cave amount.
      this.musicLP = this.ctx.createBiquadFilter(); this.musicLP.type = 'lowpass'; this.musicLP.frequency.value = 20000;
      this.delay = this.ctx.createDelay(1); this.delay.delayTime.value = 0.3;
      this.feedback = this.ctx.createGain(); this.feedback.gain.value = 0.38;
      this.wet = this.ctx.createGain(); this.wet.gain.value = 0;
      this.music.connect(this.musicLP); this.musicLP.connect(this.out);
      this.musicLP.connect(this.delay); this.delay.connect(this.feedback); this.feedback.connect(this.delay);
      this.delay.connect(this.wet); this.wet.connect(this.out);
      this.sfx = this.ctx.createGain(); this.sfx.gain.value = SFX_VOL; this.sfx.connect(this.out);
      this.noiseBuf = this.makeNoise();
      this.startLoops();
      this.ready = true;
      this.nextTime = this.ctx.currentTime + 0.15;
      this.applyMute();
    } catch (e) { this.ready = false; }
  }

  makeNoise() {
    const b = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  // Looping noise beds: snow slide (volume/pitch with speed) and wind (louder with frost).
  startLoops() {
    const mk = (type, freq, q) => {
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = this.ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(this.sfx); src.start();
      return { f, g };
    };
    this.loops = { slide: mk('bandpass', 900, 0.6), wind: mk('lowpass', 500, 0.4) };
  }

  setMute(m) { this.muted = m; this.applyMute(); }
  toggleMute() { this.setMute(!this.muted); return this.muted; }
  applyMute() { if (this.out) this.out.gain.value = this.muted ? 0 : 1; }

  // Per-frame: loop mixing and the music sequencer (scheduled slightly ahead of time).
  update(speed, frostLevel, running, state, cave = 0) {
    if (!this.ready) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const t = this.ctx.currentTime, k = Math.min(1, speed / 38);
    this.loops.slide.g.gain.setTargetAtTime(running ? 0.1 + k * 0.25 : 0, t, 0.1);
    this.loops.slide.f.frequency.setTargetAtTime(600 + k * 1600, t, 0.1);
    this.loops.wind.g.gain.setTargetAtTime(running ? 0.04 + (frostLevel / 5) * 0.25 + k * 0.06 : 0.02, t, 0.3);
    this.level = frostLevel;
    this.musicLP.frequency.setTargetAtTime(20000 - cave * 17500, t, 0.3);
    this.wet.gain.setTargetAtTime(cave * 0.5, t, 0.3);
    // Music is quieter on menus and ducked while paused.
    const target = state === 'paused' ? 0.35 : state === 'playing' ? 1 : 0.8;
    this.music.gain.setTargetAtTime(MUSIC_VOL * target, t, 0.15);
    // Tempo rises a little with the frost level.
    const stepLen = 60 / (112 + frostLevel * 7) / 4;
    if (this.nextTime < t - 0.5) this.nextTime = t + 0.05;   // resync after a long stall (background tab)
    while (this.nextTime < t + 0.25) {
      this.playStep(this.step, this.nextTime, stepLen);
      this.nextTime += stepLen; this.step = (this.step + 1) % STEPS;
    }
  }

  playStep(i, when, len) {
    const bar = (i / 16) | 0, s = i % 16, lvl = this.level;
    const m = MELODY[i];
    if (m) {                                               // celesta: triangle + bright octave
      this.tone(NOTE(m), when, len * 3, 'triangle', 0.5, this.music);
      this.tone(NOTE(m + 12), when, len * 1.6, 'sine', 0.16, this.music);
    }
    if (s % 8 === 0) this.tone(NOTE(ROOTS[bar]), when, len * 6, 'sine', 0.55, this.music);          // bass
    if (s % 8 === 4) this.tone(NOTE(ROOTS[bar] + 12), when, len * 3, 'sine', 0.3, this.music);
    if (s % 4 === 2) for (const n of CHORDS[bar]) this.tone(NOTE(n), when, len * 2, 'triangle', 0.1, this.music); // off-beat chord plucks
    if (s % 4 === 0) this.tone(120, when, 0.1, 'sine', 0.5, this.music, 45);                       // soft kick
    if (s === 4 || s === 12) this.noise(when, 0.1, 0.22, 'highpass', 1800, this.music);            // soft snare
    if (s % 2 === 1 || lvl >= 3) this.noise(when, 0.03, 0.1, 'highpass', 7500, this.music);        // sleigh-bell hats
    if (lvl >= 1 && s % 4 === 0) this.tone(NOTE(96 + (bar % 2) * 3), when, 0.25, 'sine', 0.12, this.music); // bell shimmer
    if (lvl >= 3 && s % 8 === 6) this.tone(NOTE(CHORDS[bar][2] + 24), when, len * 2, 'triangle', 0.14, this.music); // extra top layer
  }

  tone(freq, when, dur, type, vol, dest, endFreq) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, when);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, when + dur);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(dest || this.sfx);
    o.start(when); o.stop(when + dur + 0.05);
  }

  noise(when, dur, vol, type, freq, dest) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx);
    s.start(when, Math.random()); s.stop(when + dur + 0.05);
  }

  // One-shot SFX.
  play(name, arg = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'jump': this.tone(300, t, 0.15, 'sine', 0.4, null, 620); break;
      case 'land': this.tone(120, t, 0.12, 'sine', 0.5, null, 50); this.noise(t, 0.1, 0.25, 'lowpass', 900); break;
      case 'present': this.tone(NOTE(84), t, 0.3, 'triangle', 0.5); this.tone(NOTE(91), t + 0.07, 0.3, 'triangle', 0.4); break;
      case 'gold': this.tone(NOTE(88), t, 0.3, 'triangle', 0.5); this.tone(NOTE(95), t + 0.07, 0.3, 'triangle', 0.4); this.tone(NOTE(100), t + 0.14, 0.4, 'triangle', 0.4); break;
      case 'crash': this.tone(90, t, 0.35, 'sawtooth', 0.4, null, 35); this.noise(t, 0.3, 0.5, 'lowpass', 700); break;
      case 'crack': this.noise(t, 0.2, 0.5, 'highpass', 2500); this.tone(900, t, 0.1, 'square', 0.15, null, 200); break;
      case 'ice': this.noise(t, 0.5, 0.35, 'bandpass', 2500); this.tone(500, t, 0.4, 'sine', 0.15, null, 1400); break;
      case 'heart': this.tone(NOTE(60), t, 0.2, 'square', 0.25, null, NOTE(52)); break;
      case 'over': [67, 64, 60, 55].forEach((n, i) => this.tone(NOTE(n), t + i * 0.2, 0.4, 'triangle', 0.4)); break;
      case 'drop': this.tone(NOTE(96), t, 0.1, 'sine', 0.22); this.tone(NOTE(103), t + 0.05, 0.12, 'sine', 0.16); break;
      case 'bells': for (let i = 0; i < 5; i++) this.tone(NOTE(96 + (i % 3) * 4), t + i * 0.08, 0.5, 'sine', 0.18); break;
      case 'click': this.tone(NOTE(88), t, 0.06, 'triangle', 0.3); break;
    }
  }
}
