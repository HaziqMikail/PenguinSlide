import { MeshLambertMaterial } from 'three';

// The 16-colour palette (plan section 4). No other colours may be used.
export const PALETTE = {
  snowWhite: 0xffffff, snowShadow: 0xe8f3fb, iceLight: 0xd6eefa, iceBlue: 0xa9d8f2,
  glacierBlue: 0x6fb6e3, frostShadow: 0x3f82bd, deepFrost: 0x1f4e8c, crevasseDeep: 0x14396b,
  pineTeal: 0x2f6f8f, rockBlueGrey: 0x7c93ad, woodBrown: 0x8a5a3c, penguinNavy: 0x1b2a4f,
  santaRed: 0xd62839, beltGold: 0xe8b923, carrotOrange: 0xff9f1c, frostCyan: 0x7fe0ff,
};
export const css = (name) => '#' + PALETTE[name].toString(16).padStart(6, '0');

const cache = new Map();
function make(key, name, opts) {
  let m = cache.get(key);
  if (!m) {
    if (!(name in PALETTE)) throw new Error(`Unknown palette colour: ${name}`);
    m = new MeshLambertMaterial({ color: PALETTE[name], flatShading: true, ...opts });
    cache.set(key, m);
  }
  return m;
}
// Shared flat-shaded Lambert material per palette colour.
export const mat = (name) => make(name, name);
// Translucent variant (halos, blob shadows).
export const matAlpha = (name, opacity) =>
  make(`${name}@${opacity}`, name, { transparent: true, opacity, depthWrite: false });
// Fog-free variant for the distant mountains.
export const matNoFog = (name) => make(`${name}#nofog`, name, { fog: false });
// Self-lit variant for the glowing cave crystals (same palette colour, emissive on Lambert).
export const matGlow = (name) => make(`${name}#glow`, name, { emissive: PALETTE[name], emissiveIntensity: 0.7 });
