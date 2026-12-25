// Keyboard and mouse, read once a frame. Holding is `held`, a fresh press is `pressed`.
export class KeyboardMouseInput {
  constructor(surface) {
    this.surface = surface;
    this.down = new Set();
    this.fresh = new Set();
    this.look = { x: 0, y: 0 };
    this.zoom = 0;
    this.dragging = false;
    this.lastLook = 0;
    this.enabled = false;
    addEventListener('keydown', (e) => {
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      this.fresh.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
    surface.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      this.dragging = true;
      if (e.button === 0 && !document.pointerLockElement) {
        const locking = surface.requestPointerLock?.();
        locking?.catch?.(() => {});
      }
    });
    addEventListener('mouseup', () => { this.dragging = false; });
    addEventListener('mousemove', (e) => {
      if (!this.enabled || (!this.locked && !this.dragging)) return;
      this.look.x += e.movementX;
      this.look.y += e.movementY;
      this.lastLook = performance.now();
    });
    surface.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY); }, { passive: true });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  get locked() {
    return document.pointerLockElement === this.surface;
  }

  release() {
    if (this.locked) document.exitPointerLock();
  }

  held(...codes) {
    return this.enabled && codes.some((c) => this.down.has(c));
  }

  pressed(...codes) {
    return codes.some((c) => this.fresh.has(c));
  }

  /** Movement wish as { x: right, y: forward }, never longer than 1. */
  get stick() {
    const x = (this.held('KeyD', 'ArrowRight') ? 1 : 0) - (this.held('KeyA', 'ArrowLeft') ? 1 : 0);
    const y = (this.held('KeyW', 'ArrowUp') ? 1 : 0) - (this.held('KeyS', 'ArrowDown') ? 1 : 0);
    const n = Math.hypot(x, y) || 1;
    return { x: x / Math.max(1, n), y: y / Math.max(1, n) };
  }

  endFrame() {
    this.fresh.clear();
    this.look.x = this.look.y = this.zoom = 0;
  }
}
