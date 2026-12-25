// Shapes the ground: a tidal basin that deepens towards the Moon Gate, the islands on its rim,
// the causeways between them, and the colour of every patch of sand, mud, salt and grass.
import * as THREE from 'three';
import { clamp, fbm, lerp, noise2, profile, ridged, saturate, smoothstep } from '../core/noise-and-math.js';
import { PLACES } from './atlas-of-places.js';
import { ROADS } from './ebb-routes.js';

export const FIELD_SIZE = 1700;
export const FIELD_RES = 1025;
const CELL = FIELD_SIZE / (FIELD_RES - 1);
const HALF = FIELD_SIZE / 2;
/** Height of one step of the Saltstair. */
export const TERRACE = 3.1;

const BASIN = [[0, -15.6], [115, -15.2], [205, -10.2], [300, -6], [390, -3.6], [470, -2.3], [600, -2.0], [690, -4.5], [780, -13], [860, -26]];

/** Level ground for buildings, bells and gathering places: [x, z, radius, height]. */
const PADS = [
  [0, 424, 26, 1.8], [-34, 446, 16, 2.2], [36, 446, 16, 2.2], [0, 482, 15, 7.5], [0, 536, 17, 20],
  [-525, 120, 24, 5.2], [-470, 142, 14, 2],
  [-400, -330, 26, 1.7],
  [40, -570, 44, 3.4],
  [430, -340, 16, 0.9],
  [565, 110, 30, 0.6], [500, 96, 14, 1.8],
  [350, 425, 13, 21.5], [298, 356, 13, 2],
  [0, 0, 96, -15.2],
  [-330, 420, 26, 1.4], [-150, 300, 16, -3.6], [170, 285, 17, -3.9], [-255, -95, 24, -5.2], [235, -150, 12, -6.6],
  [120, 175, 20, -8.4], [300, 60, 16, -5.2], [-235, 130, 14, -5.6], [-215, -430, 20, -2.4], [255, -520, 20, -2.6], [480, 290, 24, -1.9],
];

const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const PAINT = {
  sand: hex(0xe6c896), sandPale: hex(0xf3e0bd), sandRose: hex(0xe9a98d), silt: hex(0xa59a86), slate: hex(0x4c5a66), abyss: hex(0x2c3d4c),
  bone: hex(0xf4ead6), mud: hex(0x8b8152), moss: hex(0x5d7a48), grass: hex(0x86ad55), grassDry: hex(0xb9b562), salt: hex(0xfaf0ea), saltPink: hex(0xf3b9bd),
  paving: hex(0xc9b79c), pavingDeep: hex(0x8c9a98), cobble: hex(0xcfa988), weed: hex(0x5f7d5a),
};
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Island weight 0..1 with a ragged, natural outline. */
function islandMask(place, x, z, wobble = 0.16) {
  const d = Math.hypot(x - place.x, z - place.z) / place.radius;
  return smoothstep(1.02, 0.5, d + fbm(x * 0.017 + 5, z * 0.017 - 3, 3) * wobble * 2);
}

function naturalHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = profile(BASIN, r + noise2(x * 0.004, z * 0.004) * 60);
  // Dunes, tidal channels and reef spines, calmer near the gate.
  const open = smoothstep(90, 240, r);
  h += fbm(x * 0.011, z * 0.011, 4) * 2.1 * open;
  const channel = Math.abs(noise2(x * 0.0052 + 11, z * 0.0052 + 4));
  h -= smoothstep(0.09, 0, channel) * 1.9 * open;
  h += smoothstep(0.78, 1, ridged(x * 0.012 + 40, z * 0.012 - 12, 3)) * 3.2 * open;

  const raise = (mask, top) => { h = lerp(h, Math.max(h, top), mask); };
  const p = PLACES;
  let m = islandMask(p.tarrow, x, z);
  const dT = Math.hypot(x - p.tarrow.x, (z - p.tarrow.z) * 1.05);
  raise(m, 2 + 19 * smoothstep(92, 14, dT) + fbm(x * 0.03, z * 0.03, 3) * 1.2);
  m = islandMask(p.choir, x, z, 0.24);
  raise(m, 1 + 5.5 * m * m + ridged(x * 0.03, z * 0.03) * 1.6);
  m = islandMask(p.marrow, x, z, 0.2);
  raise(m, 1.9 * m + fbm(x * 0.02, z * 0.02, 2) * 1.1);
  m = islandMask(p.candlewick, x, z, 0.1);
  raise(m, 1 + 4 * m);
  m = islandMask(p.kelpwood, x, z, 0.3);
  raise(m, -1.6 + fbm(x * 0.028, z * 0.028, 3) * 3.4 + m * 0.6);
  m = islandMask(p.heron, x, z, 0.26);
  raise(m, 0.4 + ridged(x * 0.024 + 9, z * 0.024, 3) * 2.6 * m);
  // The salt terraces: a hill cut into level pans.
  m = islandMask(p.saltstair, x, z, 0.08);
  const rise = 23 * smoothstep(104, 6, Math.hypot(x - p.saltstair.x, z - p.saltstair.z) + noise2(x * 0.02, z * 0.02) * 11);
  const step = rise / TERRACE;
  raise(m, 1 + (Math.floor(step) + smoothstep(0.78, 0.99, step - Math.floor(step))) * TERRACE);
  return h;
}

export class SeabedHeightfield {
  constructor() {
    const n = FIELD_RES;
    this.heights = new Float32Array(n * n);
    this.road = new Float32Array(n * n);
    this.colors = new Uint8Array(n * n * 4);
  }

  /** Generates everything, yielding now and then so the loading screen can breathe. */
  async build(onProgress) {
    const n = FIELD_RES;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) this.heights[j * n + i] = naturalHeight(i * CELL - HALF, j * CELL - HALF);
      if (j % 64 === 0) await onProgress(j / n * 0.6);
    }
    this.levelPads();
    this.layCauseways();
    await onProgress(0.7);
    this.levelPads(0.55);
    for (let j = 0; j < n; j++) {
      this.paintRow(j);
      if (j % 128 === 0) await onProgress(0.7 + j / n * 0.3);
    }
  }

  levelPads(shrink = 1) {
    for (const [px, pz, radius, y] of PADS) {
      this.stamp(px, pz, radius * 1.7, (index, d) => {
        this.heights[index] = lerp(this.heights[index], y, smoothstep(radius * 1.7 * shrink, radius * 0.85 * shrink, d));
      });
    }
  }

  stamp(x, z, radius, visit) {
    const n = FIELD_RES;
    const i0 = clamp(Math.floor((x - radius + HALF) / CELL), 0, n - 1);
    const i1 = clamp(Math.ceil((x + radius + HALF) / CELL), 0, n - 1);
    const j0 = clamp(Math.floor((z - radius + HALF) / CELL), 0, n - 1);
    const j1 = clamp(Math.ceil((z + radius + HALF) / CELL), 0, n - 1);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z);
        if (d <= radius) visit(j * n + i, d);
      }
    }
  }

  layCauseways() {
    const n = FIELD_RES;
    const nearest = new Float32Array(n * n).fill(1e9);
    const level = new Float32Array(n * n);
    const REACH = 19;
    for (const road of ROADS) {
      for (let k = 0; k < road.samples.length - 1; k++) {
        const a = road.samples[k];
        const b = road.samples[k + 1];
        const dx = b[0] - a[0];
        const dz = b[2] - a[2];
        const len2 = dx * dx + dz * dz || 1;
        this.stamp((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, REACH + 3, (index) => {
          const x = (index % n) * CELL - HALF;
          const z = Math.floor(index / n) * CELL - HALF;
          const t = saturate(((x - a[0]) * dx + (z - a[2]) * dz) / len2);
          const d = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t);
          if (d < nearest[index]) {
            nearest[index] = d;
            level[index] = lerp(a[1], b[1], t);
          }
        });
      }
    }
    for (let index = 0; index < n * n; index++) {
      const d = nearest[index];
      if (d > REACH) continue;
      const bank = smoothstep(REACH, 5.2, d);
      this.heights[index] = lerp(this.heights[index], level[index], bank);
      const worn = noise2((index % n) * 0.6, Math.floor(index / n) * 0.6) * 0.8;
      this.road[index] = smoothstep(5.4, 3.6, d + worn);
    }
  }

  paintRow(j) {
    const n = FIELD_RES;
    const z = j * CELL - HALF;
    for (let i = 0; i < n; i++) {
      const x = i * CELL - HALF;
      const index = j * n + i;
      const y = this.heights[index];
      const r = Math.hypot(x, z);
      const patch = fbm(x * 0.02 + 70, z * 0.02 + 30, 3);
      const fine = noise2(x * 0.13, z * 0.13);
      let c = mix(PAINT.sand, PAINT.sandPale, saturate(0.5 + patch * 1.3));
      c = mix(c, PAINT.silt, smoothstep(-3.5, -7.5, y) * 0.75);
      c = mix(c, PAINT.slate, smoothstep(-8, -13, y) * (0.72 + fine * 0.2));
      c = mix(c, PAINT.abyss, smoothstep(700, 800, r));
      c = mix(c, PAINT.weed, smoothstep(0.12, 0.45, fbm(x * 0.009 - 20, z * 0.009 + 60, 3)) * smoothstep(0, -2.5, y) * 0.62);
      const near = (place, spread = 1.25) => smoothstep(spread, 0.55, Math.hypot(x - place.x, z - place.z) / place.radius + patch * 0.22);
      c = mix(c, PAINT.sandRose, near(PLACES.choir, 1.5) * 0.85);
      c = mix(c, PAINT.bone, near(PLACES.marrow, 1.5) * 0.9);
      c = mix(c, mix(PAINT.mud, PAINT.moss, saturate(0.5 + fine)), near(PLACES.kelpwood, 1.4) * 0.92);
      c = mix(c, mix(PAINT.salt, PAINT.saltPink, saturate(patch * 2.4)), near(PLACES.saltstair, 1.1) * 0.95);
      const green = near(PLACES.tarrow, 1.05) * smoothstep(1.9, 4, y + fine) + near(PLACES.candlewick, 1.15) * smoothstep(1.6, 3, y + fine) * 0.9;
      c = mix(c, mix(PAINT.grass, PAINT.grassDry, saturate(0.45 + patch * 1.6)), saturate(green));
      const quay = smoothstep(34, 26, Math.hypot(x, z - 424)) + smoothstep(20, 13, Math.hypot(x, z - 482)) + smoothstep(22, 15, Math.hypot(x, z - 536));
      c = mix(c, PAINT.cobble, saturate(quay) * 0.9);
      c = mix(c, y > -2.8 ? PAINT.paving : PAINT.pavingDeep, this.road[index] * 0.85);
      const shade = 0.95 + fine * 0.07;
      for (let k = 0; k < 3; k++) this.colors[index * 4 + k] = clamp(c[k] * shade, 0, 1) * 255;
      this.colors[index * 4 + 3] = this.road[index] * 255;
    }
  }

  /** Ground height by bilinear lookup. */
  heightAt(x, z) {
    const n = FIELD_RES;
    const fx = clamp((x + HALF) / CELL, 0, n - 1.001);
    const fz = clamp((z + HALF) / CELL, 0, n - 1.001);
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const u = fx - i;
    const v = fz - j;
    const k = j * n + i;
    const h = this.heights;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n] * (1 - u) + h[k + n + 1] * u) * v;
  }

  normalAt(x, z, out, reach = 1.6) {
    const dx = this.heightAt(x - reach, z) - this.heightAt(x + reach, z);
    const dz = this.heightAt(x, z - reach) - this.heightAt(x, z + reach);
    return out.set(dx, reach * 2, dz).normalize();
  }

  slopeAt(x, z) {
    const dx = this.heightAt(x + 1.5, z) - this.heightAt(x - 1.5, z);
    const dz = this.heightAt(x, z + 1.5) - this.heightAt(x, z - 1.5);
    return Math.hypot(dx, dz) / 3;
  }

  cellAt(x, z) {
    const i = clamp(Math.round((x + HALF) / CELL), 0, FIELD_RES - 1);
    const j = clamp(Math.round((z + HALF) / CELL), 0, FIELD_RES - 1);
    return j * FIELD_RES + i;
  }

  roadAt(x, z) {
    return this.road[this.cellAt(x, z)];
  }

  /** Height as a float texture: the sea shader reads it to know how deep it is. */
  makeHeightTexture() {
    const half = new Uint16Array(this.heights.length);
    for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(this.heights[i]);
    const texture = new THREE.DataTexture(half, FIELD_RES, FIELD_RES, THREE.RedFormat, THREE.HalfFloatType);
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }

  makeColorTexture() {
    const texture = new THREE.DataTexture(this.colors, FIELD_RES, FIELD_RES, THREE.RGBAFormat);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }
}
