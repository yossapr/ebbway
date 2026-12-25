// The Tidekeeper and everyone else on two legs: one jointed figure, dressed by options and posed
// by what it is doing. The scarf is a small rope simulation, so it always tells you the wind.
import * as THREE from 'three';
import { Sculptor } from '../core/shape-sculptor.js';
import { SHARED } from '../core/painted-materials.js';
import { clamp, damp, lerp, TAU } from '../core/noise-and-math.js';

const SCARF_LINKS = 11;
const HIP = 0.86;

export const TIDEKEEPER = { coat: 0xe2503f, trim: 0xffe6bd, trousers: 0x1f5560, boots: 0x4a2f28, skin: 0xe9b48c, hair: 0xe9e4f0, scarf: 0xffe1a3, horn: true };

export class WalkingFigure {
  constructor(materials, look = TIDEKEEPER) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.phase = 0;
    this.blend = { move: 0, run: 0, air: 0, glide: 0, swim: 0, ride: 0, reach: 0 };
    const part = (parent, at, draw) => {
      const s = new Sculptor(3);
      draw(s);
      const mesh = s.mesh(materials.cloth);
      mesh.position.set(...at);
      parent.add(mesh);
      return mesh;
    };
    const dark = new THREE.Color(look.coat).multiplyScalar(0.72).getHex();

    this.hips = new THREE.Group();
    this.hips.position.y = HIP;
    this.body.add(this.hips);
    this.torso = part(this.hips, [0, 0, 0], (s) => {
      s.lathe([[0.001, 0.66], [0.13, 0.64], [0.225, 0.55], [0.235, 0.38], [0.19, 0.12], [0.205, 0], [0.2, -0.05]], { scale: [1, 1, 0.76], color: dark, top: look.coat, sides: 18, mottle: 0.03 });
      s.ring(0.2, 0.035, { at: [0, 0.07, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.78, 1], color: 0x5b3a29, sides: 20 });
      s.box(0.09, 0.08, 0.04, { at: [0, 0.03, -0.165], color: 0xe2a63a });
      for (let i = 0; i < 3; i++) s.ball(0.022, { at: [0.045, 0.2 + i * 0.13, -0.163 - (i === 1 ? 0.012 : 0)], color: 0xe2a63a, sides: 8, rings: 6 });
      // Hood, worn down.
      s.lathe([[0.1, 0.02], [0.2, 0], [0.23, 0.06], [0.18, 0.14]], { at: [0, 0.55, 0.055], rot: [-0.32, 0, 0], scale: [1, 1, 0.86], color: dark, top: look.coat, sides: 16 });
      s.tube([[-0.17, 0.6, -0.08], [0.02, 0.32, -0.19], [0.2, 0.0, -0.06]], 0.022, { color: 0x5b3a29, sides: 6, steps: 10 });
      s.box(0.09, 0.2, 0.24, { at: [0.235, -0.14, -0.02], color: 0x8a5a3a, top: 0xb57d4e });
      if (look.horn) {
        // The moon horn, slung across the back.
        s.tube([[-0.2, 0.08, 0.2], [-0.05, 0.2, 0.25], [0.12, 0.36, 0.24], [0.2, 0.56, 0.17]], (t) => 0.028 + t * t * 0.085, { color: 0xc98a35, top: 0xffd27a, sides: 12, steps: 14 });
        s.ring(0.115, 0.018, { at: [0.2, 0.57, 0.165], rot: [1.1, 0.5, 0], color: 0xffe0a0, sides: 16 });
      }
    });
    this.skirt = part(this.hips, [0, 0.03, 0], (s) => {
      const pos = [];
      const index = [];
      const n = 24;
      for (let j = 0; j <= 5; j++) {
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * (TAU - 0.5) + 0.25 + Math.PI;
          const v = j / 5;
          const r = 0.2 + v * 0.165 + Math.sin(a * 5) * 0.018 * v;
          pos.push(Math.sin(a) * r, -v * 0.52, Math.cos(a) * r * 0.86);
          if (j < 5 && i < n) {
            const p = j * (n + 1) + i;
            index.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(index);
      g.computeVertexNormals();
      s.add(g, { color: dark, top: look.coat, mottle: 0.03 });
      const hem = [];
      for (let i = 0; i <= n; i++) hem.push(new THREE.Vector3(...pos.slice((5 * (n + 1) + i) * 3, (5 * (n + 1) + i) * 3 + 3)));
      s.tube(hem, 0.014, { color: look.trim, sides: 5, steps: 40 });
    });

    this.head = new THREE.Group();
    this.head.position.set(0, 0.65, 0);
    this.head.scale.setScalar(1.13);
    this.hips.add(this.head);
    part(this.head, [0, 0, 0], (s) => sculptHead(s, look));

    const limb = (parent, at, upper, lower, rUp, rLow, colorUp, colorLow, end) => {
      const top = part(parent, at, (s) => {
        s.add(new THREE.CapsuleGeometry(rUp, upper - rUp, 4, 10), { at: [0, -upper / 2, 0], color: colorUp, mottle: 0.03 });
      });
      const bottom = part(top, [0, -upper, 0], (s) => {
        s.add(new THREE.CapsuleGeometry(rLow, lower - rLow, 4, 10), { at: [0, -lower / 2, 0], color: colorLow, mottle: 0.03 });
        end(s, -lower);
      });
      return { top, bottom };
    };
    const boot = (s, y) => {
      s.cyl(0.092, 0.08, 0.2, { at: [0, y - 0.02, 0], color: look.boots });
      s.ring(0.092, 0.018, { at: [0, y + 0.17, 0], rot: [Math.PI / 2, 0, 0], color: look.trim, sides: 14, tubeSides: 5 });
      s.add(new THREE.SphereGeometry(0.095, 12, 8), { at: [0, y - 0.015, -0.06], scale: [0.86, 0.62, 1.5], color: look.boots });
    };
    const hand = (s, y) => {
      s.cyl(0.084, 0.078, 0.07, { at: [0, y - 0.02, 0], color: look.trim });
      s.ball(0.064, { at: [0, y - 0.06, 0], scale: [0.85, 1.15, 1], color: look.skin, sides: 10, rings: 8 });
    };
    this.legs = [-1, 1].map((side) => limb(this.hips, [side * 0.095, -0.02, 0], 0.42, 0.38, 0.082, 0.07, look.trousers, look.trousers, boot));
    this.arms = [-1, 1].map((side) => limb(this.hips, [side * 0.235, 0.53, 0], 0.29, 0.27, 0.08, 0.07, look.coat, look.coat, hand));

    this.kite = this.sewKiteCloth(materials);
    this.kite.visible = false;
    this.body.add(this.kite);
    if (look.scarf) this.knitScarf(materials, look.scarf);
  }

  /** The kite-cloth: four panels on two spars, held overhead. */
  sewKiteCloth(materials) {
    const s = new Sculptor(4);
    const nx = 24;
    for (let i = 0; i < nx; i++) {
      const pos = [];
      const index = [];
      for (let k = 0; k <= 1; k++) {
        const u = (i + k) / nx - 0.5;
        for (let j = 0; j <= 6; j++) {
          const v = j / 6;
          pos.push(u * 3.9, 2.52 + Math.cos(u * Math.PI) * 0.62 - v * 0.12 + Math.sin(v * Math.PI) * 0.12, -0.75 + v * 1.55 - Math.abs(u) * 0.5);
          if (k === 0 && j < 6) index.push(j, j + 7, j + 1, j + 1, j + 7, j + 8);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(index);
      g.computeVertexNormals();
      s.add(g, { color: Math.floor(i / 3) % 2 ? 0xfff0d2 : 0xe2503f, mottle: 0.02 });
    }
    s.tube(Array.from({ length: 13 }, (_, i) => { const u = i / 12 - 0.5; return [u * 3.95, 2.5 + Math.cos(u * Math.PI) * 0.62, -0.77 - Math.abs(u) * 0.5]; }), 0.028, { color: 0x8a5a3a, sides: 6, steps: 24 });
    for (const side of [-1, 1]) {
      s.bar([side * 0.3, 2.02, -0.1], [side * 1.5, 2.78, -0.9], 0.014, { color: 0xd8bd8a, sides: 4 });
      s.bar([side * 0.3, 2.02, -0.1], [side * 0.7, 3.0, 0.55], 0.014, { color: 0xd8bd8a, sides: 4 });
    }
    return s.mesh(materials.cloth);
  }

  knitScarf(materials, color) {
    const g = new THREE.BufferGeometry();
    this.scarfPositions = new Float32Array(SCARF_LINKS * 2 * 3);
    const tint = new Float32Array(SCARF_LINKS * 2 * 3);
    const c = new THREE.Color(color);
    const stripe = new THREE.Color(0x2b8f92);
    for (let i = 0; i < SCARF_LINKS * 2; i++) (Math.floor(i / 2) >= SCARF_LINKS - 3 && Math.floor(i / 2) !== SCARF_LINKS - 2 ? stripe : c).toArray(tint, i * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.scarfPositions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(SCARF_LINKS * 6).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    const index = [];
    for (let i = 0; i < SCARF_LINKS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(index);
    this.scarf = new THREE.Mesh(g, materials.cloth);
    this.scarf.frustumCulled = false;
    this.scarf.castShadow = true;
    this.links = Array.from({ length: SCARF_LINKS }, () => new THREE.Vector3());
    this.linkSpeed = Array.from({ length: SCARF_LINKS }, () => new THREE.Vector3());
    const wrap = new Sculptor(5);
    wrap.ring(0.125, 0.055, { at: [0, 0.65, 0.005], rot: [Math.PI / 2 - 0.1, 0, 0], scale: [1, 0.9, 1], color, sides: 18 });
    this.hips.add(wrap.mesh(materials.cloth));
  }

  /** Adds the loose scarf to the scene, since it moves in world space. */
  enter(scene) {
    scene.add(this.root);
    if (this.scarf) scene.add(this.scarf);
  }

  pose(dt, state) {
    const b = this.blend;
    const want = { move: clamp(state.speed / 4.2, 0, 1), run: clamp((state.speed - 4.2) / 3, 0, 1), air: 0, glide: 0, swim: 0, ride: 0, reach: 0 };
    if (state.mode && state.mode !== 'ground') want[state.mode] = 1;
    if (state.reaching) want.reach = 1;
    for (const k in b) b[k] = damp(b[k], want[k], k === 'ride' ? 14 : 9, dt);
    this.phase += dt * lerp(5.6, 9.6, b.run) * (0.35 + 0.65 * b.move) * (b.swim > 0.5 ? 0.6 : 1);
    const stride = b.move * (1 - b.air) * (1 - b.glide) * (1 - b.ride) * (1 - b.swim);
    const time = SHARED.uTime.value + (state.offset ?? 0);
    const s = Math.sin(this.phase);
    const breathe = Math.sin(time * 1.7) * 0.012;
    const lift = Math.abs(Math.cos(this.phase)) * lerp(0.035, 0.085, b.run) * stride;
    this.hips.position.y = HIP + lift + breathe * 0.4 - b.ride * 0.36 - b.swim * 0.05;
    this.hips.rotation.x = -(0.06 + b.run * 0.2) * stride - b.glide * 0.28 - b.swim * 1.05 + b.ride * 0.08;
    this.hips.rotation.y = s * 0.11 * stride;
    this.hips.rotation.z = damp(this.hips.rotation.z, clamp(-(state.lean ?? 0), -0.35, 0.35), 8, dt);
    this.head.rotation.x = -this.hips.rotation.x * 0.75 + breathe + (state.lookUp ?? 0);
    this.head.rotation.y = -s * 0.09 * stride + (state.lookSide ?? 0);
    this.skirt.rotation.x = (0.12 + b.run * 0.34) * stride + b.glide * 0.5 + b.air * -0.12 + b.swim * 0.25;
    this.skirt.scale.set(1 + stride * 0.05, 1 - b.ride * 0.45, 1 + Math.abs(s) * 0.12 * stride + b.ride * 0.3);
    [0, 1].forEach((i) => {
      const side = i ? 1 : -1;
      const q = Math.sin(this.phase + (i ? Math.PI : 0));
      const back = Math.cos(this.phase + (i ? Math.PI : 0));
      const leg = this.legs[i];
      const kick = Math.sin(time * 7 + i * Math.PI) * 0.35;
      leg.top.rotation.x = q * lerp(0.55, 0.95, b.run) * stride + b.air * (i ? 0.75 : -0.1) + b.glide * (-0.45 + kick * 0.12) + b.swim * kick + b.ride * 1.42;
      leg.top.rotation.z = side * b.ride * 0.16;
      leg.bottom.rotation.x = -Math.max(0, back) * lerp(0.75, 1.5, b.run) * stride - 0.06 - b.air * (i ? 0.95 : 0.35) - b.glide * 0.5 - b.swim * 0.2 - b.ride * 1.25;
      const arm = this.arms[i];
      const stroke = time * 3.4;
      arm.top.rotation.x = -q * lerp(0.45, 0.85, b.run) * stride + b.air * 0.5 + b.glide * 2.95 + b.swim * (1.9 + Math.sin(stroke) * 0.8) + b.ride * (i ? 0.55 : 0.95) + b.reach * (i ? 1.35 : 0.2);
      arm.top.rotation.z = side * (0.13 + b.air * 0.65 + b.glide * 0.2 + b.swim * (0.35 + Math.cos(stroke) * 0.5) + b.ride * 0.2);
      arm.bottom.rotation.x = lerp(0.25, 1.35, b.run) * stride + 0.14 + b.air * 0.3 + b.ride * 0.65 + b.glide * 0.12 + b.reach * 0.3 * i;
    });
    this.kite.visible = b.glide > 0.05;
    if (this.kite.visible) {
      this.kite.scale.setScalar(0.25 + 0.75 * b.glide);
      this.kite.rotation.z = this.hips.rotation.z * 0.8 + Math.sin(time * 2.3) * 0.03;
    }
    if (this.scarf) this.blowScarf(dt);
  }

  blowScarf(dt) {
    this.root.updateMatrixWorld(true);
    const neck = new THREE.Vector3(0.05, 0.66, 0.13).applyMatrix4(this.hips.matrixWorld);
    const wind = SHARED.uWind.value;
    const time = SHARED.uTime.value;
    if (this.links[0].distanceToSquared(neck) > 9) this.links.forEach((l, i) => l.copy(neck).setY(neck.y - i * 0.1));
    this.links[0].copy(neck);
    const step = Math.min(dt, 0.033);
    const link = 0.135;
    const away = new THREE.Vector3();
    for (let i = 1; i < SCARF_LINKS; i++) {
      const p = this.links[i];
      const v = this.linkSpeed[i];
      const flutter = Math.sin(time * 9 - i * 0.9) * 2.4;
      v.x += (wind.x * 5.5 + wind.z * flutter - v.x * 1.1) * step;
      v.z += (wind.z * 5.5 - wind.x * flutter - v.z * 1.1) * step;
      v.y += (-5.2 + Math.sin(time * 7 - i * 0.8) * 2.6 - v.y * 1.1) * step;
      const before = p.clone();
      p.addScaledVector(v, step);
      away.subVectors(p, this.links[i - 1]);
      p.copy(this.links[i - 1]).addScaledVector(away.normalize(), link);
      v.lerp(p.clone().sub(before).divideScalar(Math.max(step, 0.001)), 0.55).clampLength(0, 16);
    }
    const across = new THREE.Vector3();
    for (let i = 0; i < SCARF_LINKS; i++) {
      const p = this.links[i];
      const n = this.links[Math.min(SCARF_LINKS - 1, i + 1)];
      const m = this.links[Math.max(0, i - 1)];
      across.set(-(n.z - m.z), 0.25, n.x - m.x).normalize().multiplyScalar(0.085 + i * 0.0045);
      this.scarfPositions.set([p.x - across.x, p.y - across.y - 0.03, p.z - across.z, p.x + across.x, p.y + across.y + 0.03, p.z + across.z], i * 6);
    }
    this.scarf.geometry.attributes.position.needsUpdate = true;
  }

  setVisible(visible) {
    this.root.visible = visible;
    if (this.scarf) this.scarf.visible = visible;
  }
}

function sculptHead(s, look) {
  s.cyl(0.062, 0.07, 0.12, { at: [0, -0.02, 0], color: look.skin });
  s.add(new THREE.SphereGeometry(0.17, 22, 16), { at: [0, 0.22, 0], scale: [0.96, 1.06, 0.98], color: look.skin, mottle: 0.01 });
  s.ball(0.026, { at: [0, 0.2, -0.172], color: new THREE.Color(look.skin).multiplyScalar(0.92).getHex(), sides: 8, rings: 6 });
  for (const side of [-1, 1]) {
    s.add(new THREE.SphereGeometry(0.023, 10, 8), { at: [side * 0.062, 0.235, -0.153], scale: [0.85, 1.35, 0.5], color: 0x2b2430, mottle: 0 });
    s.add(new THREE.SphereGeometry(0.007, 6, 5), { at: [side * 0.056, 0.246, -0.166], color: 0xffffff, mottle: 0 });
    s.add(new THREE.SphereGeometry(0.03, 8, 6), { at: [side * 0.1, 0.185, -0.128], scale: [1, 0.62, 0.4], color: 0xef9478, mottle: 0 });
    s.ball(0.032, { at: [side * 0.165, 0.22, 0.005], scale: [0.5, 1, 0.8], color: look.skin, sides: 8, rings: 6 });
  }
  const hair = look.hair;
  if (hair !== null) {
    const pale = new THREE.Color(hair).offsetHSL(0, 0, 0.08).getHex();
    s.add(new THREE.SphereGeometry(0.184, 20, 14, 0, TAU, 0, Math.PI * 0.56), { at: [0, 0.236, 0.018], rot: [0.28, 0, 0], color: hair, top: pale, mottle: 0.05 });
    // Wind-cut locks: three uneven rows from the crown down to the collar.
    for (let row = 0; row < 3; row++) {
      const n = 9 + row * 3;
      for (let i = 0; i < n; i++) {
        const a = -0.3 + ((i + (row % 2) * 0.5) / (n - 1)) * (Math.PI + 0.6);
        const wild = Math.sin(i * 5.3 + row * 2.1);
        const drop = (look.long ? 0.2 : 0.1) + row * 0.035 + wild * 0.03;
        const y = 0.37 - row * 0.075;
        const r = 0.125 + row * 0.03;
        const flick = 0.03 + 0.028 * (1 + wild);
        s.tube([[Math.cos(a) * r, y, 0.02 + Math.sin(a) * r], [Math.cos(a + wild * 0.08) * (r + 0.05), y - drop * 0.55, 0.025 + Math.sin(a) * (r + 0.055)], [Math.cos(a + wild * 0.2) * (r + 0.045 + flick), y - drop, 0.03 + Math.sin(a + wild * 0.2) * (r + 0.05 + flick)]], (t) => 0.05 * (1 - t) ** 0.7 + 0.004, { color: hair, top: pale, sides: 6, steps: 6, mottle: 0.12 });
      }
    }
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.045;
      s.tube([[x * 0.6, 0.41, -0.04], [x * 1.15, 0.375, -0.15], [x * 1.4 + 0.025, 0.285 + (i % 3) * 0.016, -0.172]], (t) => 0.036 * (1 - t) + 0.005, { color: hair, top: pale, sides: 6, steps: 5 });
    }
    if (look.bun) s.ball(0.085, { at: [0, 0.44, 0.09], color: hair, top: pale });
  }
  if (look.beard) for (let i = 0; i < 7; i++) s.tube([[(i - 3) * 0.042, 0.16, -0.135 + Math.abs(i - 3) * 0.018], [(i - 3) * 0.045, 0.08, -0.16 + Math.abs(i - 3) * 0.022], [(i - 3) * 0.026, 0.0 + Math.abs(i - 3) * 0.02, -0.135]], (t) => 0.036 - t * 0.016, { color: look.beard, sides: 6, steps: 5 });
  if (look.hat === 'cap') {
    s.cyl(0.19, 0.185, 0.1, { at: [0, 0.33, 0.01], color: look.hatColor ?? 0x26314f });
    s.cyl(0.215, 0.195, 0.05, { at: [0, 0.43, 0.01], color: 0xf6ead4 });
    s.add(new THREE.SphereGeometry(0.16, 14, 6, 0, TAU, 0, 1.2), { at: [0, 0.31, -0.13], scale: [0.95, 0.18, 0.75], color: 0x1c2130 });
    s.ball(0.028, { at: [0, 0.385, -0.185], color: 0xe2a63a, sides: 8, rings: 6 });
  } else if (look.hat === 'straw') {
    s.lathe([[0.001, 0.16], [0.13, 0.14], [0.17, 0.02], [0.37, -0.02], [0.375, -0.035], [0.17, -0.01]], { at: [0, 0.35, 0.01], color: 0xd9b566, top: 0xf2d892, sides: 20 });
    s.ring(0.168, 0.02, { at: [0, 0.385, 0.01], rot: [Math.PI / 2, 0, 0], color: look.hatColor ?? 0xe8614f });
  } else if (look.hat === 'wool') {
    s.add(new THREE.SphereGeometry(0.196, 18, 12, 0, TAU, 0, Math.PI * 0.5), { at: [0, 0.27, 0.01], scale: [1, 1.1, 1], color: look.hatColor ?? 0x2b8f92 });
    s.ring(0.186, 0.035, { at: [0, 0.285, 0.01], rot: [Math.PI / 2, 0, 0], color: 0xf6ead4 });
    s.ball(0.055, { at: [0, 0.5, 0.01], color: 0xf6ead4, sides: 10, rings: 8 });
  }
}
