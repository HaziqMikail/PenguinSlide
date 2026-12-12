const STEER_LEFT = ['KeyA', 'ArrowLeft'];
const STEER_RIGHT = ['KeyD', 'ArrowRight'];
const JUMP = ['Space', 'KeyW', 'ArrowUp'];
const GAME_KEYS = [...STEER_LEFT, ...STEER_RIGHT, ...JUMP];

// Keyboard input (touch is optional in the plan and not included). Key presses are latched
// so a tap shorter than one frame is never lost.
export class Input {
  constructor(target = window) {
    this.down = new Set();
    this.jumpPressed = false;
    this.pressed = new Set();   // one-shot presses for menus / pause / mute / debug
    if (!target) return;
    target.addEventListener('keydown', (e) => {
      if (GAME_KEYS.includes(e.code) || e.code === 'Enter' || e.code === 'F3' || e.code === 'F4') e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      this.pressed.add(e.code);
      if (JUMP.includes(e.code)) this.jumpPressed = true;
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('blur', () => this.down.clear());
  }

  get steer() {
    const l = STEER_LEFT.some((k) => this.down.has(k));
    const r = STEER_RIGHT.some((k) => this.down.has(k));
    return (r ? 1 : 0) - (l ? 1 : 0);
  }
  consumeJump() { const j = this.jumpPressed; this.jumpPressed = false; return j; }
  wasPressed(...codes) {
    let hit = false;
    for (const c of codes) if (this.pressed.has(c)) hit = true;
    return hit;
  }
  endFrame() { this.pressed.clear(); }
  clearLatches() { this.jumpPressed = false; }
}
