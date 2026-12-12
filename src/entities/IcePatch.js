import { Group } from 'three';
import { box } from '../kit/Primitives.js';
import { CONFIG } from '../config.js';

// Slightly raised pale-cyan decal (scaled to its length / width by the world).
export function buildIcePatch() {
  const g = new Group();
  const slab = box('frostCyan', 1, 0.06, 1, [0, 0.04, 0]);
  slab.userData.role = 'slab';
  const inner = box('iceLight', 1, 0.07, 1, [0, 0.045, 0]);
  inner.userData.role = 'inner';
  g.add(slab, inner);
  return g;
}

export function configureIcePatch(mesh, o) {
  const w = CONFIG.ice.width;
  for (const c of mesh.children) {
    const inner = c.userData.role === 'inner';
    c.scale.set(inner ? w * 0.8 : w, 1, inner ? o.len * 0.85 : o.len);
  }
}
