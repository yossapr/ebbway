// Tarrow Quay: the home harbour. Houses climb the hill in rings to the Moon Clock, and everything
// at the waterline is built twice, once for high water and once for low.
import * as THREE from 'three';
import { INK, LandmarkBuilder } from './building-kit.js';
import { Sculptor } from '../core/shape-sculptor.js';
import { PLACES } from '../world/atlas-of-places.js';
import { TAU } from '../core/noise-and-math.js';

export class TarrowQuay {
  constructor(world) {
    this.world = world;
    const { x, z } = PLACES.tarrow;
    const b = new LandmarkBuilder(world, PLACES.tarrow, 12);
    const ground = (lx, lz) => world.field.heightAt(x + lx, z + lz);
    this.raiseHouses(b, ground);
    this.raiseMoonClock(b, ground);
    this.buildHarbour(b);
    b.finish(world.materials.painted);
    this.hangClockHands();
    world.animated.push(this);
  }

  raiseHouses(b, ground) {
    const taken = [];
    const tiers = [
      { r: 21, n: 12, floors: 3, size: 5.4 },
      { r: 32, n: 19, floors: 3, size: 5.4 },
      { r: 43.5, n: 27, floors: 2, size: 5.6 },
      { r: 55, n: 34, floors: 2, size: 5.4 },
      { r: 67, n: 40, floors: 2, size: 5.2 },
      { r: 80, n: 34, floors: 1, size: 5.4 },
    ];
    for (const tier of tiers) {
      for (let i = 0; i < tier.n; i++) {
        const a = (i / tier.n) * TAU + tier.r * 0.13 + b.random.range(-0.05, 0.05);
        const r = tier.r + b.random.range(-1.6, 1.6);
        const lx = Math.sin(a) * r;
        const lz = Math.cos(a) * r;
        const y = ground(lx, lz);
        // Keep the high street open from the quay to the clock, and the lower square clear.
        if (y < 2.6 || (Math.abs(lx) < 7.5 && lz < 0) || Math.hypot(lx, lz + 53) < 16) continue;
        if (taken.some(([ox, oz]) => Math.hypot(ox - lx, oz - lz) < 7.5)) continue;
        taken.push([lx, lz]);
        const w = tier.size + b.random.range(-0.5, 0.9);
        b.house(lx, y, lz, a, { w, d: w + b.random.range(0, 1.6), floors: tier.floors + (b.random() < 0.35 ? 1 : 0) });
      }
    }
    for (let k = 0; k < 9; k++) {
      const lz = -100 + k * 11;
      for (const s of [-1, 1]) if (k !== 4 || s > 0) b.lampPost(s * 5.6, ground(s * 5.6, lz), lz, 3.6, s > 0 ? Math.PI : 0);
    }
    for (let k = 0; k < 5; k++) {
      const lz = -78 + k * 13;
      const y = ground(0, lz) + 7;
      b.bunting([-8, y, lz], [8, y + 0.4, lz + 3], 1.3);
      b.lightString([-8, y + 0.2, lz + 6], [8, y - 0.2, lz + 5], 1.2);
    }
  }

  /** The tower everyone steers home by; its face shows the tide instead of the hour. */
  raiseMoonClock(b, ground) {
    const y = ground(0, 0) - 0.4;
    b.within([0, y, 0], 0, () => {
      b.cyl(6.2, 7.2, 3, { color: INK.stoneDark, top: INK.stone, sides: 8, solid: true });
      b.cyl(4.0, 5.2, 21, { at: [0, 3, 0], color: INK.plaster, top: 0xfff6e4, sides: 8 });
      for (let i = 0; i < 8; i++) {
        b.within([0, 0, 0], ((i + 0.5) / 8) * TAU, () => {
          b.box(0.5, 21.4, 0.5, { at: [0, 3, 4.55], rot: [-0.055, 0, 0], color: INK.timber });
          for (const h of [7, 13]) b.box(1.0, 2.4, 0.4, { at: [1.7, h, 4.1], color: INK.window, glow: 0.8 });
        });
      }
      b.cyl(5.6, 4.6, 1.2, { at: [0, 24, 0], color: INK.timberDark, sides: 8 });
      b.box(8.8, 9, 8.8, { at: [0, 25.2, 0], color: INK.plaster, chamfer: 0.4 });
      for (let i = 0; i < 4; i++) {
        b.within([0, 29.7, 0], (i * Math.PI) / 2, () => {
          b.cyl(3.7, 3.7, 0.5, { centered: true, at: [0, 0, 4.4], rot: [Math.PI / 2, 0, 0], color: INK.gold, sides: 32 });
          b.cyl(3.3, 3.3, 0.6, { centered: true, at: [0, 0, 4.45], rot: [Math.PI / 2, 0, 0], color: 0x1f3a56, glow: 0.4, sides: 32 });
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * TAU;
            b.ball(k % 3 ? 0.17 : 0.3, { at: [Math.sin(a) * 2.75, Math.cos(a) * 2.75, 4.78], color: 0xffe3a6, glow: 1.5, sides: 8, rings: 6 });
          }
        });
      }
      b.cyl(6.6, 6.2, 0.7, { at: [0, 34.2, 0], color: INK.timberDark, sides: 8 });
      b.lathe([[6.4, 0], [4.6, 2.6], [2.6, 6.4], [1.0, 10.4], [0.12, 14.5]], { at: [0, 34.8, 0], color: INK.verdigris, top: 0x8fd3bd, sides: 8, flat: true });
      b.ball(0.9, { at: [0, 49.8, 0], color: INK.gold });
      b.ring(1.9, 0.2, { at: [0, 52.4, 0], color: INK.gold, sides: 24 });
      b.ball(0.65, { at: [0.75, 52.4, 0], color: 0xfff0c8, glow: 1.6 });
      const p = b.spot(0, 0, 0);
      b.solids.post(p.x, p.z, 5.4, p.y, p.y + 40);
    });
  }

  hangClockHands() {
    const s = new Sculptor(3);
    s.box(0.34, 2.7, 0.14, { at: [0, -0.4, 0], color: 0xffe3a6, glow: 1.5 });
    s.add(new THREE.SphereGeometry(0.46, 14, 10), { at: [0, 2.35, 0], color: 0xfff4d6, glow: 1.9 });
    const geometry = s.build();
    const y = this.world.field.heightAt(PLACES.tarrow.x, PLACES.tarrow.z) - 0.4 + 29.7;
    this.hands = [0, 1, 2, 3].map((i) => {
      const hand = new THREE.Mesh(geometry, this.world.materials.painted);
      const holder = new THREE.Group();
      holder.position.set(PLACES.tarrow.x, y, PLACES.tarrow.z);
      holder.rotation.y = (i * Math.PI) / 2;
      hand.position.z = 4.95;
      holder.add(hand);
      this.world.scene.add(holder);
      return hand;
    });
  }

  buildHarbour(b) {
    // Local z = -111 is the paved quay; the jetties run north from there over the flats.
    const deck = 1.95;
    for (const [jx, length] of [[-26, 44], [30, 38]]) {
      b.walkway([jx, deck, -106], [jx, deck, -106 - length], 4.6, { rails: false });
      for (let k = 0; k <= length / 6; k++) {
        for (const s of [-1, 1]) {
          b.cyl(0.24, 0.3, 9.5, { at: [jx + s * 2.2, -6.4, -107 - k * 6], color: INK.timberDark, top: INK.timber, sides: 7 });
          if (k % 2 === 0) b.ring(0.32, 0.07, { at: [jx + s * 2.2, 2.5, -107 - k * 6], rot: [Math.PI / 2, 0, 0], color: INK.rope, sides: 10, tubeSides: 5 });
        }
      }
      b.lampPost(jx + 2.0, deck, -110 - length * 0.4, 3.2, Math.PI);
      b.lampPost(jx - 2.0, deck, -106 - length + 1.5, 3.2);
      b.crates(jx + 1.2, deck, -104 - length, 3);
      b.lightString([jx - 2, deck + 3.2, -106 - length + 1.5], [jx + 2, deck + 3.2, -110 - length * 0.4], 0.9, 6);
    }
    this.crane(b, -17, 1.9, -122, 0.6);
    this.crane(b, 21, 1.9, -119, -0.8);
    this.netRack(b, 13.5, 1.8, -104);
    this.netRack(b, -14, 1.9, -100);
    b.crates(9.5, 1.8, -99, 4);
    b.crates(-9.5, 1.8, -97, 4);
    this.marketStall(b, 14.5, ground(b, 14.5, -86), -86, -0.5, INK.coral);
    this.marketStall(b, -15, ground(b, -15, -84), -84, 0.5, INK.teal);
    this.marketStall(b, 12.5, ground(b, 12.5, -56), -56, -0.9, INK.gold);
    this.boat(b, 39, -152, 0.4, 0xd9583f, true);
    this.boat(b, -47, -146, -0.7, 0x2d8a8c, true);
    this.boat(b, 14, -146, 1.9, 0xe3a13c, true);
    this.shipwright(b);
    // The gateway of the quay: two posts and a painted moon.
    for (const s of [-1, 1]) {
      b.box(1.1, 8.2, 1.1, { at: [s * 6.4, 1.6, -122], color: INK.timber, top: INK.timberPale, solid: true });
      b.cone(0.95, 1.5, { at: [s * 6.4, 9.8, -122], color: INK.verdigris, sides: 4, rot: [0, Math.PI / 4, 0] });
    }
    b.box(15.2, 0.9, 0.9, { at: [0, 8.4, -122], color: INK.timberDark });
    b.box(7.4, 1.9, 0.35, { at: [0, 6.3, -122], color: INK.tealDark, chamfer: 0.12 });
    b.ring(0.62, 0.11, { at: [0, 7.25, -121.7], color: INK.gold });
    b.ring(0.62, 0.11, { at: [0, 7.25, -122.3], color: INK.gold });
    b.bunting([-6.4, 9.6, -122], [-17, 6.4, -106], 1.2);
    b.bunting([6.4, 9.6, -122], [18, 6.4, -106], 1.2);
  }

  crane(b, x, y, z, turn) {
    b.within([x, y, z], turn, () => {
      b.box(3, 0.6, 3, { color: INK.stoneDark, solid: true });
      b.box(0.8, 8.4, 0.8, { at: [0, 0.6, 0], color: INK.timber, solid: true });
      b.bar([0, 8.4, 0], [0, 10.4, -7.6], 0.26, { color: INK.timberPale });
      b.bar([0, 4.4, 0], [0, 9.2, -3.2], 0.18, { color: INK.timber });
      b.bar([0, 10.3, -7.4], [0, 5.4, -7.4], 0.04, { color: INK.ink });
      b.box(1.5, 1.2, 1.5, { at: [0, 4.2, -7.4], color: INK.plank });
      b.cyl(0.75, 0.75, 1.6, { centered: true, at: [0, 2.2, 0.9], rot: [0, 0, Math.PI / 2], color: INK.rope });
    });
  }

  netRack(b, x, y, z) {
    b.within([x, y, z], b.random() * 0.6, () => {
      for (const s of [-1, 1]) b.bar([s * 2.4, 0, 0], [s * 2.1, 3, 0], 0.09, { color: INK.timberDark });
      b.bar([-2.3, 2.9, 0], [2.3, 2.9, 0], 0.07, { color: INK.timberDark });
      for (let i = 0; i < 14; i++) b.bar([-2 + i * 0.31, 2.85, 0], [-1.9 + i * 0.29, 0.5 + Math.abs(i - 7) * 0.09, 0.3], 0.018, { color: 0x5c8f8c, sides: 3 });
      for (let i = 0; i < 6; i++) b.ball(0.17, { at: [-1.8 + i * 0.72, 0.7, 0.32], color: i % 2 ? INK.coral : INK.gold, sides: 8, rings: 6 });
    });
  }

  marketStall(b, x, y, z, turn, color) {
    b.within([x, y, z], turn, () => {
      b.box(4, 1, 1.5, { color: INK.plank, solid: true });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.bar([sx * 1.95, 0, sz * 1.2], [sx * 1.95, sz > 0 ? 2.5 : 3.1, sz * 1.2], 0.07, { color: INK.timberDark });
      for (let i = 0; i < 8; i++) b.box(0.53, 0.08, 3.1, { at: [-1.86 + i * 0.53, 2.75, 0], rot: [0.23, 0, 0], color: i % 2 ? INK.plaster : color, mottle: 0.02 });
      for (let i = 0; i < 14; i++) b.ball(0.2, { at: [b.random.range(-1.7, 1.7), 1.12, b.random.range(-0.5, 0.5)], color: b.random.pick([0xf08a5b, 0xf7c65c, 0xe8614f, 0x8fc06a]), sides: 8, rings: 6 });
    });
  }

  boat(b, x, z, turn, color, grounded) {
    const y = grounded ? this.world.field.heightAt(PLACES.tarrow.x + x, PLACES.tarrow.z + z) : 0;
    b.within([x, y + 0.5, z], turn, () => {
      sculptHull(b, 7.5, 2.5, 1.35, color);
      b.bar([0, 0.3, -0.8], [0, 7, -0.8], 0.1, { color: INK.timberPale });
      b.bar([0, 1.6, -0.9], [0, 1.9, 2.9], 0.06, { color: INK.timberPale });
      b.cyl(0.24, 0.24, 3.6, { centered: true, at: [0, 2.05, 1], rot: [Math.PI / 2 - 0.08, 0, 0], color: INK.plaster });
      b.solidBox(2.2, 1.6, 6.2, [0, -0.2, 0]);
    }, 1, [0, 0.13]);
  }

  /** Marrec's yard, where pearls are turned into better sails. */
  shipwright(b) {
    const x = 47;
    const z = -92;
    const y = ground(b, x, z);
    b.within([x, y, z], -0.5, () => {
      b.box(11, 0.5, 9, { at: [0, -0.4, 0], color: INK.plank });
      for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) b.box(0.45, sz ? 4.4 : 5.2, 0.45, { at: [sx * 5, 0, sz * 4], color: INK.timber, solid: true });
      b.gable(12.6, 3.2, 10, { at: [0, 4.5, 0], color: 0x2d8a8c, top: 0x57b5a8 });
      b.within([0, 1.0, 0], 0, () => sculptHull(b, 6, 2, 1.2, INK.timberPale));
      b.solidBox(2, 2, 6, [0, 0, 0]);
      for (const s of [-1.6, 1.6]) b.box(3.4, 0.5, 0.4, { at: [0, 0.2, s], color: INK.timberDark });
      b.lampPost(-4.2, 0, 5.2, 3.2);
    });
  }

  animate(dt, time) {
    // The clock points at the top for flood and straight down for ebb.
    const angle = Math.PI * this.world.tide.ebb;
    for (const hand of this.hands) hand.rotation.z = -angle + Math.sin(time * 3) * 0.006;
  }
}

const ground = (b, x, z) => b.world.field.heightAt(PLACES.tarrow.x + x, PLACES.tarrow.z + z);

/** A clinker hull lofted from ribs; bow towards -z. */
export function sculptHull(b, length, beam, depth, color, rim = INK.timberPale) {
  const rows = 12;
  const cols = 10;
  const pos = [];
  const index = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const full = Math.sin(Math.min(1, 0.12 + t * 0.95) * Math.PI * 0.62) ** 0.75 * (t > 0.86 ? 1 - (t - 0.86) * 1.3 : 1);
    const lift = (1 - t) ** 3 * 0.55 + (t > 0.7 ? (t - 0.7) ** 2 * 1.6 : 0);
    for (let k = 0; k <= cols; k++) {
      const a = (k / cols - 0.5) * Math.PI;
      pos.push(Math.sin(a) * beam / 2 * full * (i === 0 ? 0.05 : 1), -(Math.max(0, Math.cos(a)) ** 0.7) * depth * (0.35 + 0.65 * full) + lift + depth * 0.5, (t - 0.5) * length);
      if (i < rows && k < cols) {
        const p = i * (cols + 1) + k;
        index.push(p, p + 1, p + cols + 1, p + 1, p + cols + 2, p + cols + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const inside = g.clone();
  inside.setIndex(index.map((_, i) => index[i - (i % 3) + [0, 2, 1][i % 3]]));
  inside.computeVertexNormals();
  b.add(g, { color: new THREE.Color(color).multiplyScalar(0.75).getHex(), top: color });
  b.add(inside, { color: INK.timberDark, top: INK.timberPale, scale: [0.94, 0.94, 0.985] });
  for (const s of [0, cols]) {
    const edge = [];
    for (let i = 0; i <= rows; i++) edge.push(new THREE.Vector3(...pos.slice((i * (cols + 1) + s) * 3, (i * (cols + 1) + s) * 3 + 3)));
    b.tube(edge, 0.07, { color: rim, sides: 5, steps: 20 });
  }
  b.box(beam * 0.7, depth * 0.62, 0.12, { at: [0, depth * 0.02, length * 0.485], color, top: rim });
  for (const t of [-0.12, 0.2]) b.box(beam * 0.86, 0.08, 0.34, { at: [0, depth * 0.24, t * length], color: rim });
}
