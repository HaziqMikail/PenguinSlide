import { CONFIG } from '../config.js';

// Pattern library: pure data (plan section 5). Local z runs 0..40 down the chunk.
// The slope is 18 wide = 6 lanes of 3 units. `path` is the declared safe corridor [z, x].
const HALF = CONFIG.slope.width / 2;
const LANES = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5];
const T = (x, z) => ({ type: 'tree', x, z });
const R = (x, z) => ({ type: 'rock', x, z });
const S = (x, z) => ({ type: 'snowman', x, z });
const H = (x, z) => ({ type: 'hole', x, z });
const B = (x, z) => ({ type: 'bump', x, z });
const range = (x, tol = 1.2) => [x - tol, x + tol];
const straight = (x) => [[0, x], [40, x]];

// Row of items on the lanes, leaving the lanes in `gaps` open.
const row = (mk, z, gaps) => LANES.filter((x) => !gaps.includes(x)).map((x) => mk(x, z));

// Ice wall door: two slabs leave an opening of width gw centred on gx.
const wallDoor = (gx, gw, z) => {
  const l = gx - gw / 2 + HALF, r = HALF - (gx + gw / 2);
  return [{ type: 'wall', x: -HALF + l / 2, z, w: l }, { type: 'wall', x: HALF - r / 2, z, w: r }];
};

const gate = (id, minLevel, weight, gx, z) => ({
  id, minLevel, weight, length: 40, entryX: range(gx), exitX: range(gx),
  path: straight(gx), objects: row(T, z, [gx]),
});

export const PATTERNS = [
  // Open slope: on its own it is empty; the generator may scatter single obstacles over it.
  { id: 'open_slope', minLevel: 0, weight: 2, length: 40, calm: true, entryX: [-8, 8], exitX: [-8, 8], path: straight(0), objects: [] },

  gate('tree_gate_a', 0, 3, -4.5, 22), gate('tree_gate_b', 0, 3, -1.5, 22),
  gate('tree_gate_c', 0, 3, 1.5, 22), gate('tree_gate_d', 0, 3, 4.5, 22),
  gate('tree_gate_far_l', 0, 1, -1.5, 32), gate('tree_gate_far_r', 0, 1, 1.5, 32),

  { id: 'slalom', minLevel: 0, weight: 3, length: 40, entryX: range(4.5), exitX: range(-1.5),
    path: [[0, 4.5], [12, 4.5], [28, -1.5], [40, -1.5]], objects: [...row(T, 12, [4.5]), ...row(T, 28, [-1.5])] },
  { id: 'slalom_snow', minLevel: 2, weight: 2, length: 40, entryX: range(4.5), exitX: range(-1.5),
    path: [[0, 4.5], [10, 4.5], [30, -1.5], [40, -1.5]], objects: [...row(S, 10, [4.5]), ...row(T, 30, [-1.5])] },

  // Rocks (height 0.9) can be jumped; a clear side lane keeps them dodgeable.
  { id: 'rock_hops', minLevel: 1, weight: 3, length: 40, entryX: range(-4.5), exitX: range(-4.5),
    path: straight(-4.5), objects: [R(-1.5, 22), R(1.5, 22), R(4.5, 22), R(7.5, 22)] },
  { id: 'rock_hops_wide', minLevel: 1, weight: 2, length: 40, entryX: range(6), exitX: range(6),
    path: straight(6), objects: [R(-7.5, 14), R(-4.5, 14), R(-1.5, 14), R(1.5, 14), R(-7.5, 32), R(-4.5, 32), R(-1.5, 32), R(1.5, 32)] },

  // Holes (jumpable, never a whole row) mixed with a clear lane.
  { id: 'hole_row', minLevel: 1, weight: 3, length: 40, entryX: range(1.5), exitX: range(1.5),
    path: straight(1.5), objects: [H(-7.5, 22), H(-4.5, 22), H(-1.5, 22), H(4.5, 22), H(7.5, 22)] },
  { id: 'hole_rock_mix', minLevel: 2, weight: 2, length: 40, entryX: range(-1.5), exitX: range(-1.5),
    path: straight(-1.5), objects: [H(-7.5, 14), R(-4.5, 14), H(1.5, 14), R(4.5, 14), H(7.5, 14), R(-7.5, 32), H(-4.5, 32), R(1.5, 32), H(4.5, 32)] },

  { id: 'bump_train', minLevel: 1, weight: 2, length: 40, calm: true, entryX: range(0, 3), exitX: range(0, 3),
    path: straight(0), objects: [B(0, 10), B(-1.5, 20), B(1.5, 30)] },

  { id: 'snowman_line', minLevel: 2, weight: 3, length: 40, entryX: range(-1.5), exitX: range(-1.5),
    path: straight(-1.5), objects: row(S, 24, [-1.5]) },

  { id: 'ice_wall_door', minLevel: 2, weight: 3, length: 40, entryX: range(-1.5), exitX: range(-1.5),
    path: straight(-1.5), objects: wallDoor(-1.5, 5.2, 24) },
  { id: 'ice_wall_door_narrow', minLevel: 4, weight: 3, length: 40, entryX: range(3), exitX: range(3),
    path: straight(3), objects: wallDoor(3, 3.6, 24) },

  { id: 'crevasse_jump', minLevel: 3, weight: 3, length: 40, entryX: range(0, 4), exitX: range(0, 4),
    path: straight(0), pathJumps: true, noMirror: true,
    objects: [{ type: 'gap', x: 0, z: 22, len: 'auto', w: CONFIG.slope.width }] },

  // Ice patch leading toward a Tree Gate placed far away (reaction spacing uses the boosted speed).
  { id: 'ice_shortcut', minLevel: 0, weight: 3, length: 40, entryX: range(1.5), exitX: range(1.5),
    path: straight(1.5), hasIce: true, objects: [{ type: 'ice', x: 1.5, z: 2, len: 7 }, ...row(T, 38, [1.5])] },
  { id: 'ice_shortcut_side', minLevel: 1, weight: 2, length: 40, entryX: range(-4.5), exitX: range(-4.5),
    path: straight(-4.5), hasIce: true, objects: [{ type: 'ice', x: -4.5, z: 2, len: 8 }, ...row(T, 38, [-4.5])] },
  { id: 'ice_straight', minLevel: 2, weight: 2, length: 40, entryX: range(0, 3), exitX: range(0, 3),
    path: straight(0), hasIce: true, objects: [{ type: 'ice', x: 0, z: 14, len: 10 }] },

  { id: 'funnel', minLevel: 2, weight: 2, length: 40, entryX: range(0, 3), exitX: range(0, 3),
    path: straight(0), objects: [T(-8.2, 10), T(8.2, 10), T(-7, 18), T(7, 18), T(-5.8, 26), T(5.8, 26), T(-4.6, 34), T(4.6, 34)] },

  { id: 'mixed_rows', minLevel: 3, weight: 3, length: 40, entryX: range(4.5), exitX: range(4.5),
    path: straight(4.5), objects: [...row(T, 12, [4.5]), ...row(R, 30, [4.5, 1.5])] },
  { id: 'mixed_rows_mid', minLevel: 4, weight: 2, length: 40, entryX: range(0), exitX: range(0),
    path: straight(0), objects: [...row(S, 8, [-1.5, 1.5]), ...row(T, 22, [-1.5, 1.5]), ...row(R, 36, [-1.5, 1.5])] },
];
