import { Group } from 'three';
import { CONFIG } from '../config.js';
import { sphere, box, cone, torus, blobShadow } from '../kit/Primitives.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

// Penguin built from kit primitives. Faces -Z (belly toward -Z, so lying
// pitched forward puts the belly on the snow and the head in front).
export class Penguin {
  constructor() {
    const P = CONFIG.penguin;
    this.root = new Group();      // world position (x, y, z)
    this.pivot = new Group();     // pitch / roll / squash
    this.root.add(this.pivot);

    this.pivot.add(sphere('penguinNavy', 0.5, [0, 0, 0], [0.7, 0.9, 0.65]));            // body
    this.pivot.add(sphere('snowWhite', 0.5, [0, -0.02, -0.1], [0.58, 0.78, 0.5]));      // belly
    this.pivot.add(sphere('penguinNavy', 0.3, [0, 0.55, -0.02]));                       // head
    const beak = cone('carrotOrange', 0.09, 0.22, [0, 0.52, -0.3]);
    beak.rotation.x = -Math.PI / 2;
    this.pivot.add(beak);
    for (const s of [-1, 1]) {
      this.pivot.add(sphere('snowWhite', 0.075, [s * 0.12, 0.62, -0.24]));              // eye
      this.pivot.add(sphere('penguinNavy', 0.04, [s * 0.12, 0.62, -0.31]));             // pupil
      this.pivot.add(box('carrotOrange', 0.2, 0.06, 0.3, [s * 0.15, -0.42, 0.0]));      // foot
    }
    this.scarf = torus('santaRed', 0.27, 0.07, [0, 0.33, -0.02]);
    this.scarf.rotation.x = Math.PI / 2;
    this.pivot.add(this.scarf);
    this.pivot.add(box('santaRed', 0.14, 0.4, 0.07, [0.2, 0.2, 0.28]));                 // scarf tail

    this.flippers = [-1, 1].map((s) => {
      const g = new Group();
      g.position.set(s * 0.36, 0.15, 0);
      g.add(box('penguinNavy', 0.1, 0.45, 0.22, [s * 0.03, -0.2, 0]));
      this.pivot.add(g);
      return g;
    });

    this.shadow = blobShadow();
    this.root.add(this.shadow); // y reset each frame so it stays on the ground

    this.reset();
    this.P = P;
  }

  reset() {
    this.x = 0;
    this.z = 0;
    this.vx = 0;
    this.height = 0;          // height above the ground
    this.vy = 0;
    this.grounded = true;
    this.coyote = 0;
    this.buffer = 0;
    this.squash = 0;
    this.lean = 0;
    this.pitch = CONFIG.penguin.slidePitch;
    this.time = 0;
    this.speed = CONFIG.speed.start;
    this.targetSpeed = CONFIG.speed.start;
    this.onIce = false;
    this.iceTimer = 0;
    this.hitSlow = 0;        // 0..1 speed penalty recovering over time
    this.invuln = 0;
    this.pivot.visible = true;
    this.shadow.visible = true;
    this.vxScale = 1;
  }

  // Called by the game when a hit lands. Returns false if currently invincible.
  hit() {
    if (this.invuln > 0) return false;
    this.invuln = CONFIG.hit.invuln;
    this.hitSlow = CONFIG.hit.speedDrop;
    return true;
  }

  launch(v) { this.vy = Math.max(this.vy, v); this.grounded = false; this.coyote = 0; }

  update(dt, input) {
    const P = CONFIG.penguin, S = CONFIG.steer, J = CONFIG.jump;
    this.time += dt;
    this.justJumped = false;
    this.justLanded = false;

    // Speed: smooth toward target (x ice boost), minus the recovering hit penalty.
    this.iceTimer = Math.max(0, this.iceTimer - dt);
    const icy = this.iceTimer > 0;
    this.hitSlow = Math.max(0, this.hitSlow - (CONFIG.hit.speedDrop / CONFIG.hit.recover) * dt);
    const goal = this.targetSpeed * (icy ? CONFIG.ice.boost : 1) * (1 - this.hitSlow);
    this.speed = damp(this.speed, goal, this.hitSlow > 0 ? 12 : (icy ? CONFIG.speed.iceSmoothing : CONFIG.speed.smoothing), dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.slippery = this.onIce;

    // Forward motion (always forward, -Z).
    this.z -= this.speed * dt;

    // Steering with acceleration.
    const steer = input.steer;
    if (steer !== 0) {
      this.vx += steer * S.accel * (this.slippery ? CONFIG.ice.accelMul : 1) * dt;
    } else {
      this.vx = damp(this.vx, 0, S.drag * (this.slippery ? CONFIG.ice.dragMul : 1), dt);
    }
    this.vx = clamp(this.vx, -S.maxLateralSpeed, S.maxLateralSpeed);
    this.x += this.vx * dt;

    // Snowbanks: slide along the edge, no damage.
    const limit = CONFIG.slope.width / 2 - P.halfWidth;
    if (this.x > limit) { this.x = limit; this.vx = Math.min(this.vx, 0); }
    if (this.x < -limit) { this.x = -limit; this.vx = Math.max(this.vx, 0); }

    // Jump with coyote time and input buffer.
    if (input.consumeJump()) this.buffer = J.bufferTime;
    this.buffer = Math.max(0, this.buffer - dt);
    this.coyote = this.grounded ? J.coyoteTime : Math.max(0, this.coyote - dt);

    if (this.buffer > 0 && (this.grounded || this.coyote > 0)) {
      this.vy = J.liftOff;
      this.grounded = false;
      this.coyote = 0;
      this.buffer = 0;
      this.justJumped = true;
    }
    if (!this.grounded) {
      this.vy -= J.gravity * dt;
      this.height += this.vy * dt;
      if (this.height <= 0) {
        this.height = 0;
        this.vy = 0;
        this.grounded = true;
        this.squash = P.squashTime; // landing squash
        this.justLanded = true;
      }
    }

    this.animate(dt, steer);
  }

  animate(dt, steer) {
    const P = CONFIG.penguin;
    // Lean (roll) into turns.
    this.lean = damp(this.lean, -this.vx / CONFIG.steer.maxLateralSpeed * P.leanAmount, 10, dt);

    // Lying on belly while sliding, stands up slightly in the air.
    this.pitch = damp(this.pitch, this.grounded ? P.slidePitch : P.jumpPitch, 12, dt);

    // Waddle + flipper swing while grounded.
    const wob = this.grounded ? Math.sin(this.time * P.waddleSpeed) : 0;
    this.flippers[0].rotation.z = 0.6 + wob * 0.35;
    this.flippers[1].rotation.z = -0.6 + wob * 0.35;

    // Squash and stretch.
    this.squash = Math.max(0, this.squash - dt);
    const sq = Math.sin((this.squash / P.squashTime) * Math.PI) * P.squashAmount;
    let sy = 1 - sq, sxz = 1 + sq * 0.6;
    if (!this.grounded) { sy = 1 + Math.min(0.12, Math.abs(this.vy) * 0.015); sxz = 1 / Math.sqrt(sy); }
    this.pivot.scale.set(sxz, sy, sxz);

    this.pivot.rotation.set(this.pitch, 0, this.lean + wob * P.waddleAmount, 'YXZ');
    this.pivot.position.y = P.restHeight;

    // Blink while invincible.
    const blink = this.invuln > 0 && Math.floor(this.time * CONFIG.hit.blinkRate) % 2 === 0;
    this.pivot.visible = !blink;
    this.root.position.set(this.x, this.height, this.z);
    // Blob shadow stays on the ground and shrinks as the penguin rises.
    this.shadow.position.y = 0.02 - this.height;
    const k = 1 / (1 + this.height * 0.35);
    this.shadow.scale.setScalar(k);
  }
}
