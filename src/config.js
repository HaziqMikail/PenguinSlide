// All tuning numbers live here.
export const CONFIG = {
  slope: { width: 18, lanes: 6, groundWidth: 160, groundLength: 500, tilt: -0.1 },
  banks: { spacing: 8, count: 30, offsetX: 9.6 },
  speed: { start: 14, smoothing: 2.5, iceSmoothing: 6 },
  steer: { maxLateralSpeed: 10, accel: 60, drag: 8 },
  jump: { liftOff: 9, gravity: 28, coyoteTime: 0.08, bufferTime: 0.1 },
  penguin: {
    halfWidth: 0.6, hitRadius: 0.45, restHeight: 0.35, slidePitch: -1.2, jumpPitch: -0.8,
    leanAmount: 0.35, waddleSpeed: 11, waddleAmount: 0.08,
    squashTime: 0.18, squashAmount: 0.25,
  },
  camera: {
    offset: { x: 0, y: 5.5, z: 9 }, lookAhead: 8,
    fov: 60, fovMax: 75, near: 0.1, far: 500,
    followLateral: 0.7, smoothing: 6, leanAmount: 0.05,
  },
  fog: { near: 35, far: 120 },
  light: { hemiIntensity: 2.2, dirIntensity: 1.3, dirPosition: { x: 6, y: 12, z: 4 } },
  shadow: { opacity: 0.35, radius: 0.7 },
  maxDelta: 0.05,
  subStep: 0.025,

  frost: {
    metersPerLevel: 500, maxLevel: 5,
    baseSpeed: [14, 18, 22, 26, 30, 34],
    maxSpeed: 38, rampStart: 2500, rampPerMeter: 0.004,
  },
  // Extra ice boosters placed anywhere across the slope; more of them (and longer) as the frost level rises.
  boost: { baseChance: 0.03, perLevel: 0.1, startChunk: 8, patternBase: 0.25, patternPerLevel: 0.4, maxChance: 0.9, caveBonus: 0.1, secondFromLevel: 1, secondPerLevel: 0.12, secondMax: 0.8, minLen: 6, maxLen: 8, lenPerLevel: 1.2, margin: 0.6, xRange: 6.6, laneMargin: 1.0, reachFactor: 1.0, maxActiveLanes: 2, fillMaxGap: 20 },
  ice: { boost: 1.5, extraTime: 1.0, accelMul: 0.4, dragMul: 0.2, minLen: 6, maxLen: 10, width: 4.5 },
  hit: { hearts: 3, invuln: 1.5, speedDrop: 0.4, recover: 1.5, shake: 0.3, flash: 0.25, blinkRate: 12 },
  bump: { launch: 6.5 },
  obstacles: {
    boulder: { r: 1.15, h: 1.8 },
    spike: { r: 0.7, h: 2.4 },
    tree: { r: 0.75, h: 3.6 },
    rock: { r: 0.8, h: 0.9 },
    snowman: { r: 0.7, h: 1.8 },
    bump: { r: 1.1, h: 0.4 },
    hole: { r: 0.95 },
    wall: { depth: 1.2, h: 2.0 },
    gapEdgeForgive: 0.3,
  },
  pickups: {
    collectRadius: 1.1, collectHeight: 1.3,
    presentScore: 10, goldScore: 25, fallTime: 0.5, bounceTime: 0.22, bounceHeight: 0.35,
    floatHeight: 0.8, bobAmount: 0.12, spinSpeed: 1.6,
  },
  scatter: { minCount: 5, maxCount: 8, perLevel: 1.2, maxCountCap: 14, lightMin: 3, lightMax: 4, jitter: 0.3, guarantee: 2, minSpacing: 3.6, margin: 1.0, zMin: 2, zMax: 38, rockMinLevel: 0, holeMinLevel: 1, snowmanMinLevel: 2, caveBoulderWeight: 2.5 },
  chunk: { length: 40, ahead: 160, behind: 30, calmEvery: 4, rebaseAt: 4000 },
  fair: {
    reactionTime: 1.1, minReaction: 14, corridorMin: 3.2, penguinWidth: 1.2,
    lateralFactor: 0.7, iceLateralFactor: 0.55, jumpFactor: 0.8, slopeHalf: 8.4,
    gapMin: 4, gapMax: 9, hardBoost: 0.6,
  },
  gold: { chance: 0.35 },
  // One line of gifts per chunk (never side by side), 4-5 gifts, evenly spaced along the safe corridor.
  gifts: { min: 4, max: 5, spacing: 5.5, curve: 0.8, airHeight: 1.0 },
  // Santa flies ahead of the penguin and drops every gift. `ahead` must beat fallTime x the fastest speed (about 57 with a booster).
  sleigh: { height: 7.5, ahead: 45, bobAmount: 0.4, scale: 2.0, swaySpeed: 0.7, swayAmount: 3, followRate: 4, blendDistance: 30 },
  particles: { max: 700, snowfall: 260, snowfallBox: 40 },
  score: { perMeter: 1 },
  // Ice cave zones: alternate every `every` metres, starting outside (0-2000 outside, 2000-4000 cave, ...).
  cave: {
    every: 2000, fadeIn: 45, fadeOutBefore: 25, fadeOutAfter: 25,
    ceilingY: 13, wallX: 11.5, mouthDepth: 4, mouthHalf: 9.9,
    fog: { near: 12, far: 70 }, extraIce: 0.35, variants: 4,
  },
  bot: { lookahead: 1.5, deadzone: 0.25, testSeconds: 300, testSeeds: 20, testStartDist: 2800 },
};

export function levelForDistance(d) {
  return Math.max(0, Math.min(CONFIG.frost.maxLevel, Math.floor(d / CONFIG.frost.metersPerLevel)));
}
export function speedForDistance(d) {
  const F = CONFIG.frost;
  const lvl = levelForDistance(d);
  let s = F.baseSpeed[lvl];
  if (lvl === F.maxLevel) s = Math.min(F.maxSpeed, s + Math.max(0, d - F.rampStart) * F.rampPerMeter);
  return s;
}

// Zone for a distance in metres: 'outside' or 'cave' (alternates every cave.every).
export function zoneAt(d) {
  return Math.floor(Math.max(0, d) / CONFIG.cave.every) % 2 === 1 ? 'cave' : 'outside';
}
// Distance to the next zone boundary (positive).
export function nextBoundary(d) {
  const e = CONFIG.cave.every;
  return (Math.floor(Math.max(0, d) / e) + 1) * e;
}

const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
// 0 = fully outside look, 1 = fully inside the cave. Fades in before a mouth and out around the exit.
export function caveAmount(d) {
  const C = CONFIG.cave, e = C.every, k = Math.floor(Math.max(0, d) / e);
  const up = (s) => smooth((d - (s - C.fadeIn)) / C.fadeIn);
  const down = (end) => 1 - smooth((d - (end - C.fadeOutBefore)) / (C.fadeOutBefore + C.fadeOutAfter));
  if (k % 2 === 1) return Math.min(up(k * e), down((k + 1) * e));
  return Math.max(up((k + 1) * e), k > 0 ? down(k * e) : 0);
}
