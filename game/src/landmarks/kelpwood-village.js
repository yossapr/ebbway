// The Kelpwood: a standing forest of giant kelp that stays upright when the sea walks out.
// The bell hangs in its middle, held down by three knots on three platforms.
import * as THREE from 'three';
import { INK, LandmarkBuilder, TideBell } from './building-kit.js';
import { Sculptor } from '../core/shape-sculptor.js';
import { PLACES } from '../world/atlas-of-places.js';
import { damp, seededRandom, TAU } from '../core/noise-and-math.js';

const PLATFORMS = [
  { x: -24, z: 20, y: 5.2 }, { x: 4, z: 34, y: 9.4 }, { x: 31, z: 12, y: 13.4 }, { x: 22, z: -22, y: 9.8 }, { x: -12, z: -26, y: 14.6 },
];
const KNOTS = [1, 2, 4];
const LANDING = { x: -42, z: 40 };

/** Metres from the nearest rope bridge, so that no stalk grows through one. */
function nearBridge(x, z) {
  const stops = [LANDING, ...PLATFORMS];
  let best = Infinity;
  for (let i = 1; i < stops.length; i++) {
    const [a, b] = [stops[i - 1], stops[i]];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return best;
}

export class KelpwoodVillage {
  constructor(world) {
    this.world = world;
    const place = PLACES.kelpwood;
    this.growForest(place);
    const b = new LandmarkBuilder(world, place, 71);
    const ground = (x, z) => world.field.heightAt(place.x + x, place.z + z);
    this.buildPlatforms(b, ground);
    b.finish(world.materials.painted, { stain: 0.8 });
    this.restY = ground(0, 0) + 2.9;
    this.bell = new TideBell(world, new THREE.Vector3(place.x, this.restY, place.z), 2.2, 0.4);
    this.knots = KNOTS.map((k) => this.tieKnot(place, PLATFORMS[k]));
    this.freed = 0;
    world.animated.push(this);
  }

  /** Keeps stalks out of the way of anything rolling along the road. */
  roadNear(x, z) {
    const { field } = this.world;
    return [[0, 0], [2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]].some(([dx, dz]) => field.roadAt(x + dx, z + dz) > 0.02);
  }

  growForest(place) {
    const variants = [0, 1, 2].map((v) => giantKelp(130 + v, 26 + v * 5));
    const rnd = seededRandom(404);
    const spots = [[], [], []];
    for (let i = 0; i < 620; i++) {
      const a = rnd() * TAU;
      const d = 15 + Math.sqrt(rnd()) * 122;
      const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
      const y = this.world.field.heightAt(place.x + x, place.z + z);
      if (y < -4.5 || this.roadNear(place.x + x, place.z + z)) continue;
      if (PLATFORMS.some((p) => Math.hypot(p.x - x, p.z - z) < 6.5) || nearBridge(x, z) < 3.4) continue;
      // A few glades let the light and the road through.
      if (Math.hypot(x + 60, z - 50) < 20 || Math.hypot(x - 50, z + 60) < 17) continue;
      spots[i % 3].push([place.x + x, y, place.z + z, rnd() * TAU, 0.72 + rnd() * 0.62]);
      if (spots.flat().length > 300) break;
    }
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    this.kelp = spots.map((list, v) => {
      const mesh = new THREE.InstancedMesh(variants[v], this.world.materials.leaf, list.length);
      list.forEach(([x, y, z, turn, size], i) => {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
        m.compose(new THREE.Vector3(x, y - 0.4, z), q, new THREE.Vector3(size, size, size));
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, new THREE.Color().setHSL(0.2 + rnd() * 0.2, 0.3 + rnd() * 0.25, 0.7 + rnd() * 0.22));
        this.world.solids.post(x, z, 0.42 * size, y - 1, y + 20);
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.world.scene.add(mesh);
      return mesh;
    });
  }

  buildPlatforms(b, ground) {
    PLATFORMS.forEach((p, i) => {
      b.within([p.x, 0, p.z], i, () => {
        b.cyl(4.3, 4.3, 0.34, { at: [0, p.y - 0.34, 0], color: INK.plank, top: INK.timberPale, sides: 12 });
        b.cyl(4.5, 4.5, 0.2, { at: [0, p.y - 0.5, 0], color: INK.timberDark, sides: 12 });
        const g = ground(p.x, p.z);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * TAU + 0.5;
          b.bar([Math.cos(a) * 5.2, g - 0.6, Math.sin(a) * 5.2], [Math.cos(a) * 2.6, p.y - 0.4, Math.sin(a) * 2.6], 0.3, { color: INK.timberDark, tip: 0.2 });
        }
        // A round hut of reed and glass floats on every platform but the lookout.
        if (i % 2 === 0) {
          b.cyl(1.9, 2.0, 2.3, { at: [-1.6, p.y, -1.3], color: 0xcbb26a, top: 0xe8d692, sides: 12, solid: true });
          b.cone(2.9, 2.5, { at: [-1.6, p.y + 2.2, -1.3], color: 0x6f8f4a, top: 0xb5c46a, sides: 12 });
          b.box(0.9, 1.6, 0.2, { at: [-1.15, p.y, 0.55], color: INK.window, glow: 0.8 });
        }
        b.lampPost(3.3, p.y, -1.6, 2.9, 2.4);
        for (let k = 0; k < 4; k++) b.ball(0.34, { at: [Math.cos(k * 1.6) * 4.4, p.y - 0.9 - (k % 2) * 0.6, Math.sin(k * 1.6) * 4.4], color: [0x5fc7b2, 0xf0a03c, 0xe8614f, 0x9ed27a][k], glow: 0.9, sides: 10, rings: 8 });
      });
      const c = b.spot(p.x, 0, p.z);
      b.solids.post(c.x, c.z, 4.3, p.y - 0.5, p.y);
      const next = PLATFORMS[i + 1];
      if (next) {
        const d = Math.hypot(next.x - p.x, next.z - p.z);
        const [ux, uz] = [(next.x - p.x) / d, (next.z - p.z) / d];
        b.walkway([p.x + ux * 3.9, p.y, p.z + uz * 3.9], [next.x - ux * 3.9, next.y, next.z - uz * 3.9], 2.1);
      }
    });
    const first = PLATFORMS[0];
    const [sx, sz] = [LANDING.x, LANDING.z];
    const d = Math.hypot(sx - first.x, sz - first.z);
    b.walkway([sx, ground(sx, sz) - 0.1, sz], [first.x + (sx - first.x) / d * 3.9, first.y, first.z + (sz - first.z) / d * 3.9], 2.6);
    b.lampPost(sx - 1, ground(sx, sz), sz + 2.4, 3.3);
    const g = ground(0, 0);
    for (let k = 0; k < 2; k++) b.cyl(6.4 - k * 1.5, 7 - k * 1.5, 0.36, { at: [0, g - 0.1 + k * 0.32, 0], color: k ? 0xc8bd88 : 0x9a9464, sides: 22 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.4;
      b.tube([[Math.cos(a) * 9, g - 1, Math.sin(a) * 9], [Math.cos(a) * 8.6, g + 9, Math.sin(a) * 8.6], [Math.cos(a) * 4.6, g + 17, Math.sin(a) * 4.6], [0, g + 20, 0]], (t) => 0.85 - t * 0.4, { color: 0x6b6a2c, top: 0xb9b552, sides: 9, steps: 22 });
      const p = b.spot(Math.cos(a) * 9, 0, Math.sin(a) * 9);
      b.solids.post(p.x, p.z, 0.9, g - 1, g + 10);
    }
  }

  tieKnot(place, platform) {
    const s = new Sculptor(9);
    for (let i = 0; i < 3; i++) s.ring(0.62, 0.17, { rot: [i * 1.05, i * 0.9, 0.3], color: INK.rope, sides: 18 });
    s.ball(0.42, { color: 0xffd98a, glow: 2.2 });
    const mesh = s.mesh(this.world.materials.painted);
    const position = new THREE.Vector3(place.x + platform.x + 1.2, platform.y + 1.3, place.z + platform.z + 1.6);
    mesh.position.copy(position);
    this.world.scene.add(mesh);
    const rope = new Sculptor(10);
    const top = [place.x, this.world.field.heightAt(place.x, place.z) + 19.6, place.z];
    rope.tube([position.toArray(), [(position.x + top[0]) / 2, Math.max(position.y, top[1]) - 3.5, (position.z + top[2]) / 2], top], 0.09, { color: INK.rope, sides: 5, steps: 20 });
    const line = rope.mesh(this.world.materials.painted);
    this.world.scene.add(line);
    return { mesh, line, position, tied: true };
  }

  untie(index) {
    const knot = this.knots[index];
    knot.tied = false;
    knot.mesh.visible = false;
    knot.line.visible = false;
    this.freed = this.knots.filter((k) => !k.tied).length;
  }

  animate(dt, time) {
    const goal = this.restY + this.freed * 1.75;
    this.bell.group.position.y = damp(this.bell.group.position.y, goal, 1.1, dt);
    for (const knot of this.knots) if (knot.tied) knot.mesh.rotation.set(time * 0.4, time * 0.6, 0);
  }
}

/** One giant kelp: twined stems, a crown of gas floats, and long ribbons streaming from it. */
function giantKelp(seed, height) {
  const s = new Sculptor(seed);
  const r = s.random;
  const stem = (t, k = 0) => new THREE.Vector3(Math.sin(t * 2.6 + seed) * 1.7 * t + Math.sin(t * 9 + k * 2.1) * 0.42, t * height, Math.cos(t * 2.1 + seed) * 1.5 * t + Math.cos(t * 9 + k * 2.1) * 0.42);
  for (let k = 0; k < 3; k++) s.tube(Array.from({ length: 14 }, (_, i) => stem(i / 13, k)), (t) => 0.3 - t * 0.16, { color: 0x3f4322, top: 0x8c9440, sides: 6, steps: 24, sway: 0.5 });
  for (let k = 0; k < 7; k++) s.tube([[0, 0.9, 0], [Math.cos(k * 0.9) * 1.1, 0.3, Math.sin(k * 0.9) * 1.1], [Math.cos(k * 0.9) * 2.1, -0.5, Math.sin(k * 0.9) * 2.1]], (t) => 0.24 - t * 0.12, { color: 0x3a3a20, top: 0x6a6a34, sides: 5, steps: 5 });
  const swayFrom = (start, amount) => { for (let f = start; f < s.fx.length; f += 2) s.fx[f + 1] = amount; };
  const count = 30;
  for (let i = 0; i < count; i++) {
    const t = 0.3 + (i / count) ** 0.75 * 0.7;
    const p = stem(t);
    const a = i * 2.4 + r() * 0.6;
    const length = 5 + r() * 6.5 * (0.5 + t * 0.7);
    const wide = 0.42 + r() * 0.34;
    const pos = [];
    const index = [];
    const n = 11;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      // Out and up from the float, then a long fall with a ruffled edge.
      const out = 0.3 + Math.sin(Math.min(1, u * 1.5) * Math.PI / 2) * length * 0.36;
      const drop = Math.sin(u * 2.4) * 1.1 - u ** 1.7 * length * 0.86;
      const w = wide * Math.sin(Math.min(1, u * 1.1 + 0.1) * Math.PI) ** 0.5 + 0.02;
      const ruffle = Math.sin(u * 17 + i) * 0.17;
      const turn = a + Math.sin(u * 3 + i) * 0.3;
      const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
      pos.push(dx * out - dz * w, drop + ruffle, dz * out + dx * w, dx * out + dx * 0.12, drop + 0.14, dz * out + dz * 0.12, dx * out + dz * w, drop - ruffle, dz * out - dx * w);
      if (k < n) {
        const q = k * 3;
        index.push(q, q + 3, q + 1, q + 1, q + 3, q + 4, q + 1, q + 4, q + 2, q + 2, q + 4, q + 5);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const hue = 0.21 + r() * 0.17 - t * 0.07;
    const base = s.fx.length;
    s.add(g, { at: p.toArray(), color: new THREE.Color().setHSL(hue + 0.07, 0.48, 0.2).getHex(), top: new THREE.Color().setHSL(hue, 0.6, 0.4 + t * 0.1).getHex(), mottle: 0.12 });
    swayFrom(base, 0.55 * t * t);
    if (i % 3 === 0) {
      const before = s.fx.length;
      s.ball(0.26 + r() * 0.12, { at: [p.x + Math.cos(a) * 0.5, p.y + 0.35, p.z + Math.sin(a) * 0.5], scale: [1, 1.4, 1], color: 0xd8c65a, glow: 0.6, sides: 8, rings: 6 });
      swayFrom(before, 0.5 * t * t);
    }
  }
  return s.build();
}
