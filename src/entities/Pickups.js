import { Group } from 'three';
import { box, blobShadow } from '../kit/Primitives.js';

function giftBox(body, ribbon) {
  const g = new Group();
  g.add(box(body, 0.6, 0.5, 0.6, [0, 0, 0]));
  g.add(box(ribbon, 0.12, 0.52, 0.62, [0, 0, 0]));
  g.add(box(ribbon, 0.62, 0.52, 0.12, [0, 0, 0]));
  g.add(box(ribbon, 0.22, 0.12, 0.12, [0, 0.3, 0]));
  return g;
}

// Pickups float and bob; the animated child is `body`, the shadow stays on the ground.
function wrap(body, shadowR) {
  const g = new Group();
  g.userData.body = body;
  g.add(body);
  if (shadowR) { const s = blobShadow(shadowR); g.userData.shadow = s; g.add(s); }
  return g;
}

export function buildPickup(key) {
  if (key === 'presentRed') return wrap(giftBox('santaRed', 'beltGold'), 0.4);
  if (key === 'presentGold') return wrap(giftBox('beltGold', 'santaRed'), 0.4);
  if (key === 'presentBlue') return wrap(giftBox('glacierBlue', 'beltGold'), 0.4);
  throw new Error('unknown pickup ' + key);
}
