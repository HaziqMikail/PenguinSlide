import { Group, Mesh, BoxGeometry, PlaneGeometry } from 'three';
import { sphere, box, cone, cylinder, ico, blobShadow } from '../kit/Primitives.js';
import { mat } from '../kit/Materials.js';
import { CONFIG } from '../config.js';

// Every obstacle is built from kit primitives (<= ~15 each) and pooled by the world.
function tree() {
  const g = new Group();
  g.add(cylinder('woodBrown', 0.28, 1.0, [0, 0.5, 0]));
  const layers = [[1.25, 1.5, 1.7], [0.95, 1.3, 2.7], [0.65, 1.1, 3.55]];
  for (const [r, h, y] of layers) {
    g.add(cone('pineTeal', r, h, [0, y - 0.1, 0]));
    g.add(cone('snowWhite', r * 0.62, h * 0.5, [0, y + h * 0.2, 0]));
  }
  g.add(blobShadow(1.2));
  return g;
}

function rock(variant = 0) {
  const g = new Group();
  const s = 0.85 + (variant % 3) * 0.12;
  const body = ico('rockBlueGrey', 0.6, [0, 0.38, 0], [1.2 * s, 0.85, 1.0 * s]);
  body.rotation.y = variant * 1.3;
  g.add(body);
  g.add(ico('snowWhite', 0.36, [0, 0.72, 0], [1.1 * s, 0.5, 0.95 * s]));
  g.add(blobShadow(0.95));
  return g;
}

function snowman() {
  const g = new Group();
  g.add(sphere('snowWhite', 0.62, [0, 0.55, 0]));
  g.add(sphere('snowWhite', 0.46, [0, 1.25, 0]));
  g.add(sphere('snowWhite', 0.34, [0, 1.7, 0]));
  const nose = cone('carrotOrange', 0.07, 0.3, [0, 1.7, -0.36]);
  nose.rotation.x = -Math.PI / 2;
  g.add(nose);
  for (const s of [-1, 1]) {
    g.add(sphere('penguinNavy', 0.05, [s * 0.12, 1.78, -0.3]));
    const arm = box('woodBrown', 0.05, 0.6, 0.05, [s * 0.62, 1.25, 0]);
    arm.rotation.z = s * 0.9;
    g.add(arm);
  }
  g.add(sphere('penguinNavy', 0.04, [0, 1.15, -0.44]));
  g.add(sphere('penguinNavy', 0.04, [0, 0.95, -0.52]));
  const scarf = new Mesh(new BoxGeometry(0.7, 0.1, 0.7), mat('santaRed'));
  scarf.position.set(0, 1.5, 0);
  g.add(scarf);
  g.add(blobShadow(0.95));
  return g;
}

function bump() {
  const g = new Group();
  g.add(sphere('snowWhite', 1, [0, 0, 0], [1.1, 0.4, 1.1]));
  g.add(blobShadow(1.2));
  return g;
}

// Ice wall: width is applied by scaling the group in x.
function wall() {
  const g = new Group();
  const parts = [
    ['glacierBlue', -0.38, 1.7, 0.24], ['iceLight', -0.12, 2.0, -0.2], ['glacierBlue', 0.14, 1.85, 0.2], ['iceLight', 0.38, 1.6, -0.24],
  ];
  parts.forEach(([c, x, h, rz], i) => {
    const m = box(c, 0.3, h, 1.0, [x, h / 2, 0]);
    m.rotation.z = rz * 0.35;
    g.add(m);
    g.add(box('snowWhite', 0.32, 0.12, 1.02, [x, h + 0.02, 0]));
  });
  g.add(blobShadow(1.1));
  return g;
}

// Crevasse: dark strip with jagged white snow edges and a faint blue glow.
function gap() {
  const g = new Group();
  const strip = box('crevasseDeep', 1, 0.05, 1, [0, 0.03, 0]);
  strip.userData.role = 'strip';
  g.add(strip);
  const glow = new Mesh(new PlaneGeometry(1, 1), mat('frostShadow'));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06; glow.scale.set(0.7, 0.4, 1);
  glow.userData.role = 'glow';
  g.add(glow);
  g.userData.edges = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const e = cone('snowWhite', 0.35, 0.5, [0, 0.12, 0]);
      e.rotation.x = side * Math.PI / 2 * 0.8;
      e.userData.side = side; e.userData.i = i;
      g.userData.edges.push(e);
      g.add(e);
    }
  }
  return g;
}

// Hole: a round dark pit with a ring of jagged white snow around the rim.
function hole() {
  const g = new Group();
  g.add(cylinder('crevasseDeep', 0.95, 0.05, [0, 0.03, 0]));
  g.add(cylinder('frostShadow', 0.6, 0.06, [0, 0.045, 0]));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const e = cone('snowWhite', 0.3, 0.45, [Math.cos(a) * 1.0, 0.16, Math.sin(a) * 1.0]);
    e.scale.set(1, 0.7 + (i % 3) * 0.25, 1);
    g.add(e);
  }
  return g;
}

// Boulder: big solid rock (not jumpable), a cluster of low-poly stones with a snow cap.
function boulder() {
  const g = new Group();
  g.add(ico('rockBlueGrey', 0.95, [0, 0.8, 0], [1.1, 1.0, 1.05]));
  g.add(ico('rockBlueGrey', 0.55, [0.7, 0.45, 0.35], [1.0, 0.9, 1.0]));
  g.add(ico('frostShadow', 0.45, [-0.65, 0.4, -0.3], [1.0, 0.9, 1.0]));
  g.add(ico('snowWhite', 0.5, [0, 1.5, 0], [1.1, 0.45, 1.0]));
  g.add(blobShadow(1.5));
  return g;
}

// Ice spike: a cluster of pointed Glacier Blue crystals (the only thin shape, allowed for ice).
function spike() {
  const g = new Group();
  const big = cone('glacierBlue', 0.62, 2.4, [0, 1.2, 0]);
  g.add(big);
  g.add(cone('iceLight', 0.4, 1.5, [0.6, 0.75, 0.2]));
  g.add(cone('iceBlue', 0.36, 1.3, [-0.5, 0.65, -0.3]));
  g.add(cone('snowWhite', 0.3, 0.5, [0, 2.15, 0]));
  g.add(blobShadow(1.0));
  return g;
}

export const BUILDERS = { tree, rock, snowman, bump, wall, gap, hole, boulder, spike };
export const OBSTACLE_TYPES = ['tree', 'rock', 'rock1', 'rock2', 'snowman', 'bump', 'wall', 'gap', 'hole', 'boulder', 'spike'];

export function buildObstacle(key) {
  if (key.startsWith('rock')) return rock(Number(key.slice(4)) || 0);
  return BUILDERS[key]();
}

// Fit a pooled wall/gap to its spec (width / length), deterministic.
export function configureObstacle(mesh, o) {
  const key = mesh.userData.poolKey;
  if (key === 'wall') mesh.scale.set((o.w ?? 4) / 1.0, 1, 1);
  if (key === 'gap') {
    const w = o.w ?? CONFIG.slope.width;
    for (const c of mesh.children) {
      if (c.userData.role === 'strip') c.scale.set(w, 1, o.len);
      if (c.userData.role === 'glow') c.scale.set(w * 0.9, o.len * 0.8, 1);
    }
    for (const e of mesh.userData.edges) {
      const n = 9, t = (e.userData.i + 0.5) / n;
      e.position.set(-w / 2 + t * w, 0.14, e.userData.side * (o.len / 2 + 0.05));
      e.scale.set(1, 0.6 + ((e.userData.i * 37) % 5) * 0.2, 1);
    }
  }
}
