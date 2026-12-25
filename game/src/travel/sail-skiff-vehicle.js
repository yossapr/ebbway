// The sand-skiff: a boat on three wheels. It rolls on sand, runs on paving, floats when the tide
// comes in, slides when you turn too hard, and likes the wind behind it.
import * as THREE from 'three';
import { Sculptor } from '../core/shape-sculptor.js';
import { SHARED } from '../core/painted-materials.js';
import { clamp, damp, dampAngle, lerp, smoothstep, TAU } from '../core/noise-and-math.js';
import { swellAt } from '../world/tidal-sea.js';
import { sculptHull } from '../landmarks/tarrow-quay-town.js';

const DRAFT = 0.42;
const WHEEL = 0.62;
const DECK_HEIGHT = 0.95;
const GROUND = { road: { top: 24, grip: 5.4, roll: 0.10 }, sand: { top: 18.5, grip: 3.0, roll: 0.22 }, water: { top: 14, grip: 1.5, roll: 0.3 } };

export class SailSkiff {
  constructor(world) {
    this.world = world;
    this.position = new THREE.Vector3(3, 2, 418);
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.spin = 0;
    this.pitch = 0;
    this.roll = 0;
    this.sheet = 0;
    this.gust = 1;
    this.surface = 'road';
    this.airborne = false;
    this.upgrades = { sail: 0, keel: 0 };
    this.bump = 0;
    this.group = new THREE.Group();
    this.tilt = new THREE.Group();
    this.group.add(this.tilt);
    this.buildHull(world.materials);
    this.buildRig(world.materials);
    this.wheels = [[-1.12, -1.35], [1.12, -1.35], [0, 2.15]].map(([x, z]) => this.buildWheel(world.materials, x, z));
    world.scene.add(this.group);
  }

  buildHull(materials) {
    const s = new Sculptor(20);
    s.within([0, DECK_HEIGHT - 0.42, 0], 0, () => {
      sculptHull({ add: (g, o) => s.add(g, o), tube: (p, r, o) => s.tube(p, r, o), box: (w, h, d, o) => s.box(w, h, d, o) }, 5.4, 1.75, 1.0, 0x1f7f86, 0xffdf9f);
    });
    for (const side of [-1, 1]) {
      // A coral stripe and gilded crescents along each side, and floats on outrigger arms.
      s.tube([[side * 0.12, 1.17, -2.62], [side * 0.72, 0.98, -1.3], [side * 0.91, 0.93, 0.3], [side * 0.82, 1.0, 2.0], [side * 0.72, 1.1, 2.6]], 0.075, { color: 0xe2503f, sides: 6, steps: 20 });
      s.ring(0.2, 0.05, { at: [side * 0.83, 0.92, -0.75], rot: [0, Math.PI / 2 + side * 0.18, 0], arc: 4.2, color: 0xffd27a, sides: 16 });
      s.bar([side * 0.6, 0.98, -1.35], [side * 1.12, 0.66, -1.35], 0.07, { color: 0x8a5a3a });
      s.add(new THREE.CapsuleGeometry(0.17, 1.5, 6, 10), { at: [side * 1.42, 0.52, 0.2], rot: [Math.PI / 2, 0, 0], color: 0xe2503f, top: 0xffb48a });
      s.bar([side * 0.75, 1.05, 0.55], [side * 1.42, 0.62, 0.55], 0.05, { color: 0x8a5a3a });
      s.bar([side * 0.75, 1.02, -0.2], [side * 1.42, 0.62, -0.2], 0.05, { color: 0x8a5a3a });
    }
    s.box(1.15, 0.1, 2.5, { at: [0, 0.62, 0.75], color: 0xc79a6b });
    s.box(1.2, 0.14, 0.5, { at: [0, 0.9, 1.6], color: 0x8a5a3a, top: 0xb57d4e });
    s.box(0.7, 0.42, 0.55, { at: [-0.25, 0.7, 0.15], color: 0x8a5a3a, top: 0xc79a6b });
    s.cyl(0.24, 0.24, 0.22, { at: [0.34, 0.7, 0.2], color: 0xd8bd8a, sides: 12 });
    s.bar([0, 0.95, 2.62], [0, 1.18, 1.75], 0.04, { color: 0x5b3a29 });
    s.box(0.09, 0.95, 0.42, { at: [0, 0.3, 2.72], color: 0x5b3a29 });
    s.bar([0.5, 1.0, 2.5], [0.5, 2.15, 2.62], 0.035, { color: 0x3a3338 });
    s.cyl(0.13, 0.15, 0.3, { at: [0.5, 1.86, 2.4], color: 0xffd98a, glow: 1.85, sides: 8 });
    s.cone(0.2, 0.16, { at: [0.5, 2.16, 2.4], color: 0x3a3338, sides: 8 });
    // A carved gull for a figurehead.
    s.tube([[0, 1.1, -2.55], [0, 1.42, -2.85], [0, 1.62, -2.75]], (t) => 0.12 - t * 0.04, { color: 0xfff3dc, sides: 8, steps: 8 });
    s.ball(0.12, { at: [0, 1.66, -2.8], color: 0xfff3dc });
    s.bar([0, 1.65, -2.9], [0, 1.58, -3.14], 0.045, { tip: 0.01, color: 0xf0a03c });
    s.bar([0, 0.6, -0.55], [0, 7.3, -0.4], 0.085, { tip: 0.05, color: 0x8a5a3a, top: 0xc79a6b, sides: 10 });
    s.ball(0.1, { at: [0, 7.36, -0.4], color: 0xffd27a });
    for (const side of [-1, 1]) s.bar([side * 0.78, 1.0, 0.1], [0, 6.6, -0.42], 0.014, { color: 0x3a3338, sides: 4 });
    s.bar([0, 1.25, -2.6], [0, 6.7, -0.45], 0.014, { color: 0x3a3338, sides: 4 });
    this.tilt.add(s.mesh(materials.cloth));
    this.lamp = new THREE.Vector3(0.5, 2.0, 2.4);
  }

  buildRig(materials) {
    this.rig = new THREE.Group();
    this.rig.position.set(0, 0, -0.45);
    this.tilt.add(this.rig);
    const spars = new Sculptor(21);
    spars.bar([0, 1.75, 0.1], [0, 1.72, 3.5], 0.055, { color: 0xc79a6b, sides: 8 });
    spars.bar([0, 5.0, -0.9], [0, 7.55, 2.35], 0.05, { color: 0xc79a6b, sides: 8 });
    this.rig.add(spars.mesh(materials.cloth));
    this.sailGrid = { nx: 14, ny: 16 };
    const { nx, ny } = this.sailGrid;
    const count = (nx + 1) * (ny + 1);
    this.sailRest = new Float32Array(count * 3);
    const color = new Float32Array(count * 3);
    const index = [];
    const cream = new THREE.Color(0xfff0d0);
    const coral = new THREE.Color(0xe2503f);
    const gold = new THREE.Color(0xf4b942);
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const u = i / nx;
        const v = j / ny;
        const k = j * (nx + 1) + i;
        // Foot along the boom, head along the gaff.
        const foot = [lerp(0.12, 3.4, u), lerp(1.82, 1.8, u)];
        const head = [lerp(-0.82, 2.3, u), lerp(5.05, 7.45, u)];
        this.sailRest.set([0, lerp(foot[1], head[1], v), lerp(foot[0], head[0], v)], k * 3);
        const band = Math.floor(v * 6.999) % 2 ? coral : cream;
        const moon = Math.hypot((u - 0.5) * 1.05, (v - 0.56) * 1.3);
        const bite = Math.hypot((u - 0.6) * 1.05, (v - 0.62) * 1.3);
        (moon < 0.2 && bite > 0.165 ? gold : band).toArray(color, k * 3);
        if (i < nx && j < ny) index.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.sailRest.slice(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    this.sail = new THREE.Mesh(g, materials.cloth);
    this.sail.castShadow = this.sail.receiveShadow = true;
    this.sail.frustumCulled = false;
    this.rig.add(this.sail);
    const pennant = new Sculptor(22);
    const flag = new THREE.BufferGeometry();
    flag.setAttribute('position', new THREE.Float32BufferAttribute([0, 7.2, 0.05, 0, 6.85, 0.05, 0, 7.02, 1.3], 3));
    flag.computeVertexNormals();
    pennant.add(flag, { color: 0x2b8f92, mottle: 0 });
    this.pennant = pennant.mesh(materials.cloth);
    this.pennant.position.z = -0.4;
    this.tilt.add(this.pennant);
  }

  buildWheel(materials, x, z) {
    const s = new Sculptor(23);
    s.ring(WHEEL - 0.06, 0.075, { rot: [0, Math.PI / 2, 0], color: 0x5b3a29, top: 0x7c5338, sides: 26 });
    s.ring(WHEEL - 0.13, 0.035, { rot: [0, Math.PI / 2, 0], color: 0xe2a63a, sides: 26 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      s.bar([0, 0, 0], [0, Math.cos(a) * (WHEEL - 0.1), Math.sin(a) * (WHEEL - 0.1)], 0.032, { color: 0xc79a6b });
    }
    s.cyl(0.11, 0.11, 0.24, { centered: true, rot: [0, 0, Math.PI / 2], color: 0xe2a63a, sides: 10 });
    const mesh = s.mesh(materials.cloth);
    const steer = new THREE.Group();
    steer.position.set(x, WHEEL, z);
    steer.add(mesh);
    this.tilt.add(steer);
    return { mesh, steer, x, z };
  }

  get forward() {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  get speed() {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  get afloat() {
    return this.surface === 'water';
  }

  place(x, z, yaw) {
    this.position.set(x, Math.max(this.world.field.heightAt(x, z), this.world.tide.sea - DRAFT), z);
    this.yaw = yaw;
    this.velocity.set(0, 0, 0);
    this.settle(0, 0);
  }

  /** How well the wind serves this heading: about 0.72 beating upwind to 1.25 running free. */
  windHelp() {
    const w = SHARED.uWind.value;
    const strength = Math.hypot(w.x, w.z) || 1;
    const along = (this.forward.x * w.x + this.forward.z * w.z) / strength;
    const beat = this.upgrades.keel ? 0.92 : 0.74;
    return lerp(beat, 1.24, smoothstep(-0.9, 0.7, along));
  }

  drive(dt, stick, trimming) {
    const { field, solids, tide } = this.world;
    const p = this.position;
    const fwd = this.forward;
    const ground = Math.max(field.heightAt(p.x, p.z), solids.floorAt(p.x, p.z, p.y, 0.7));
    const depth = tide.sea - ground;
    this.surface = depth > DRAFT ? 'water' : field.roadAt(p.x, p.z) > 0.3 ? 'road' : 'sand';
    const feel = GROUND[this.surface];

    // The gust: a held burst that refills while you sail without it.
    const gusting = trimming && this.gust > 0.02 && stick.y > 0;
    this.gust = clamp(this.gust + (gusting ? -0.24 : 0.11) * dt, 0, 1);
    this.gusting = gusting;
    const top = feel.top * this.windHelp() * (1 + this.upgrades.sail * 0.17) * (gusting ? 1.38 : 1);
    let along = this.velocity.x * fwd.x + this.velocity.z * fwd.z;
    const acrossX = this.velocity.x - fwd.x * along;
    const acrossZ = this.velocity.z - fwd.z * along;
    const uphill = field.heightAt(p.x + fwd.x * 2, p.z + fwd.z * 2) - field.heightAt(p.x - fwd.x * 1.5, p.z - fwd.z * 1.5);
    if (!this.airborne) {
      if (stick.y > 0) along += (gusting ? 13 : 8.5) * (1 - clamp(along / top, 0, 1.2)) * stick.y * dt * 1.35;
      else if (stick.y < 0) along += (along > 0.5 ? -15 : -5 * (1 - clamp(-along / 5, 0, 1))) * dt;
      along *= Math.exp(-feel.roll * (stick.y > 0 ? 0.25 : 1.6) * dt);
      if (this.surface !== 'water') along -= clamp(uphill / 3.5, -1.2, 1.2) * 8.5 * dt;
      if (along > top) along = damp(along, top, 1.4, dt);
    }
    const keep = this.airborne ? 1 : Math.exp(-feel.grip * dt);
    this.velocity.x = fwd.x * along + acrossX * keep;
    this.velocity.z = fwd.z * along + acrossZ * keep;
    this.slip = Math.hypot(acrossX, acrossZ);

    const bite = smoothstep(0, 5, Math.abs(along)) * Math.sign(along || 1);
    const wish = -stick.x * bite * lerp(1.75, 1.0, smoothstep(6, 26, Math.abs(along)));
    this.spin = damp(this.spin, wish, this.surface === 'water' ? 3 : 5.5, dt);
    this.yaw += this.spin * dt;
    this.sheet = damp(this.sheet, stick.y > 0 ? 1 : 0.35, 2.5, dt);
    this.steerAngle = damp(this.steerAngle ?? 0, -stick.x * 0.5, 9, dt);

    this.pushFromGate(dt, depth);
    p.x += this.velocity.x * dt;
    p.z += this.velocity.z * dt;
    this.collide(dt);
    this.settle(dt, along);
  }

  coast(dt) {
    this.drive(dt, { x: 0, y: 0 }, false);
    if (this.speed < 0.4) this.velocity.multiplyScalar(Math.exp(-6 * dt));
  }

  /** While water stands in the basin the Gate breathes everything afloat back out. */
  pushFromGate(dt, depth) {
    const p = this.position;
    const r = Math.hypot(p.x, p.z);
    if (r < 205 && depth > 2.5 && !this.world.gateCalm) {
      const push = smoothstep(205, 120, r) * 34 * dt;
      this.velocity.x += (p.x / r) * push;
      this.velocity.z += (p.z / r) * push;
      this.repelled = true;
    } else this.repelled = false;
    if (r > 735) {
      const pull = smoothstep(735, 800, r) * 40 * dt;
      this.velocity.x -= (p.x / r) * pull;
      this.velocity.z -= (p.z / r) * pull;
    }
  }

  collide() {
    const p = this.position;
    const before = p.clone();
    let hit = this.world.solids.pushOut(p, 1.25, p.y, 2.2, 0.6);
    const fwd = this.forward;
    for (const o of [-1.7, 1.7]) {
      const end = new THREE.Vector3(p.x + fwd.x * o, p.y, p.z + fwd.z * o);
      const from = end.clone();
      hit += this.world.solids.pushOut(end, 0.8, p.y, 2.2, 0.6);
      p.x += end.x - from.x;
      p.z += end.z - from.z;
    }
    if (hit > 0.001) {
      const nx = p.x - before.x;
      const nz = p.z - before.z;
      const n = Math.hypot(nx, nz);
      if (n > 0.0005) {
        const into = (this.velocity.x * nx + this.velocity.z * nz) / n;
        if (into < 0) {
          if (into < -5) this.bump = Math.min(1, -into / 16);
          this.velocity.x -= (nx / n) * into * 1.25;
          this.velocity.z -= (nz / n) * into * 1.25;
        }
      }
    }
  }

  /** Rests the three wheels on the ground, or the hull on the swell. */
  settle(dt, along) {
    const { field, solids, tide } = this.world;
    const p = this.position;
    const time = SHARED.uTime.value;
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const rest = this.wheels.map(({ x, z }) => {
      const wx = p.x + x * c + z * s;
      const wz = p.z - x * s + z * c;
      const ground = Math.max(field.heightAt(wx, wz), solids.floorAt(wx, wz, p.y, 0.7));
      const depth = tide.sea - ground;
      return Math.max(ground, tide.sea - DRAFT + swellAt(wx, wz, time, depth) * 1.6);
    });
    const front = (rest[0] + rest[1]) / 2;
    const level = lerp(front, rest[2], 1.35 / 3.5);
    if (dt === 0) {
      p.y = level;
      this.velocity.y = 0;
    } else if (this.airborne || p.y > level + 0.25) {
      this.velocity.y -= 15 * dt;
      p.y += this.velocity.y * dt;
      this.airborne = p.y > level + 0.02;
      if (!this.airborne) {
        if (this.velocity.y < -4) this.bump = Math.min(1, -this.velocity.y / 14);
        this.velocity.y = 0;
        p.y = level;
      }
    } else {
      const climb = (level - p.y) / dt;
      p.y = damp(p.y, level, 22, dt);
      this.velocity.y = clamp(climb, -6, 6);
      // Leave the ground over the crest of a dune.
      const ahead = this.forward.multiplyScalar(3.2);
      if (along > 13 && this.velocity.y > 1.6 && field.heightAt(p.x + ahead.x, p.z + ahead.z) < p.y - 0.12 && !this.afloat) this.airborne = true;
    }
    const pitch = Math.atan2(front - rest[2], 3.5);
    const roll = Math.atan2(rest[1] - rest[0], 2.24);
    const heel = clamp(this.spin * this.speed * 0.012, -0.2, 0.2);
    const rate = dt === 0 ? 1e6 : this.airborne ? 1.5 : 9;
    this.pitch = damp(this.pitch, pitch, rate, Math.max(dt, 0.001));
    this.roll = damp(this.roll, roll - heel, rate, Math.max(dt, 0.001));
    this.bump = damp(this.bump, 0, 5, dt);
    this.group.position.copy(p);
    this.group.rotation.set(0, this.yaw, 0);
    this.tilt.rotation.set(this.pitch, 0, this.roll);
    this.tilt.position.y = -Math.sin(this.bump * 3) * 0.12;
    for (const w of this.wheels) {
      w.mesh.rotation.x -= (along * dt) / WHEEL;
      w.steer.rotation.y = w.z < 0 ? this.steerAngle ?? 0 : 0;
      w.steer.position.y = damp(w.steer.position.y, this.afloat ? WHEEL + 0.42 : WHEEL, 4, Math.max(dt, 0.001));
    }
  }

  /** Swings the boom to leeward and fills the sail. */
  trimSail(dt) {
    const wind = SHARED.uWind.value;
    const time = SHARED.uTime.value;
    const windYaw = Math.atan2(wind.x, wind.z);
    const relative = Math.atan2(Math.sin(windYaw - this.yaw), Math.cos(windYaw - this.yaw));
    const side = Math.abs(relative) < 0.12 ? Math.sign(this.rig.rotation.y || 1) : Math.sign(relative);
    const boom = side * lerp(0.42, 1.12, smoothstep(0.7, 2.7, Math.abs(relative)));
    this.rig.rotation.y = dampAngle(this.rig.rotation.y, boom + Math.sin(time * 1.3) * 0.02, 1.8, dt);
    this.pennant.rotation.y = dampAngle(this.pennant.rotation.y, relative + Math.sin(time * 7) * 0.18, 6, dt);
    const { nx, ny } = this.sailGrid;
    const p = this.sail.geometry.attributes.position;
    const full = (0.3 + this.sheet * 0.55 + (this.gusting ? 0.3 : 0)) * -side;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const u = i / nx;
        const v = j / ny;
        const belly = Math.sin(Math.PI * u ** 0.8) * Math.sin(Math.PI * (0.12 + v * 0.8));
        const flutter = Math.sin(time * 8 + u * 6 - v * 4) * 0.035 * u;
        p.setX(j * (nx + 1) + i, -belly * full + flutter);
      }
    }
    p.needsUpdate = true;
    this.sail.geometry.computeVertexNormals();
  }

  /** Where the Tidekeeper sits, in the world. */
  seat(out) {
    this.group.updateMatrixWorld(true);
    return out.set(0.02, DECK_HEIGHT - 0.42, 1.58).applyMatrix4(this.tilt.matrixWorld);
  }
}
