import {
  Mesh, SphereGeometry, BoxGeometry, ConeGeometry, CylinderGeometry,
  TorusGeometry, CircleGeometry, IcosahedronGeometry,
} from 'three';
import { mat, matAlpha } from './Materials.js';
import { CONFIG } from '../config.js';

// Kit segment counts (plan section 4). Geometries are cached and shared.
const SPHERE_W = 12, SPHERE_H = 8, CONE_SEG = 8, CYL_SEG = 10;
const geoCache = new Map();
const geo = (key, make) => { let g = geoCache.get(key); if (!g) { g = make(); geoCache.set(key, g); } return g; };

function place(mesh, pos, scale) {
  if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
  if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
  return mesh;
}

export const sphere = (color, r = 0.5, pos, scale) =>
  place(new Mesh(geo(`s${r}`, () => new SphereGeometry(r, SPHERE_W, SPHERE_H)), mat(color)), pos, scale);
export const box = (color, w = 1, h = 1, d = 1, pos) =>
  place(new Mesh(geo(`b${w},${h},${d}`, () => new BoxGeometry(w, h, d)), mat(color)), pos);
export const cone = (color, r = 0.5, h = 1, pos) =>
  place(new Mesh(geo(`c${r},${h}`, () => new ConeGeometry(r, h, CONE_SEG)), mat(color)), pos);
export const cylinder = (color, r = 0.5, h = 1, pos) =>
  place(new Mesh(geo(`y${r},${h}`, () => new CylinderGeometry(r, r, h, CYL_SEG)), mat(color)), pos);
export const torus = (color, r = 0.5, tube = 0.12, pos) =>
  place(new Mesh(geo(`t${r},${tube}`, () => new TorusGeometry(r, tube, 6, 12)), mat(color)), pos);
export const ico = (color, r = 0.5, pos, scale) =>
  place(new Mesh(geo(`i${r}`, () => new IcosahedronGeometry(r, 0)), mat(color)), pos, scale);
export const halo = (color, r, opacity, pos) =>
  place(new Mesh(geo(`s${r}`, () => new SphereGeometry(r, SPHERE_W, SPHERE_H)), matAlpha(color, opacity)), pos);

// Blob shadow: soft dark-blue circle on the ground (no shadow maps).
export function blobShadow(radius = CONFIG.shadow.radius) {
  const m = new Mesh(geo(`sh${radius}`, () => new CircleGeometry(radius, 16)), matAlpha('frostShadow', CONFIG.shadow.opacity));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  return m;
}
