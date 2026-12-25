// Shared parts for every landmark: a sculptor that also builds the solids, the palette, tide
// stains, lamps, houses, awnings, rope lights and the great bronze Tide Bells.
import * as THREE from 'three';
import { Sculptor } from '../core/shape-sculptor.js';
import { lerp, noise2, smoothstep, TAU } from '../core/noise-and-math.js';

export const INK = {
  timber: 0x8a5a3a, timberDark: 0x5b3a29, timberPale: 0xc79a6b, plank: 0xa9744a,
  stone: 0xb9a78f, stonePale: 0xe0d2ba, stoneDark: 0x6f6a6c, moonstone: 0xe9e0cc,
  plaster: 0xf6ead4, plasterRose: 0xf4c9b2, plasterBlue: 0xb9d8d6, plasterGold: 0xf2d48e,
  coral: 0xe8614f, teal: 0x2b8f92, tealDark: 0x1d5f6b, gold: 0xe2a63a, brass: 0xc98a35, copper: 0xb8643f, verdigris: 0x5fae98,
  rope: 0xd8bd8a, window: 0xffcf7a, ink: 0x2b2f3f, bone: 0xf3e8d0, weed: 0x4f7a52, night: 0x26314f, plum: 0x7c4a78,
};
const ROOFS = [0xd9583f, 0xe07a4a, 0x2d8a8c, 0x3d6f9c, 0xc9483f, 0xe3a13c, 0x4c9a86];
const WALLS = [INK.plaster, INK.plaster, INK.plasterRose, INK.plasterBlue, INK.plasterGold, 0xf0e2c8];

export class LandmarkBuilder extends Sculptor {
  constructor(world, place, seed) {
    super(seed);
    this.world = world;
    this.solids = world.solids;
    this.frame.makeTranslation(place.x, 0, place.z);
  }

  /** Local point to world point. */
  spot(x, y, z) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.frame);
  }

  get turn() {
    const e = this.frame.elements;
    return Math.atan2(e[8], e[10]);
  }

  solidBox(w, h, d, at, turn = 0) {
    const p = this.spot(...at);
    const s = Math.hypot(this.frame.elements[0], this.frame.elements[2]);
    this.solids.box(p.x, p.y, p.z, w * s, h * s, d * s, this.turn + turn);
  }

  box(w, h, d, o = {}) {
    if (o.solid) this.solidBox(w, h, d, o.at ?? [0, 0, 0], o.rot?.[1] ?? 0);
    return super.box(w, h, d, o);
  }

  cyl(rTop, rBottom, h, o = {}) {
    if (o.solid) {
      const p = this.spot(...(o.at ?? [0, 0, 0]));
      this.solids.post(p.x, p.z, Math.max(rTop, rBottom), p.y, p.y + h);
    }
    return super.cyl(rTop, rBottom, h, o);
  }

  /** A walkable plank way between two local points, with optional rails. */
  walkway(a, b, width, { color = INK.plank, rails = true, planks = true } = {}) {
    const [A, B] = [this.spot(...a), this.spot(...b)];
    this.solids.ramp([A.x, A.y, A.z], [B.x, B.y, B.z], width, rails);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const turn = Math.atan2(b[0] - a[0], b[2] - a[2]);
    const pitch = -Math.asin((b[1] - a[1]) / length);
    this.within([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], turn, () => {
      if (planks) {
        const n = Math.max(2, Math.round(length / 0.75));
        for (let i = 0; i < n; i++) {
          this.box(width * (0.96 + this.random() * 0.08), 0.12, length / n * 0.9, { at: [0, -0.13, (i + 0.5) / n * length - length / 2], color, mottle: 0.16, chamfer: 0.02 });
        }
      } else this.box(width, 0.3, length, { at: [0, -0.31, 0], color });
      for (const s of [-1, 1]) this.box(0.18, 0.24, length, { at: [s * width * 0.42, -0.36, 0], color: INK.timberDark });
      if (rails) {
        for (const s of [-1, 1]) {
          const n = Math.max(2, Math.round(length / 3.2));
          for (let i = 0; i <= n; i++) this.box(0.12, 1.05, 0.12, { at: [s * width * 0.48, 0, i / n * length - length / 2], color: INK.timberDark, chamfer: 0.02 });
          this.bar([s * width * 0.48, 1.0, -length / 2], [s * width * 0.48, 1.0, length / 2], 0.05, { color: INK.rope });
          this.bar([s * width * 0.48, 0.55, -length / 2], [s * width * 0.48, 0.55, length / 2], 0.035, { color: INK.rope });
        }
      }
    }, 1, [pitch, 0]);
  }

  lampPost(x, y, z, h = 3.4, turn = 0) {
    this.within([x, y, z], turn, () => {
      this.cyl(0.07, 0.12, h, { color: INK.ink, sides: 6 });
      this.bar([0, h - 0.1, 0], [0.55, h + 0.12, 0], 0.045, { color: INK.ink });
      this.cyl(0.13, 0.17, 0.34, { at: [0.55, h - 0.4, 0], color: INK.window, glow: 0.95, sides: 6 });
      this.cone(0.24, 0.2, { at: [0.55, h - 0.06, 0], color: INK.ink, sides: 6 });
      const p = this.spot(0.55, h - 0.3, 0);
      this.world.lamps.push({ x: p.x, y: p.y, z: p.z, reach: 13 });
    });
  }

  /** Little lights strung on a sagging rope. */
  lightString(a, b, sag = 1.2, count = 7) {
    const points = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      points.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], b[2], t)]);
    }
    this.tube(points, 0.025, { color: INK.ink, sides: 4, steps: 14 });
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      this.ball(0.13, { at: [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag - 0.15, lerp(a[2], b[2], t)], color: this.random.pick([0xffc56b, 0xff9f6b, 0xffe2a0]), glow: 1, sides: 7, rings: 5 });
    }
  }

  /** Triangular flags between two points. */
  bunting(a, b, sag = 1, colors = [INK.coral, INK.plaster, INK.teal, INK.gold]) {
    const at = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], b[2], t)];
    this.tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.02, { color: INK.rope, sides: 4, steps: 12 });
    const length = Math.hypot(a[0] - b[0], a[2] - b[2]);
    const turn = Math.atan2(b[0] - a[0], b[2] - a[2]) + Math.PI / 2;
    const n = Math.floor(length / 0.8);
    for (let i = 1; i < n; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-0.24, 0, 0, 0.24, 0, 0, 0, -0.55, 0, 0.24, 0, 0.01, -0.24, 0, 0.01, 0, -0.55, 0.01], 3));
      g.computeVertexNormals();
      this.add(g, { at: at(i / n), rot: [0, turn, 0], color: colors[i % colors.length], mottle: 0 });
    }
  }

  crates(x, y, z, count = 4) {
    for (let i = 0; i < count; i++) {
      const s = this.random.range(0.7, 1.15);
      this.box(s, s, s, { at: [x + this.random.range(-1.3, 1.3), y, z + this.random.range(-1.3, 1.3)], rot: [0, this.random() * 3, 0], color: this.random.pick([INK.timberPale, INK.plank, INK.teal]), mottle: 0.15, solid: true });
    }
    this.barrel(x + 1.7, y, z + this.random.range(-1, 1));
  }

  barrel(x, y, z) {
    this.lathe([[0.001, 0], [0.38, 0], [0.48, 0.5], [0.38, 1], [0.001, 1]], { at: [x, y, z], color: INK.timber, top: INK.timberPale, sides: 10 });
    for (const h of [0.2, 0.8]) this.ring(0.445, 0.035, { at: [x, y + h, z], rot: [Math.PI / 2, 0, 0], color: INK.ink, sides: 12, tubeSides: 4 });
  }

  /** One house of Tarrow: stone foot, plaster floors that lean out, tiled gable, lit windows. */
  house(x, y, z, turn, { w = 5, d = 6, floors = 2, roof = null, wall = null } = {}) {
    const r = this.random;
    const tiles = roof ?? r.pick(ROOFS);
    const paint = wall ?? r.pick(WALLS);
    this.within([x, y, z], turn, () => {
      this.box(w + 0.5, 4.4, d + 0.5, { at: [0, -3.8, 0], color: INK.stoneDark, top: INK.stone });
      this.solidBox(w + 0.5, 4.4 + floors * 2.9 + 1.5, d + 0.5, [0, -3.8, 0]);
      let level = 0.6;
      for (let f = 0; f < floors; f++) {
        const lean = f * 0.32;
        this.box(w + lean, 2.8, d + lean, { at: [0, level, 0], color: paint, top: paint, mottle: 0.03 });
        this.box(w + lean + 0.18, 0.22, d + lean + 0.18, { at: [0, level - 0.08, 0], color: INK.timberDark });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.box(0.22, 2.8, 0.22, { at: [sx * (w + lean) / 2, level, sz * (d + lean) / 2], color: INK.timber });
        for (const side of [0, 1, 2, 3]) {
          const across = side % 2 ? d + lean : w + lean;
          const away = (side % 2 ? w + lean : d + lean) / 2;
          const n = across > 5.5 ? 3 : 2;
          this.within([0, level, 0], side * Math.PI / 2, () => {
            for (let i = 0; i < n; i++) {
              const wx = (i - (n - 1) / 2) * (across / n);
              if (f === 0 && side === 0 && i === 0) {
                this.box(1.15, 2.1, 0.16, { at: [wx, 0, away + 0.02], color: this.random.pick([INK.teal, INK.coral, INK.timberDark]) });
                this.box(1.45, 0.14, 0.75, { at: [wx, 2.2, away + 0.25], color: tiles });
                continue;
              }
              this.box(0.98, 1.2, 0.1, { at: [wx, 0.95, away + 0.01], color: INK.timberDark, chamfer: 0.02 });
              this.box(0.78, 1.0, 0.12, { at: [wx, 1.05, away + 0.03], color: this.random() < 0.72 ? INK.window : 0x3f5c70, glow: 0.62, chamfer: 0.02, mottle: 0.2 });
              this.box(0.06, 1.0, 0.16, { at: [wx, 1.05, away + 0.03], color: INK.timberDark, chamfer: 0.01 });
              if (this.random() < 0.4) this.box(1.1, 0.26, 0.4, { at: [wx, 0.72, away + 0.2], color: INK.timber, top: this.random.pick([0xe8614f, 0x7fae5a, 0xf0b04a]) });
            }
          });
        }
        level += 2.8;
      }
      const span = floors * 0.32 + 0.9;
      this.gable(w + span, 2.5 + w * 0.12, d + span, { at: [0, level, 0], color: tiles, top: new THREE.Color(tiles).offsetHSL(0, -0.05, 0.1).getHex() });
      this.box(0.3, 0.24, d + span + 0.2, { at: [0, level + 2.35 + w * 0.12, 0], color: INK.timberDark });
      for (const s of [-1, 1]) {
        for (let i = 1; i < 5; i++) {
          const t = i / 5;
          this.box(0.1, 0.09, d + span + 0.04, { at: [s * (w + span) / 2 * (1 - t), level + (2.5 + w * 0.12) * t, 0], color: new THREE.Color(tiles).offsetHSL(0, 0, -0.08).getHex() });
        }
      }
      if (r() < 0.75) {
        this.box(0.75, 2.3, 0.75, { at: [w * 0.24, level + 0.6, d * 0.2], color: INK.stone });
        this.world.chimneys.push(this.spot(w * 0.24, level + 3.2, d * 0.2));
      }
    });
  }

  /** Soaks everything below the flood line in weed and barnacles, then welds the mesh. */
  finish(material, { stain = 1, cast = true } = {}) {
    for (let i = 0; i < this.positions.length; i += 3) {
      const [x, y, z] = [this.positions[i], this.positions[i + 1], this.positions[i + 2]];
      const line = noise2(x * 0.35, z * 0.35 + y * 0.2) * 0.9;
      const k = smoothstep(0.9, -1.6, y + line) * stain;
      if (k <= 0 || this.fx[(i / 3) * 2] > 1) continue;
      const speck = noise2(x * 1.9 + y, z * 1.9 - y) > 0.32 ? 1.25 : 1;
      this.colors[i] = lerp(this.colors[i], this.colors[i] * 0.42 + 0.03, k * 0.8) * speck;
      this.colors[i + 1] = lerp(this.colors[i + 1], this.colors[i + 1] * 0.52 + 0.055, k * 0.8) * speck;
      this.colors[i + 2] = lerp(this.colors[i + 2], this.colors[i + 2] * 0.48 + 0.04, k * 0.8) * speck;
    }
    const mesh = this.mesh(material, { cast });
    this.world.scene.add(mesh);
    return mesh;
  }
}

/** A Tide Bell: hung bronze that swings and glows once it is awake. */
export class TideBell {
  constructor(world, position, size, turn = 0) {
    this.position = position;
    this.size = size;
    this.awake = false;
    this.swing = 0;
    this.time = 99;
    this.group = new THREE.Group();
    this.group.position.copy(position);
    this.group.rotation.y = turn;
    const s = new Sculptor(5);
    s.lathe([[0.02, 0], [0.30, -0.02], [0.42, -0.14], [0.50, -0.42], [0.60, -0.80], [0.80, -1.12], [1.0, -1.30], [1.0, -1.38], [0.90, -1.36], [0.72, -1.1], [0.52, -0.78], [0.38, -0.3], [0.02, -0.2]], { color: INK.copper, top: INK.verdigris, sides: 28, scale: size });
    for (const [r, y, t] of [[0.985, -1.27, 0.045], [0.625, -0.85, 0.028], [0.47, -0.36, 0.028]]) s.ring(r * size, t * size, { at: [0, y * size, 0], rot: [Math.PI / 2, 0, 0], color: INK.gold, sides: 30 });
    s.ring(0.16 * size, 0.05 * size, { at: [0, 0.12 * size, 0], color: INK.gold });
    s.ball(0.17 * size, { at: [0, -1.42 * size, 0], color: INK.gold });
    this.body = s.mesh(world.materials.metal);
    const g = new Sculptor(6);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      g.within([0, 0, 0], a, () => g.ball(0.055 * size, { at: [0, -1.0 * size, 0.735 * size], scale: [1.4, 1, 0.5], color: 0xffe0a0, glow: 2.6, sides: 8, rings: 6 }));
    }
    this.runes = g.mesh(world.materials.painted, { cast: false });
    this.runes.visible = false;
    this.pivot = new THREE.Group();
    this.pivot.add(this.body, this.runes);
    this.group.add(this.pivot);
    world.scene.add(this.group);
    world.animated.push(this);
  }

  strike() {
    this.time = 0;
    this.setAwake(true);
  }

  setAwake(awake) {
    this.awake = awake;
    this.runes.visible = awake;
  }

  animate(dt, time) {
    this.time += dt;
    const ringing = Math.exp(-this.time * 0.22) * 0.5;
    this.pivot.rotation.x = Math.sin(this.time * 2.6) * ringing + Math.sin(time * 0.7 + this.position.x) * 0.012;
  }
}
