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
  ice: { boost: 1.5, extraTime: 1.0, accelMul: 0.4, dragMul: 0.2, minLen: 6, maxLen: 10, width: 4.5 },
  hit: { hearts: 3, invuln: 1.5, speedDrop: 0.4, recover: 1.5, shake: 0.3, flash: 0.25, blinkRate: 12 },
  bump: { launch: 6.5 },
  obstacles: {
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
    presentScore: 10, goldScore: 25, comboAt: 5, comboMul: 2,
    floatHeight: 0.8, bobAmount: 0.12, spinSpeed: 1.6,
  },
  scatter: { minCount: 5, maxCount: 8, perLevel: 1.2, maxCountCap: 14, lightMin: 3, lightMax: 4, jitter: 0.3, guarantee: 2, minSpacing: 3.6, margin: 1.0, zMin: 2, zMax: 38, rockMinLevel: 0, holeMinLevel: 1, snowmanMinLevel: 2 },
  chunk: { length: 40, ahead: 160, behind: 30, calmEvery: 4, rebaseAt: 4000 },
  fair: {
    reactionTime: 1.1, minReaction: 14, corridorMin: 3.2, penguinWidth: 1.2,
    lateralFactor: 0.7, iceLateralFactor: 0.55, jumpFactor: 0.8, slopeHalf: 8.4,
    gapMin: 4, gapMax: 9, hardBoost: 0.6,
  },
  gold: { chance: 0.35 },
  sleigh: { height: 7.5, ahead: 22, bobAmount: 0.4, throwEvery: 6, trailCount: 5, trailSpacing: 3.2, throwDistance: 70, scale: 1.4 },
  particles: { max: 700, snowfall: 260, snowfallBox: 40 },
  score: { perMeter: 1 },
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
