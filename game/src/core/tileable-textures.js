// Seamless textures made at start-up: sand ripples, sea waves and a cloud noise. No image files.
import * as THREE from 'three';
import { seededRandom, lerp, TAU } from './noise-and-math.js';

/** Gradient noise that repeats every `period` cells. */
function periodicNoise(seed) {
  const rnd = seededRandom(seed);
  const angles = new Float32Array(4096).map(() => rnd() * TAU);
  return (x, y, period) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const g = (i, j, dx, dy) => {
      const a = angles[((((i % period) + period) % period) * 57 + (((j % period) + period) % period) * 131 + period * 7) & 4095];
      return Math.cos(a) * dx + Math.sin(a) * dy;
    };
    return lerp(lerp(g(xi, yi, fx, fy), g(xi + 1, yi, fx - 1, fy), u), lerp(g(xi, yi + 1, fx, fy - 1), g(xi + 1, yi + 1, fx - 1, fy - 1), u), v);
  };
}

function finish(data, size, renderer) {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  texture.needsUpdate = true;
  return texture;
}

/** Packs a height function into normal.x, normal.z, height and a spare noise. */
function normalTexture(size, bump, height, spare, renderer) {
  const h = new Float32Array(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) h[j * size + i] = height(i / size, j / size);
  const data = new Uint8Array(size * size * 4);
  const at = (i, j) => h[((j + size) % size) * size + ((i + size) % size)];
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4;
      data[k] = 128 + Math.max(-127, Math.min(127, (at(i - 1, j) - at(i + 1, j)) * bump * 127));
      data[k + 1] = 128 + Math.max(-127, Math.min(127, (at(i, j - 1) - at(i, j + 1)) * bump * 127));
      data[k + 2] = Math.max(0, Math.min(255, 128 + at(i, j) * 120));
      data[k + 3] = Math.max(0, Math.min(255, 128 + spare(i / size, j / size) * 180));
    }
  }
  return finish(data, size, renderer);
}

export function makeSandRipples(renderer) {
  const n = periodicNoise(11);
  const ripple = (u, v) => {
    const bend = n(u * 3, v * 3, 3) * 0.55 + n(u * 7, v * 7, 7) * 0.16;
    const crest = Math.sin((v * 13 + bend * 2.2) * TAU);
    return Math.pow(0.5 + 0.5 * crest, 1.6) * 0.9 - 0.4 + n(u * 40, v * 40, 40) * 0.25;
  };
  return normalTexture(512, 3.2, ripple, (u, v) => n(u * 5, v * 5, 5) + 0.5 * n(u * 11, v * 11, 11), renderer);
}

export function makeSeaWaves(renderer) {
  const n = periodicNoise(23);
  const swell = (u, v) => {
    let sum = 0;
    let amp = 0.6;
    for (const p of [5, 11, 23, 47]) {
      sum += (1 - Math.abs(n(u * p + sum * 0.3, v * p, p)) * 2.2) * amp;
      amp *= 0.5;
    }
    return sum - 0.6;
  };
  return normalTexture(512, 4.5, swell, (u, v) => n(u * 8, v * 8, 8), renderer);
}

/** R: billowing clouds, G: finer detail, B: broad patches, A: fine grain. */
export function makeCloudNoise(renderer) {
  const n = periodicNoise(37);
  const size = 512;
  const data = new Uint8Array(size * size * 4);
  const octaves = (u, v, first, count) => {
    let sum = 0;
    let amp = 0.55;
    for (let o = 0, p = first; o < count; o++, p *= 2) {
      sum += n(u * p, v * p, p) * amp;
      amp *= 0.52;
    }
    return sum;
  };
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size;
      const v = j / size;
      const k = (j * size + i) * 4;
      const put = (o, value) => { data[k + o] = Math.max(0, Math.min(255, 128 + value * 200)); };
      put(0, octaves(u, v, 4, 6));
      put(1, octaves(u, v, 13, 4));
      put(2, octaves(u, v, 2, 3));
      put(3, octaves(u, v, 64, 2));
    }
  }
  return finish(data, size, renderer);
}
