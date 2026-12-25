// The Coral Choir: pipes, fans and tables of living coral that sing when the wind crosses them.
// Four great shells around the bell each hold one note of its waking song.
import * as THREE from 'three';
import { INK, LandmarkBuilder, TideBell } from './building-kit.js';
import { Sculptor } from '../core/shape-sculptor.js';
import { PLACES } from '../world/atlas-of-places.js';
import { damp, TAU } from '../core/noise-and-math.js';

const REEF = [0xff5f7e, 0xff8a5c, 0xffb347, 0xe0559b, 0x9a5fd0, 0xff7fa8, 0x4fc3b4, 0xf7e08a];
export const SHELL_TONES = [
  { name: 'low', color: 0x5b6fd6, note: 0 },
  { name: 'warm', color: 0x3fb6a4, note: 1 },
  { name: 'bright', color: 0xf5b33f, note: 2 },
  { name: 'high', color: 0xf0628a, note: 3 },
];

export class CoralChoir {
  constructor(world) {
    this.world = world;
    const place = PLACES.choir;
    const b = new LandmarkBuilder(world, place, 33);
    const ground = (x, z) => world.field.heightAt(place.x + x, place.z + z);
    const r = b.random;
    // Organ pipes: the tall skyline of the Choir, kept clear of the bell court and the road in.
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * TAU + r.range(-0.1, 0.1);
      const d = r.range(31, 74);
      const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
      if (x > 26 && Math.abs(z - 20) < 13) continue;
      organPipes(b, x, ground(x, z) - 0.6, z, r.range(9, 25) * (1 - d / 190), REEF[i % 6]);
    }
    for (let i = 0; i < 22; i++) {
      const a = r() * TAU;
      const d = r.range(24, 92);
      const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
      if (x > 22 && Math.abs(z - 20) < 11) continue;
      const y = ground(x, z) - 0.3;
      if (i % 3 === 0) seaFan(b, x, y, z, r.range(6, 13), REEF[(i * 3) % 8], r() * 3);
      else if (i % 3 === 1) tableCoral(b, x, y, z, r.range(2.4, 5.6), REEF[(i * 5) % 8]);
      else brainCoral(b, x, y, z, r.range(1.6, 4.2), REEF[(i * 7) % 8]);
    }
    this.sculptBellArch(b, ground);
    b.finish(world.materials.painted, { stain: 0.35 });
    const y = ground(0, 0);
    this.bell = new TideBell(world, new THREE.Vector3(place.x, y + 7.4, place.z), 2.1, Math.PI / 2);
    this.shells = SHELL_TONES.map((tone, i) => this.placeSingingShell(tone, i));
    world.animated.push(this);
  }

  /** Two corals that grew towards each other and met over the bell. */
  sculptBellArch(b, ground) {
    const y = ground(0, 0);
    for (const s of [-1, 1]) {
      b.tube([[0, y - 1, s * 9], [0.4, y + 5, s * 9.4], [-0.3, y + 9.5, s * 6.6], [0, y + 11.6, s * 2.2], [0, y + 11.9, 0]], (t) => 1.5 - t * 0.85, { color: 0xc93f6c, top: 0xffa0a8, sides: 10, steps: 30 });
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        b.tube([[0, y + 3 + t * 8, s * (9.4 - t * t * 6)], [b.random.range(-1.6, 1.6), y + 4.6 + t * 8.6, s * (10.4 - t * 6.5)], [b.random.range(-2.6, 2.6), y + 6.4 + t * 9, s * (10.8 - t * 7)]], (u) => 0.34 * (1 - u * 0.55), { color: 0xe0557f, top: 0xffc7b5, sides: 6, steps: 8 });
      }
      const p = b.spot(0, y, s * 9);
      b.solids.post(p.x, p.z, 1.5, y - 1, y + 8);
    }
    b.bar([0, y + 11.6, 0], [0, y + 7.6, 0], 0.13, { color: INK.rope });
    for (let k = 0; k < 2; k++) b.cyl(6 - k * 1.6, 6.6 - k * 1.6, 0.34, { at: [0, y - 0.05 + k * 0.3, 0], color: k ? 0xf6d9c4 : 0xe9b7a4, sides: 26 });
  }

  placeSingingShell(tone, i) {
    const place = PLACES.choir;
    const a = (i / 4) * TAU + 0.6;
    const [x, z] = [place.x + Math.sin(a) * 14, place.z + Math.cos(a) * 14];
    const y = this.world.field.heightAt(x, z);
    const size = 1.9 - i * 0.24;
    const s = new Sculptor(90 + i);
    spiralShell(s, size, tone.color);
    const mesh = s.mesh(this.world.materials.painted);
    mesh.position.set(x, y + size * 0.62, z);
    mesh.rotation.set(0, a + Math.PI, 0);
    this.world.scene.add(mesh);
    this.world.solids.post(x, z, size * 0.85, y - 1, y + size * 1.7);
    const g = new Sculptor(1);
    g.add(new THREE.SphereGeometry(size * 0.5, 16, 12), { color: tone.color, glow: 3.2, mottle: 0 });
    const light = g.mesh(this.world.materials.painted, { cast: false });
    light.position.copy(mesh.position).add(new THREE.Vector3(0, size * 1.5, 0));
    light.scale.setScalar(0.001);
    this.world.scene.add(light);
    return { ...tone, mesh, light, position: new THREE.Vector3(x, y, z), pulse: 0 };
  }

  sing(index) {
    this.shells[index].pulse = 1;
  }

  animate(dt, time) {
    for (const shell of this.shells) {
      shell.pulse = damp(shell.pulse, 0, 1.6, dt);
      shell.mesh.scale.setScalar(1 + shell.pulse * 0.13);
      shell.light.scale.setScalar(0.001 + shell.pulse * 0.9);
      shell.light.position.y += Math.sin(time * 2) * 0.0005;
    }
  }
}

/** A rising whorl: used for the singing shells and the Listening Shells. */
export function spiralShell(b, size, color) {
  const points = [];
  for (let i = 0; i <= 44; i++) {
    const t = i / 44;
    const a = t * TAU * 2.6;
    const r = size * (0.05 + (1 - t) ** 1.25 * 0.72);
    points.push(new THREE.Vector3(Math.cos(a) * r, size * (t ** 0.8 * 1.5 - 0.55), Math.sin(a) * r));
  }
  const pale = new THREE.Color(color).lerp(new THREE.Color(0xfff3e0), 0.62).getHex();
  b.tube(points, (t) => size * (0.045 + (1 - t) ** 1.1 * 0.46), { color, top: pale, sides: 14, steps: 90, mottle: 0.09 });
  const mouth = points[0];
  b.add(new THREE.SphereGeometry(size * 0.46, 16, 12), { at: [mouth.x, mouth.y, mouth.z - size * 0.1], scale: [0.92, 0.92, 0.5], color: 0xffe3cf });
  for (let i = 4; i < 26; i += 3) b.cone(size * 0.08, size * 0.24, { at: [points[i].x * 1.42, points[i].y + size * 0.2, points[i].z * 1.42], color: pale, sides: 6 });
}

export function organPipes(b, x, y, z, height, color) {
  const pale = new THREE.Color(color).lerp(new THREE.Color(0xfff0d8), 0.55).getHex();
  const n = 9;
  b.within([x, y, z], b.random() * 6, () => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      const d = Math.sqrt(i / n) * height * 0.17;
      const h = height * (1 - (i / n) * 0.62) * b.random.range(0.86, 1.08);
      const r = height * 0.045 * b.random.range(0.85, 1.25);
      const [px, pz] = [Math.cos(a) * d, Math.sin(a) * d];
      const lean = 0.16;
      b.lathe([[r * 1.35, 0], [r * 0.95, h * 0.2], [r * 0.9, h * 0.6], [r * 1.1, h * 0.93], [r * 1.3, h], [r * 0.95, h * 1.005], [r * 0.72, h * 0.94], [r * 0.6, h * 0.8]], { at: [px, 0, pz], rot: [pz * lean / (height * 0.17), 0, -px * lean / (height * 0.17)], color: new THREE.Color(color).multiplyScalar(0.7).getHex(), top: pale, sides: 11, mottle: 0.1 });
      for (let k = 1; k < 6; k++) b.ring(r * 1.0, r * 0.12, { at: [px * (1 + k * 0.05), h * k / 6.4, pz * (1 + k * 0.05)], rot: [Math.PI / 2, 0, 0], color: new THREE.Color(color).multiplyScalar(0.85 + k * 0.03).getHex(), sides: 11, tubeSides: 5 });
    }
    const p = b.spot(0, 0, 0);
    b.solids.post(p.x, p.z, height * 0.2, p.y, p.y + height * 0.7);
  });
}

export function seaFan(b, x, y, z, height, color, turn) {
  const pale = new THREE.Color(color).lerp(new THREE.Color(0xffe9d0), 0.4).getHex();
  b.within([x, y, z], turn, () => {
    const branch = (px, py, angle, length, thick, depth) => {
      const ex = px + Math.sin(angle) * length;
      const ey = py + Math.cos(angle) * length;
      const bend = b.random.range(-0.12, 0.12) * length;
      b.tube([[px, py, 0], [(px + ex) / 2 + bend, (py + ey) / 2, b.random.range(-0.1, 0.1) * length], [ex, ey, 0]], (t) => thick * (1 - t * 0.38), { color, top: pale, sides: depth > 2 ? 6 : 4, steps: 3, sway: depth < 3 ? 0.05 : 0 });
      if (depth === 0) return;
      const fork = depth > 3 ? 3 : 2;
      for (let i = 0; i < fork; i++) branch(ex, ey, angle + (i - (fork - 1) / 2) * b.random.range(0.42, 0.62), length * b.random.range(0.68, 0.82), thick * 0.62, depth - 1);
    };
    branch(0, 0, 0, height * 0.28, height * 0.036, 5);
  });
}

export function tableCoral(b, x, y, z, radius, color) {
  const h = radius * b.random.range(0.6, 1.1);
  const pale = new THREE.Color(color).lerp(new THREE.Color(0xfff2dd), 0.5).getHex();
  b.within([x, y, z], b.random() * 6, () => {
    b.lathe([[radius * 0.34, 0], [radius * 0.17, h * 0.4], [radius * 0.3, h * 0.78], [radius * 0.96, h], [radius, h * 1.05], [radius * 0.5, h * 1.08], [0.001, h * 1.05]], { color: new THREE.Color(color).multiplyScalar(0.6).getHex(), top: pale, sides: 15, scale: [1, 1, 0.84] });
    for (let i = 0; i < 26; i++) {
      const a = b.random() * TAU;
      const d = Math.sqrt(b.random()) * radius * 0.9;
      b.cone(0.13 + radius * 0.02, 0.34 + b.random() * 0.4, { at: [Math.cos(a) * d, h * 1.03, Math.sin(a) * d * 0.84], color, top: 0xfff0dc, sides: 5 });
    }
    const p = b.spot(0, 0, 0);
    b.solids.post(p.x, p.z, radius * 0.82, p.y + h * 0.75, p.y + h * 1.06);
    b.solids.post(p.x, p.z, radius * 0.24, p.y, p.y + h);
  });
}

export function brainCoral(b, x, y, z, radius, color) {
  const g = new THREE.SphereGeometry(radius, 40, 22, 0, TAU, 0, Math.PI * 0.56);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
    const fold = Math.sin(Math.atan2(pz, px) * 7 + Math.sin(py / radius * 9) * 2.1) * 0.05;
    p.setXYZ(i, px * (1 + fold), py * (0.72 + fold), pz * (1 + fold));
  }
  g.computeVertexNormals();
  b.add(g, { at: [x, y, z], color: new THREE.Color(color).multiplyScalar(0.62).getHex(), top: new THREE.Color(color).lerp(new THREE.Color(0xfff0d0), 0.25).getHex(), mottle: 0.1 });
  const q = b.spot(x, y, z);
  b.solids.post(q.x, q.z, radius * 0.9, q.y - 1, q.y + radius * 0.5);
}
