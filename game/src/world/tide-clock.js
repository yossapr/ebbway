// The tide is the one rule the whole world answers to: it floods and ebbs on a clock, the moon
// climbs as the sea falls, and every bell the player wakes lets the sea fall further.
import { clamp, damp, smoothstep } from '../core/noise-and-math.js';

export const FLOOD_LEVEL = 0;
/** The lowest sea after 0, 1, 2 ... 5 bells. The last value uncovers the Moon Gate. */
export const EBB_LEVELS = [-3.2, -6.2, -7.8, -9.6, -12, -17.5];
const HOLD_FLOOD = 48;
const HOLD_EBB = 95;
const HORN_COOLDOWN = 14;

export class TideClock {
  constructor() {
    this.bells = 0;
    this.sea = EBB_LEVELS[0];
    this.flooding = false;
    this.hold = HOLD_EBB;
    this.horn = 0;
    this.wetline = 0;
    this.frozen = false;
    this.override = null;
  }

  get lowest() {
    return EBB_LEVELS[clamp(this.bells, 0, 5)];
  }

  get target() {
    if (this.override !== null) return this.override;
    return this.flooding ? FLOOD_LEVEL : this.lowest;
  }

  /** 0 at full flood, 1 when the sea is as low as the woken bells allow. */
  get ebb() {
    return clamp((FLOOD_LEVEL - this.sea) / (FLOOD_LEVEL - this.lowest), 0, 1);
  }

  get turning() {
    return Math.abs(this.sea - this.target) > 0.06;
  }

  get secondsToTurn() {
    return this.turning ? 0 : Math.max(0, this.hold);
  }

  /** The moon horn: turns the tide now. Returns false while the horn is still ringing. */
  blowMoonHorn() {
    if (this.horn > 0 || this.override !== null) return false;
    this.flooding = !this.flooding;
    this.hold = this.flooding ? HOLD_FLOOD : HOLD_EBB;
    this.horn = HORN_COOLDOWN;
    return true;
  }

  wakeBell(count) {
    this.bells = count;
    this.flooding = false;
    this.hold = HOLD_EBB + 30;
  }

  advance(dt) {
    this.horn = Math.max(0, this.horn - dt);
    if (!this.frozen) {
      const gap = this.target - this.sea;
      const pace = 0.35 + smoothstep(0, 3, Math.abs(gap)) * (this.override !== null ? 1.6 : 0.75);
      this.sea += clamp(gap, -pace * dt, pace * dt);
      if (!this.turning && this.override === null) {
        this.hold -= dt;
        if (this.hold <= 0) {
          this.flooding = !this.flooding;
          this.hold = this.flooding ? HOLD_FLOOD : HOLD_EBB;
        }
      }
    }
    // Sand dries slowly after the water leaves it.
    this.wetline = this.sea > this.wetline ? this.sea : damp(this.wetline, this.sea + 0.5, 0.012, dt);
  }
}
