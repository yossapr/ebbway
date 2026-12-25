// The Gilded Heron: a treasure ship set down on a reef by the last great flood, bow in the air.
// Her decks are streets now. Two capstans, fore and aft, haul the bell up out of her hold.
import * as THREE from 'three';
import { INK, LandmarkBuilder, TideBell } from './building-kit.js';
import { Sculptor } from '../core/shape-sculptor.js';
import { PLACES } from '../world/atlas-of-places.js';
import { damp, lerp, noise2, smoothstep, TAU } from '../core/noise-and-math.js';

const LENGTH = 92;
const BEAM = 21;
const PITCH = 0.115;
const TURN = 0.62;
const DECK = 11.2;

export class GildedHeron {
  constructor(world) {
    this.world = world;
    const place = PLACES.heron;
    const b = new LandmarkBuilder(world, place, 88);
    this.floor = world.field.heightAt(place.x, place.z);
    this.b = b;
    b.within([0, this.floor, 0], TURN, () => {
      this.sculptShip(b);
      this.layDecks(b);
    });
    b.finish(world.materials.painted, { stain: 0.85 });
    this.flySails(place);
    const bellAt = this.shipPoint(0, 5);
    this.restY = bellAt.y - 3.2;
    this.bell = new TideBell(world, new THREE.Vector3(bellAt.x, this.restY, bellAt.z), 2.0, TURN);
    this.capstans = [24, -23].map((z) => this.setCapstan(z));
    this.hoisted = 0;
    world.animated.push(this);
  }

  deckHeight(z) {
    return DECK - z * PITCH;
  }

  /** Ship coordinates (x across, z along, bow at -z) to the world, on the deck. */
  shipPoint(x, z, lift = 0) {
    const c = Math.cos(TURN);
    const s = Math.sin(TURN);
    return new THREE.Vector3(PLACES.heron.x + x * c + z * s, this.floor + this.deckHeight(z) + lift, PLACES.heron.z - x * s + z * c);
  }

  sculptShip(b) {
    const rows = 40;
    const cols = 16;
    const section = (t) => ({
      half: (BEAM / 2) * Math.min(1, smoothstep(-0.03, 0.34, t) * 1.05) * lerp(1, 0.72, smoothstep(0.72, 1, t)),
      top: 2.0 + 6.4 * smoothstep(0.28, 0.0, t) + 7.5 * smoothstep(0.74, 0.8, t),
      keel: 12.6 - 6 * smoothstep(0.24, 0, t) - 2.6 * smoothstep(0.86, 1, t),
    });
    const point = (t, k) => {
      const { half, top, keel } = section(t);
      const a = (k / cols - 0.5) * 2;
      const u = Math.abs(a);
      const z = (t - 0.5) * LENGTH;
      const y = lerp(-keel, top, u ** 2.3);
      const x = Math.sign(a) * half * Math.min(1, (u * 1.28) ** 0.62) * lerp(1, 0.88, smoothstep(0.62, 1, u));
      return [x, this.deckHeight(z) + y, z];
    };
    for (let strake = 0; strake < cols; strake++) {
      // A torn hole amidships on the port side is the way into the hold.
      const pos = [];
      const index = [];
      for (let i = 0; i <= rows; i++) {
        pos.push(...point(i / rows, strake), ...point(i / rows, strake + 1));
        const torn = strake >= 2 && strake <= 4 && i > 17 && i < 25;
        if (i < rows && !torn) {
          const p = i * 2;
          index.push(p, p + 1, p + 2, p + 1, p + 3, p + 2, p, p + 2, p + 1, p + 1, p + 2, p + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(index);
      const flatG = g.toNonIndexed();
      flatG.computeVertexNormals();
      const side = Math.min(strake, cols - 1 - strake);
      const color = side === 0 ? 0xb5482f : side === 1 ? 0x2f6f78 : [0x6b4630, 0x7c5338, 0x5d3d2b][side % 3];
      b.add(flatG, { color, top: side < 2 ? new THREE.Color(color).multiplyScalar(1.25).getHex() : color, mottle: 0.2 });
    }
    for (const k of [0, 1, 2, cols - 2, cols - 1, cols]) {
      const line = Array.from({ length: 21 }, (_, i) => new THREE.Vector3(...point(i / 20, k)));
      b.tube(line, k === 0 || k === cols ? 0.42 : 0.26, { color: INK.gold, sides: 6, steps: 50 });
    }
    // The stern castle, with its wall of windows.
    const zs = LENGTH / 2;
    b.within([0, this.deckHeight(zs) + 0.4, zs - 0.6], 0, () => {
      b.box(14.4, 9.6, 0.8, { color: 0x7a3f2c, top: 0xb5482f });
      for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) b.box(1.75, 2.7, 0.5, { at: [(i - 2) * 2.6, 1.1 + r * 4.1, 0.3], color: INK.window, glow: 0.85 });
      for (let r = 0; r < 3; r++) b.box(15.4, 0.55, 1.6, { at: [0, r * 4.3, 0.3], color: INK.gold });
      for (const s of [-1, 0, 1]) {
        b.box(0.7, 2.2, 0.7, { at: [s * 6.4, 9.6, 0], color: INK.gold });
        b.ball(0.72, { at: [s * 6.4, 12.4, 0], color: 0xffd98a, glow: 1.2 });
      }
    });
    this.sculptHeron(b);
    // Masts lean with the ship.
    for (const [z, h, lean] of [[-24, 34, -0.05], [3, 42, 0.02], [27, 30, 0.06]]) {
      const y = this.deckHeight(z);
      const top = [lean * h, y + h, z - h * PITCH];
      b.bar([0, y - 5, z], top, 0.95, { color: 0x6b4a33, tip: 0.42, sides: 10 });
      const p = b.spot(0, y, z);
      b.solids.post(p.x, p.z, 1.0, p.y - 2, p.y + 14);
      for (const k of [0.46, 0.82]) {
        const w = (1 - k) * 15 + 5.5;
        const c = [lean * h * k, y + h * k, z - h * k * PITCH];
        b.bar([c[0] - w, c[1] - 0.5, c[2]], [c[0] + w, c[1] + 0.5, c[2]], 0.32, { color: 0x7b5638, sides: 8 });
      }
      b.cyl(1.7, 1.3, 1.2, { at: [lean * h * 0.62, y + h * 0.62, z - h * 0.62 * PITCH], color: INK.timberDark, sides: 10 });
      for (const s of [-1, 1]) for (let r = 0; r < 4; r++) b.bar([lean * h * 0.62, y + h * 0.62, z - h * 0.62 * PITCH], [s * (BEAM / 2 - 0.6), y + 1.8, z + 1 + r * 1.3], 0.06, { color: INK.ink, sides: 4 });
    }
    for (let i = 0; i < 9; i++) {
      const [sx, z] = [i % 2 ? -1 : 1, -26 + i * 6];
      b.lightString([0, this.deckHeight(z) + 13, z], [sx * 9.6, this.deckHeight(z) + 2.6, z + 5], 1.5, 6);
    }
    // The reef that caught her: rock heaped along the keel.
    for (let i = 0; i < 26; i++) {
      const z = -40 + i * 3.1;
      const s = i % 2 ? 1 : -1;
      b.rock(b.random.range(2.6, 4.6), { at: [s * b.random.range(0.5, 6.5), b.random.range(-1, 0.4), z], color: 0x574d49, top: 0x9c8872, flat: true, detail: 1 });
    }
    for (let i = 0; i < 16; i++) {
      const a = b.random() * TAU;
      const d = b.random.range(16, 40);
      b.rock(b.random.range(1.4, 4.4), { at: [Math.sin(a) * d * 0.7, 0, Math.cos(a) * d * 1.3], color: 0x5f5650, top: 0xa8937c, flat: true, detail: 1 });
    }
  }

  /** The figurehead: a gilded heron, wings half open, neck drawn back. */
  sculptHeron(b) {
    const z = -LENGTH / 2;
    b.within([0, this.deckHeight(z) + 5.6, z - 1.5], 0, () => {
      const gold = { color: 0xc98a2c, top: 0xffd46b, mottle: 0.05 };
      b.add(new THREE.SphereGeometry(2.6, 18, 14), { scale: [0.82, 0.95, 1.7], rot: [-0.5, 0, 0], ...gold });
      b.tube([[0, 1.2, -3.2], [0, 4.4, -5.6], [0, 7.6, -4.2], [0, 10.6, -5.8], [0, 11.4, -8]], (t) => 1.15 - t * 0.62, { sides: 10, steps: 24, ...gold });
      b.add(new THREE.SphereGeometry(1.05, 14, 10), { at: [0, 11.5, -8.4], scale: [0.8, 0.85, 1.35], ...gold });
      b.bar([0, 11.4, -9.3], [0, 10.6, -14.6], 0.4, { tip: 0.05, color: 0xf0b84a });
      b.bar([0, 12, -8], [0, 13.4, -4.4], 0.24, { tip: 0.04, color: 0x2f6f78 });
      for (const s of [-1, 1]) {
        b.ball(0.24, { at: [s * 0.72, 11.8, -8.8], color: 0xff6a4a, glow: 1.8 });
        for (let f = 0; f < 9; f++) {
          const t = f / 8;
          b.tube([[s * 1.6, 1.4, -1.6 + t], [s * (4.4 + t * 1.6), 5.2 - t * 2.4, 0.6 + t * 2], [s * (6.4 + (1 - t) * 3.6), 9.8 - t * 8.6, 3 + t * 3.4]], (u) => 0.52 * (1 - u * 0.72), { sides: 6, steps: 10, color: f % 2 ? 0xe0a13a : 0xc98a2c, top: 0xffdf8a });
        }
      }
    });
  }

  /** Walkable decks, the gangway up from the sand, and the shops along the rail. */
  layDecks(b) {
    const plankDeck = (z0, z1, half, lift) => {
      const n = Math.round((z1 - z0) / 1.1);
      for (let i = 0; i < n; i++) {
        const z = z0 + ((i + 0.5) / n) * (z1 - z0);
        if (lift === 0 && Math.abs(z - 5) < 4.2) {
          for (const s of [-1, 1]) b.box(half - 4.2, 0.4, 1.06, { at: [s * (4.2 + half) / 2, this.deckHeight(z) - 0.4, z], color: INK.plank, mottle: 0.18 });
        } else b.box(half * 2, 0.4, 1.06, { at: [0, this.deckHeight(z) + lift - 0.4, z], color: INK.plank, mottle: 0.18 });
      }
    };
    const ramp = (x, z0, z1, width, lift = 0) => {
      const [p, q] = [b.spot(x, this.deckHeight(z0) + lift, z0), b.spot(x, this.deckHeight(z1) + lift, z1)];
      b.solids.ramp([p.x, p.y, p.z], [q.x, q.y, q.z], width);
    };
    plankDeck(-34, 24.5, 9.1, 0);
    ramp(0, -34, 0.8, 18.2);
    ramp(0, 9.2, 24.6, 18.2);
    for (const s of [-1, 1]) ramp(s * 6.65, 0.4, 9.6, 4.9);
    plankDeck(25, 45, 7.4, 4.6);
    ramp(0, 24.8, 45, 14.8, 4.6);
    b.box(15.4, 4.4, 0.5, { at: [0, this.deckHeight(25) - 0.2, 25], color: 0x7a3f2c });
    for (const s of [-1, 1]) {
      b.walkway([s * 6, this.deckHeight(17.5), 17.5], [s * 6, this.deckHeight(25.4) + 4.6, 25.4], 2.3, { rails: false });
      // Rails: long low solids so nobody walks off by accident, open at the gangway.
      for (let i = 0; i < 11; i++) {
        const z = -31 + i * 5.2;
        if (s < 0 && i === 4) continue;
        b.box(0.5, 1.15, 4.9, { at: [s * 9.2, this.deckHeight(z) - 0.1, z], rot: [PITCH, 0, 0], color: INK.timber, top: INK.gold });
        b.solidBox(0.5, 1.6, 5.2, [s * 9.2, this.deckHeight(z) - 0.2, z]);
      }
    }
    // Hatch coaming, bell gallows.
    for (const s of [-1, 1]) {
      b.box(0.5, 0.9, 8.6, { at: [s * 4.3, this.deckHeight(5) - 0.2, 5], rot: [PITCH, 0, 0], color: INK.timberDark });
      b.solidBox(0.5, 1.2, 8.6, [s * 4.3, this.deckHeight(5) - 0.3, 5]);
      b.solidBox(8.6, 1.2, 0.5, [0, this.deckHeight(5 + s * 4.3) - 0.3, 5 + s * 4.3]);
      b.box(8.6, 0.9, 0.5, { at: [0, this.deckHeight(5 + s * 4.3) - 0.2, 5 + s * 4.3], color: INK.timberDark });
      b.bar([s * 4.3, this.deckHeight(5), 5], [0, this.deckHeight(5) + 10, 5], 0.3, { color: INK.timber });
    }
    // The gangway climbs from the reef to the gap in the port rail.
    const zg = -10.2;
    b.walkway([-34, 0.6, zg + 22], [-21, 7.6, zg + 6], 3.0);
    b.cyl(2.4, 2.4, 0.3, { at: [-21, 7.3, zg + 6], color: INK.plank, sides: 10 });
    b.walkway([-21, 7.6, zg + 6], [-8.6, this.deckHeight(zg), zg], 3.0);
    for (const h of [[-21, 7.2, zg + 6], [-28, 3.6, zg + 14]]) b.cyl(0.3, 0.4, h[1] + 1, { at: [h[0], -1, h[2]], color: INK.timberDark });
    b.lampPost(-35, 0.4, zg + 24, 3.4);
    const shops = [[7, -18, INK.coral], [7, -26, INK.teal], [-7, -24, INK.gold], [7, 13, INK.plum]];
    for (const [x, z, color] of shops) {
      b.within([x, this.deckHeight(z), z], x > 0 ? -Math.PI / 2 : Math.PI / 2, () => {
        b.box(4.2, 1.0, 1.2, { color: INK.timberPale, solid: true });
        for (let i = 0; i < 8; i++) b.box(0.56, 0.1, 2.9, { at: [-1.96 + i * 0.56, 2.7, 0.1], rot: [0.25, 0, 0], color: i % 2 ? INK.plaster : color, mottle: 0.02 });
        for (const s of [-1, 1]) b.bar([s * 2, 0, 0.9], [s * 2, 2.6, 0.9], 0.08, { color: INK.timberDark });
        for (let i = 0; i < 9; i++) b.ball(0.2, { at: [b.random.range(-1.8, 1.8), 1.15, b.random.range(-0.4, 0.4)], color: b.random.pick([0xf7c65c, 0xe8614f, 0x7fc4b4]), glow: 0.4, sides: 8, rings: 6 });
      });
    }
    for (const z of [-30, -4, 18, 38]) b.lampPost(z === 38 ? 5.6 : 8.2, this.deckHeight(z) + (z === 38 ? 4.6 : 0), z, 3.2, Math.PI);
  }

  setCapstan(z) {
    const lift = z > 25 ? 4.6 : 0;
    const position = this.shipPoint(0, z, lift);
    const s = new Sculptor(14);
    s.cyl(0.7, 0.95, 1.2, { color: INK.timber, top: INK.timberPale, sides: 12 });
    s.cyl(0.95, 0.75, 0.35, { at: [0, 1.2, 0], color: INK.gold, sides: 12 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      s.bar([Math.cos(a) * 0.6, 1.35, Math.sin(a) * 0.6], [Math.cos(a) * 2.3, 1.35, Math.sin(a) * 2.3], 0.08, { color: INK.timberPale });
    }
    const mesh = s.mesh(this.world.materials.painted);
    mesh.position.copy(position);
    this.world.scene.add(mesh);
    this.world.solids.post(position.x, position.z, 0.9, position.y - 1, position.y + 1.5);
    return { mesh, position, turned: 0, done: false };
  }

  /** Torn golden sails, still pulling. */
  flySails(place) {
    const s = new Sculptor(15);
    s.frame.makeTranslation(place.x, this.floor, place.z).multiply(new THREE.Matrix4().makeRotationY(TURN));
    const sail = (z, h, k0, k1, w0, w1, hole) => {
      const nx = 44;
      const ny = 26;
      const pos = [];
      const index = [];
      const y = this.deckHeight(z);
      for (let j = 0; j <= ny; j++) {
        for (let i = 0; i <= nx; i++) {
          const u = i / nx - 0.5;
          const v = j / ny;
          const up = lerp(k0, k1, v) * h;
          const w = lerp(w0, w1, v) * 2;
          const belly = Math.sin(v * Math.PI) * Math.cos(u * Math.PI) * 4.4;
          pos.push(u * w, y + up, z - up * PITCH - 0.7 - belly);
          const gone = Math.hypot((u - hole[0]) * 1.5, v - hole[1]) < hole[2] * (0.8 + noise2(u * 9 + z, v * 9) * 0.9) || v < 0.05 + 0.2 * Math.max(0, noise2(u * 11 + z, 3.7) + 0.25 * noise2(u * 40, z));
          if (i < nx && j < ny && !gone) {
            const p = j * (nx + 1) + i;
            index.push(p, p + 1, p + nx + 1, p + 1, p + nx + 2, p + nx + 1);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(index);
      g.computeVertexNormals();
      s.add(g, { color: 0xd98f2e, top: 0xffd77e, mottle: 0.1 });
    };
    sail(-24, 34, 0.14, 0.45, 12.6, 13, [0.22, 0.4, 0.16]);
    sail(-24, 34, 0.49, 0.81, 12.4, 8, [2, 2, 0]);
    sail(3, 42, 0.36, 0.45, 13, 13.4, [2, 2, 0]);
    sail(3, 42, 0.49, 0.81, 13, 8.4, [-0.2, 0.3, 0.2]);
    sail(27, 30, 0.49, 0.81, 12, 8, [2, 2, 0]);
    this.sails = s.mesh(this.world.materials.cloth);
    this.world.scene.add(this.sails);
  }

  turnCapstan(index, amount) {
    const c = this.capstans[index];
    if (c.done) return true;
    c.turned = Math.min(1, c.turned + amount);
    c.mesh.rotation.y -= amount * 7;
    if (c.turned >= 1) c.done = true;
    return c.done;
  }

  animate(dt) {
    this.hoisted = (this.capstans[0].turned + this.capstans[1].turned) / 2;
    this.bell.group.position.y = damp(this.bell.group.position.y, this.restY + this.hoisted * 8.3, 1.4, dt);
  }
}
