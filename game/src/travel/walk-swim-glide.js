// On foot: weight in the start and stop, a jump that can catch a stair, swimming when the tide
// gets the better of you, and the kite-cloth for everything high.
import * as THREE from 'three';
import { clamp, damp, dampAngle, smoothstep, wrapAngle } from '../core/noise-and-math.js';
import { SHARED } from '../core/painted-materials.js';
import { swellAt } from '../world/tidal-sea.js';

const GRAVITY = 18;
const RADIUS = 0.34;
const HEIGHT = 1.7;
const WADE = 1.12;

export class WalkSwimGlide {
  constructor(world) {
    this.world = world;
    this.position = new THREE.Vector3(-3, 2, 428);
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.mode = 'ground';
    this.coyote = 0;
    this.lean = 0;
    this.breath = 1;
    this.longCloth = false;
    this.fallFrom = null;
    this.landed = 0;
    this.stepTravel = 0;
    this.footfall = false;
  }

  get speed() {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  place(x, z, yaw = this.yaw, y = null) {
    const floor = this.world.solids.floorAt(x, z, y ?? 200, 0);
    this.position.set(x, y ?? this.world.field.heightAt(x, z), z);
    if (y !== null) this.position.y = Math.min(y, floor);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.mode = 'ground';
    this.fallFrom = null;
  }

  move(dt, stick, cameraYaw, wants) {
    const { solids, tide, field } = this.world;
    const p = this.position;
    const v = this.velocity;
    this.footfall = false;
    this.landed = damp(this.landed, 0, 6, dt);

    const wish = Math.min(1, Math.hypot(stick.x, stick.y));
    const heading = Math.atan2(-stick.x, stick.y) + cameraYaw;
    const floor = solids.floorAt(p.x, p.z, p.y, this.mode === 'ground' ? 0.62 : 0.35);
    const depth = tide.sea - floor;
    const swimming = depth > WADE && p.y < tide.sea - WADE + 0.25;

    let top = wants.run && this.breath > 0.03 ? 7.6 : 4.3;
    let grip = 11;
    if (this.mode === 'glide') [top, grip] = [this.longCloth ? 14 : 11, 1.7];
    else if (this.mode === 'air') grip = 2.6;
    else if (swimming) [top, grip] = [wants.run ? 4.4 : 3.1, 2.6];
    else if (depth > 0.2) top *= 1 - smoothstep(0.2, WADE, depth) * 0.5;
    this.breath = clamp(this.breath + (wants.run && wish && this.mode !== 'glide' ? -0.055 : 0.16) * dt, 0, 1);

    if (wish > 0) {
      const turn = wrapAngle(heading - this.yaw);
      this.yaw = dampAngle(this.yaw, heading, this.mode === 'glide' ? 2.4 : 11, dt);
      this.lean = damp(this.lean, clamp(turn, -1, 1) * Math.min(1, this.speed / 6) * 0.32, 7, dt);
    } else this.lean = damp(this.lean, 0, 7, dt);
    const drive = this.mode === 'glide' ? Math.max(0.55, wish) : wish;
    const direction = this.mode === 'glide' ? this.yaw : heading;
    const gx = -Math.sin(direction) * top * drive;
    const gz = -Math.cos(direction) * top * drive;
    const k = 1 - Math.exp(-(wish > 0 || this.mode === 'glide' ? grip : grip * 0.85) * dt);
    v.x += (gx - v.x) * k;
    v.z += (gz - v.z) * k;
    if (this.mode === 'glide') {
      const wind = SHARED.uWind.value;
      v.x += wind.x * 0.9 * dt;
      v.z += wind.z * 0.9 * dt;
    }

    const before = { x: p.x, z: p.z };
    p.x += v.x * dt;
    p.z += v.z * dt;
    if (this.mode === 'ground') solids.holdToRails(p, before, p.y);
    solids.pushOut(p, RADIUS, p.y, HEIGHT, this.mode === 'ground' ? 0.62 : 0.3);
    const r = Math.hypot(p.x, p.z);
    if (r > 770) {
      p.x *= 770 / r;
      p.z *= 770 / r;
    }

    const under = solids.floorAt(p.x, p.z, p.y, this.mode === 'ground' ? 0.62 : 0.35);
    if (swimming) {
      this.mode = 'swim';
      const surface = tide.sea - 1.02 + swellAt(p.x, p.z, SHARED.uTime.value, depth) * 1.4;
      p.y = damp(p.y, Math.max(surface, under), 7, dt);
      v.y = 0;
      this.fallFrom = null;
      if (wants.jump && field.heightAt(p.x - Math.sin(this.yaw) * 1.2, p.z - Math.cos(this.yaw) * 1.2) > tide.sea - 0.9) this.leap(5.2);
      return;
    }
    if (this.mode === 'swim') this.mode = 'ground';

    if (this.mode === 'ground') {
      const drop = p.y - under;
      if (drop > 0.5) {
        this.mode = 'air';
        this.coyote = 0.14;
        this.fallFrom = p.y;
        v.y = 0;
      } else {
        p.y = damp(p.y, under, 24, dt);
        v.y = 0;
        this.stepTravel += this.speed * dt;
        const stride = this.speed > 5 ? 2.25 : 1.5;
        if (this.stepTravel > stride) {
          this.stepTravel = 0;
          this.footfall = true;
        }
        if (wants.jump) this.leap(6.9);
      }
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
      if (wants.jump && this.coyote > 0 && this.mode === 'air' && v.y <= 0) this.leap(6.9);
      const high = p.y - Math.max(under, tide.sea) > 1.6;
      if (this.mode === 'air' && wants.glide && v.y < -0.6 && high) {
        this.mode = 'glide';
        v.y = Math.max(v.y, -3.5);
      } else if (this.mode === 'glide' && !wants.glide) this.mode = 'air';
      if (this.mode === 'glide') {
        // Warm air rises over the salt pans and the choir pipes; ride it.
        const lift = this.world.updraft(p);
        v.y = damp(v.y, (this.longCloth ? -1.35 : -1.9) + lift, 3, dt);
        this.fallFrom = p.y;
      } else {
        v.y -= GRAVITY * dt * (v.y < 0 ? 1.22 : 1);
        v.y = Math.max(v.y, -34);
      }
      p.y += v.y * dt;
      if (v.y <= 0 && p.y <= under + 0.02) {
        const impact = -v.y;
        p.y = under;
        v.y = 0;
        this.mode = 'ground';
        this.landed = clamp(impact / 14, 0, 1);
        this.fallFrom = null;
        if (impact > 15) {
          v.x *= 0.2;
          v.z *= 0.2;
        }
      }
    }
  }

  leap(power) {
    this.velocity.y = power;
    this.mode = 'air';
    this.coyote = 0;
    this.fallFrom = this.position.y;
    this.leapt = true;
  }
}
