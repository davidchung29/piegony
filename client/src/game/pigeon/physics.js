// Pure movement model, independent of rendering and browser input. Y is up.
export const STEP = 1 / 120;
export const GRAVITY = 9.81;
export const TERMINAL_SPEED = 25;
export class PigeonPhysics {
  constructor(position) { this.pos = { ...position }; this.vel = { x: 0, y: 0, z: 0 }; this.state = 'falling'; this.hold = 0; this.wasSpace = false; this.grounded = false; }
  step(dt, input, world) {
    const p = this.pos, v = this.vel;
    if (!world.loaded(p.x, p.z)) return;
    const space = !!input.space;
    this.hold = space ? this.hold + dt : 0;
    if (space && !this.wasSpace && this.grounded) { v.y = 4.2; this.grounded = false; this.state = 'jumping'; }
    this.wasSpace = space;
    const flapping = space && this.hold >= 0.18;
    if (flapping) { this.grounded = false; this.state = 'flying'; }
    else if (!this.grounded && v.y <= 0) this.state = 'falling';
    const speed = this.grounded ? 2.4 : 13;
    let dx = input.right || 0, dz = input.forward || 0;
    const length = Math.hypot(dx, dz); if (length > 1) { dx /= length; dz /= length; }
    const s = Math.sin(input.yaw || 0), c = Math.cos(input.yaw || 0);
    const tx = (dx * c - dz * s) * speed, tz = (-dx * s - dz * c) * speed;
    const ease = 1 - Math.exp(-(this.grounded ? 12 : length ? 2.8 : 0.38) * dt);
    v.x += (tx - v.x) * ease; v.z += (tz - v.z) * ease;
    // Gravity acts throughout flight; holding Space supplies upward wing force.
    v.y = this.grounded ? 0 : Math.max(-TERMINAL_SPEED, Math.min(5.5, v.y + ((flapping ? GRAVITY + 17 : 0) - GRAVITY) * dt));
    const old = { ...p }, next = { x: p.x + v.x * dt, y: p.y + v.y * dt, z: p.z + v.z * dt };
    if (!world.loaded(next.x, next.z)) { v.x = v.z = 0; next.x = old.x; next.z = old.z; }
    const hit = world.sweep?.(old, next);
    if (hit) {
      const dot = v.x * hit.normal.x + v.y * hit.normal.y + v.z * hit.normal.z;
      if (dot < 0) { v.x -= dot * hit.normal.x; v.y -= dot * hit.normal.y; v.z -= dot * hit.normal.z; }
      // A vertical wall blocks horizontal travel, not the remaining fall.
      // Roof landing is resolved by the swept feet probe below.
      next.x = hit.position.x;
      if (Math.abs(hit.normal.y) > 0.5) next.y = hit.position.y;
      next.z = hit.position.z;
    }
    const support = world.support(next.x, next.z, Math.max(old.y, next.y) + 0.12, Math.max(0.4, old.y - next.y + 0.15));
    this.grounded = false;
    if (support !== null && v.y <= 0 && old.y >= support - 0.08 && next.y <= support + 0.02) {
      next.y = support; v.y = 0; this.grounded = true; this.state = 'grounded';
    }
    Object.assign(p, next);
  }
}
