// Seeded randomness, smooth noise and the small maths every other file leans on.

export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const saturate = (v) => clamp(v, 0, 1);
export const smoothstep = (lo, hi, v) => {
  const t = saturate((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent approach: move `a` towards `b`, closing the gap by `rate` per second. */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const wrapAngle = (a) => {
  a = (a + Math.PI) % TAU;
  return a < 0 ? a + Math.PI : a - Math.PI;
};
export const dampAngle = (a, b, rate, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-rate * dt));

/** Small fast generator (mulberry32): the same seed always grows the same seabed. */
export function seededRandom(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.sign = () => (next() < 0.5 ? -1 : 1);
  return next;
}

const PERM = new Uint8Array(512);
{
  const rnd = seededRandom(90210);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [base[i], base[j]] = [base[j], base[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = base[i & 255];
}
const GRAD_X = [1, -1, 1, -1, 1.414, -1.414, 0, 0];
const GRAD_Y = [1, 1, -1, -1, 0, 0, 1.414, -1.414];

/** Gradient noise in about -1..1. */
export function noise2(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const X = xi & 255;
  const Y = yi & 255;
  const g = (ix, iy, dx, dy) => {
    const h = PERM[PERM[ix & 255] + (iy & 255)] & 7;
    return GRAD_X[h] * dx + GRAD_Y[h] * dy;
  };
  const a = g(X, Y, fx, fy);
  const b = g(X + 1, Y, fx - 1, fy);
  const c = g(X, Y + 1, fx, fy - 1);
  const d = g(X + 1, Y + 1, fx - 1, fy - 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

export function fbm(x, y, octaves = 4, gain = 0.5) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x, y) * amp;
    norm += amp;
    amp *= gain;
    x = x * 2.03 + 17.1;
    y = y * 2.03 - 9.7;
  }
  return sum / norm;
}

/** Sharp-crested noise for reefs and rock spines, 0..1. */
export function ridged(x, y, octaves = 3) {
  let sum = 0;
  let amp = 0.6;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise2(x, y));
    sum += n * n * amp;
    amp *= 0.5;
    x = x * 2.1 + 3.3;
    y = y * 2.1 + 7.9;
  }
  return saturate(sum);
}

/** Interpolates a sorted list of [input, output] pairs with smooth easing between them. */
export function profile(points, v) {
  if (v <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (v <= points[i][0]) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      return lerp(y0, y1, smoothstep(x0, x1, v));
    }
  }
  return points[points.length - 1][1];
}

/** Catmull-Rom through 2D points, resampled about every `step` metres. */
export function smoothPath(points, step = 4) {
  const out = [];
  const at = (i) => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const q = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      out.push([q(p0[0], p1[0], p2[0], p3[0]), q(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push([...points[points.length - 1]]);
  return out;
}
