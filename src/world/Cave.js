import { BoxGeometry, IcosahedronGeometry, ConeGeometry, Matrix4, Quaternion, Euler, Vector3, Group, Mesh } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat, matGlow } from '../kit/Materials.js';
import { CONFIG } from '../config.js';
import { makeRng } from './Generator.js';

// Ice cave geometry. Every cave chunk gets a pre-built "shell" (floor, walls, ceiling, icicles,
// stalagmites, glowing crystals) and the first / last chunk of a cave get a rock mouth.
// Everything is built from the kit's primitives (box, low-detail icosahedron, 8-sided cone),
// merged per palette colour, built once at load and then reused by pooling. No textures.
const BOX = new BoxGeometry(1, 1, 1);
const ICO = new IcosahedronGeometry(1, 0);
const CONE = new ConeGeometry(1, 1, 8);
const PI = Math.PI;

class Builder {
  constructor() { this.parts = new Map(); }
  add(color, geo, pos, scale = [1, 1, 1], rot = [0, 0, 0]) {
    const m = new Matrix4().compose(new Vector3(...pos), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(...scale));
    let g = geo.clone().applyMatrix4(m);
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    if (!this.parts.has(color)) this.parts.set(color, []);
    this.parts.get(color).push(g);
  }
  // [{ color, geometry }] one merged geometry per palette colour.
  merge() {
    return [...this.parts].map(([color, list]) => ({ color, geometry: mergeGeometries(list) }));
  }
}

const icicle = (b, r, x, z, topY, h, rad, color) => b.add(color, CONE, [x, topY - h / 2, z], [rad, h, rad], [PI, 0, 0]);
const stalag = (b, x, z, h, rad, color) => b.add(color, CONE, [x, h / 2, z], [rad, h, rad]);
const crystals = (b, r, x, z, lean) => {
  for (let i = 0; i < 3; i++) {
    const h = r.range(1.2, 2.5);
    b.add('frostCyan#glow', CONE, [x + (i - 1) * 0.45, h / 2, z + r.range(-0.3, 0.3)], [0.28, h, 0.28], [r.range(-0.25, 0.25), 0, lean + r.range(-0.2, 0.2)]);
  }
};

function shellParts(v) {
  const C = CONFIG.cave, W = C.wallX, H = C.ceilingY, L = CONFIG.chunk.length;
  const r = makeRng(9000 + v * 131), b = new Builder();
  // Icy floor: Ice Light slab with Ice Blue patches (top stays just under the blob shadows).
  b.add('iceLight', BOX, [0, 0, -L / 2], [W * 2 + 2, 0.03, L]);
  for (let i = 0; i < 7; i++) b.add('iceBlue', BOX, [r.range(-W + 2, W - 2), -0.003, -r.range(3, L - 3)], [r.range(3, 7), 0.04, r.range(2, 6)], [0, r.range(0, PI), 0]);
  for (const s of [-1, 1]) {
    // Walls: slab plus bulging boulders (never closer than 10.6 from the centre line).
    b.add('rockBlueGrey', BOX, [s * (W + 2.5), (H + 3) / 2, -L / 2], [5, H + 3, L]);
    const cols = ['rockBlueGrey', 'frostShadow', 'glacierBlue'];
    for (let i = 0; i < 10; i++) {
      const rr = r.range(1.6, 3.0);
      b.add(cols[i % 3], ICO, [s * (W + rr - r.range(0.2, 0.9)), r.range(0.5, H - 1), -(i + r.range(0.2, 0.8)) * L / 10], [rr, rr * r.range(1.2, 2.2), rr * 1.2], [0, r.range(0, PI), 0]);
    }
    for (let i = 0; i < 4; i++) b.add('snowWhite', ICO, [s * (W - 0.3), 0.2, -r.range(2, L - 2)], [1.5, 0.5, r.range(2, 3.4)]);   // snow drifts
    for (let i = 0; i < 7; i++) stalag(b, s * r.range(10.2, W - 0.4), -r.range(1, L - 1), r.range(1, 2.8), r.range(0.35, 0.75), ['iceBlue', 'glacierBlue', 'iceLight'][i % 3]);
    crystals(b, r, s * (W - 1.3), -r.range(8, L - 8), -s * 0.3);
  }
  // Ceiling, hanging rock blobs and icicles.
  b.add('rockBlueGrey', BOX, [0, H + 1.25, -L / 2], [2 * (W + 3), 2.5, L]);
  for (let i = 0; i < 6; i++) { const rr = r.range(1.5, 3); b.add(i % 2 ? 'frostShadow' : 'glacierBlue', ICO, [r.range(-W + 1, W - 1), H - 0.1, -r.range(2, L - 2)], [rr, rr * 0.5, rr]); }
  for (let i = 0; i < 30; i++) icicle(b, r, r.range(-W + 1, W - 1), -r.range(1, L - 1), H, r.range(1.4, 3.0), r.range(0.22, 0.5), ['iceLight', 'iceBlue', 'snowWhite'][i % 3]);
  return b.merge();
}

function mouthParts() {
  const C = CONFIG.cave, W = C.wallX, H = C.ceilingY, D = C.mouthDepth, open = C.mouthHalf, outer = W + 4, archH = 9.5;
  const r = makeRng(777), b = new Builder();
  for (const s of [-1, 1]) {
    b.add('rockBlueGrey', BOX, [s * (open + outer) / 2, 8.5, -D / 2], [outer - open, 17, D]);                // pillars
    b.add('rockBlueGrey', ICO, [s * (open - 1.4), archH - 1.0, -D * 0.45], [2.8, 2.8, 2.6]);                  // rounded arch corners
    b.add('frostShadow', ICO, [s * (open + 1.2), 2.2, 0.4], [2.2, 3, 1.5]);                                   // frame stones
    b.add('glacierBlue', ICO, [s * (open + 2.5), 6.5, 0.3], [1.8, 2.6, 1.3]);
    b.add('rockBlueGrey', ICO, [s * (outer + 2.5), 3.5, -D / 2], [6, 7.5, 5]);                                // flank boulders
    b.add('snowWhite', ICO, [s * (outer + 2.5), 8.6, -D / 2], [4.2, 1.6, 3.6]);
    b.add('frostShadow', ICO, [s * (outer + 1), 11, -D / 2], [4.5, 5, 4]);
    crystals(b, r, s * (open + 0.5), 0.8, -s * 0.35);
  }
  b.add('rockBlueGrey', BOX, [0, (archH + H + 3) / 2, -D / 2], [outer * 2, H + 3 - archH, D]);                // lintel
  b.add('rockBlueGrey', ICO, [-6, H + 4, -D / 2], [8, 5, 4.5]);                                               // mound on top
  b.add('rockBlueGrey', ICO, [7, H + 3.5, -D / 2], [7, 4.5, 4.2]);
  b.add('snowWhite', ICO, [-6, H + 7, -D / 2], [5.5, 1.6, 3.2]);
  b.add('snowWhite', ICO, [7, H + 6, -D / 2], [5, 1.5, 3]);
  b.add('snowWhite', BOX, [0, H + 3.05, -D / 2], [outer * 2, 0.4, D]);                                        // snow along the top edge
  for (let i = 0; i < 11; i++) icicle(b, r, -open + 0.9 + i * ((open * 2 - 1.8) / 10), -0.5, archH, r.range(1.2, 2.8), r.range(0.25, 0.45), ['iceLight', 'iceBlue', 'snowWhite'][i % 3]);
  return b.merge();
}

const cache = new Map();
function partsFor(key) {
  let p = cache.get(key);
  if (!p) { p = key === 'mouth' ? mouthParts() : shellParts(Number(key.slice(5))); cache.set(key, p); }
  return p;
}

// Pool builder: a Group of one merged Mesh per colour. Geometries are shared between instances.
export function buildCaveObject(key) {
  const g = new Group();
  for (const { color, geometry } of partsFor(key)) {
    const glow = color.endsWith('#glow');
    const m = new Mesh(geometry, glow ? matGlow(color.split('#')[0]) : mat(color));
    g.add(m);
  }
  return g;
}

// Build all geometry up front (at load) so entering the first cave never hitches.
export function warmCave() {
  for (let v = 0; v < CONFIG.cave.variants; v++) partsFor('shell' + v);
  partsFor('mouth');
}
