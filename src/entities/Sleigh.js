import { Group } from 'three';
import { box, sphere, cone, cylinder } from '../kit/Primitives.js';
import { CONFIG } from '../config.js';

// Santa's sleigh, built from kit primitives. Never causes damage.
export class Sleigh {
  constructor() {
    const g = this.root = new Group();
    g.add(box('santaRed', 1.6, 0.55, 1.0, [0, 0.45, 0]));
    g.add(box('snowWhite', 0.2, 0.7, 1.02, [-0.8, 0.6, 0]));          // white-trimmed back
    g.add(box('snowWhite', 1.62, 0.1, 1.02, [0, 0.76, 0]));
    for (const z of [-0.4, 0.4]) {
      g.add(box('beltGold', 2.0, 0.1, 0.1, [0, 0.05, z]));            // runners
      g.add(box('beltGold', 0.1, 0.3, 0.1, [-0.6, 0.2, z]));
      g.add(box('beltGold', 0.1, 0.3, 0.1, [0.6, 0.2, z]));
    }
    g.add(cone('santaRed', 0.28, 0.7, [0.2, 1.15, 0]));               // Santa body
    g.add(sphere('snowShadow', 0.2, [0.2, 1.62, 0]));                 // head
    g.add(sphere('snowWhite', 0.17, [0.2, 1.52, -0.1], [1, 0.8, 0.8])); // beard
    g.add(cone('santaRed', 0.2, 0.4, [0.2, 1.9, 0]));                 // hat
    g.add(sphere('snowWhite', 0.07, [0.2, 2.12, 0]));                 // pom
    g.add(box('beltGold', 0.3, 0.3, 0.3, [-0.45, 1.0, 0.2]));         // presents
    g.add(box('glacierBlue', 0.28, 0.25, 0.28, [-0.45, 1.27, 0.2]));
    g.add(box('santaRed', 0.28, 0.25, 0.3, [-0.35, 1.0, -0.25]));
    g.root = g;
    g.scale.setScalar(CONFIG.sleigh.scale);
    this.bob = 0;
    this.nextThrow = 2;
    this.facing = -1;
  }
  // Follows above and ahead of the penguin; bobs gently.
  update(dt, px, pz) {
    const S = CONFIG.sleigh;
    this.bob += dt;
    this.root.position.set(px * 0.6 + Math.sin(this.bob * 0.7) * 3, S.height + Math.sin(this.bob * 2) * S.bobAmount, pz - S.ahead);
    this.root.rotation.set(0, Math.PI / 2 * 1.0 - 0.0, Math.sin(this.bob * 2) * 0.08);
    this.root.rotation.y = Math.PI / 2;
  }
}
