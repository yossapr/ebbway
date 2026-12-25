// Sculpts everything in the game out of primitives: each call adds a painted, transformed piece
// and build() welds them into one mesh, so a whole harbour town costs a single draw call.
import * as THREE from 'three';
import { noise2, seededRandom, TAU } from './noise-and-math.js';

const V = new THREE.Vector3();
const M = new THREE.Matrix4();
const M3 = new THREE.Matrix3();
const C1 = new THREE.Color();
const C2 = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** A box with chamfered edges, so corners catch the light. */
export function chamferBox(w, h, d, c = 0.06) {
  const [hx, hy, hz] = [w / 2, h / 2, d / 2];
  c = Math.min(c, hx * 0.6, hy * 0.6, hz * 0.6);
  const corner = (sx, sy, sz) => [
    [sx * hx, sy * (hy - c), sz * (hz - c)],
    [sx * (hx - c), sy * hy, sz * (hz - c)],
    [sx * (hx - c), sy * (hy - c), sz * hz],
  ];
  const out = [];
  const tri = (a, b, e) => {
    const n = [
      (b[1] - a[1]) * (e[2] - a[2]) - (b[2] - a[2]) * (e[1] - a[1]),
      (b[2] - a[2]) * (e[0] - a[0]) - (b[0] - a[0]) * (e[2] - a[2]),
      (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]),
    ];
    const facing = n[0] * (a[0] + b[0] + e[0]) + n[1] * (a[1] + b[1] + e[1]) + n[2] * (a[2] + b[2] + e[2]);
    out.push(...a, ...(facing > 0 ? b : e), ...(facing > 0 ? e : b));
  };
  const quad = (a, b, e, f) => { tri(a, b, e); tri(a, e, f); };
  const S = [-1, 1];
  for (const s of S) {
    quad(corner(s, -1, -1)[0], corner(s, 1, -1)[0], corner(s, 1, 1)[0], corner(s, -1, 1)[0]);
    quad(corner(-1, s, -1)[1], corner(1, s, -1)[1], corner(1, s, 1)[1], corner(-1, s, 1)[1]);
    quad(corner(-1, -1, s)[2], corner(1, -1, s)[2], corner(1, 1, s)[2], corner(-1, 1, s)[2]);
  }
  for (const a of S) {
    for (const b of S) {
      quad(corner(-1, a, b)[1], corner(1, a, b)[1], corner(1, a, b)[2], corner(-1, a, b)[2]);
      quad(corner(a, -1, b)[0], corner(a, 1, b)[0], corner(a, 1, b)[2], corner(a, -1, b)[2]);
      quad(corner(a, b, -1)[0], corner(a, b, 1)[0], corner(a, b, 1)[1], corner(a, b, -1)[1]);
      for (const e of S) tri(...corner(a, b, e));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

/** A rock: a sphere pushed about by noise, faceted. */
export function boulder(radius, seed = 1, detail = 2, rough = 0.35) {
  const g = new THREE.IcosahedronGeometry(radius, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    V.fromBufferAttribute(p, i);
    const n = V.clone().normalize();
    const k = 1 + rough * (noise2(n.x * 1.9 + seed * 3.7, n.y * 1.9 + n.z * 1.6 + seed) + 0.4 * noise2(n.x * 5 + seed, n.z * 5 + n.y * 4));
    p.setXYZ(i, V.x * k, V.y * k * 0.82, V.z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** A tube along points whose radius changes with t in 0..1. */
export function taperedTube(points, radiusAt, sides = 8, steps = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))));
  const n = steps || points.length * 4;
  const frames = curve.computeFrenetFrames(n, false);
  const pos = [];
  const index = [];
  for (let i = 0; i <= n; i++) {
    const c = curve.getPointAt(i / n);
    const r = radiusAt(i / n);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU;
      V.copy(frames.normals[i]).multiplyScalar(Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r).add(c);
      pos.push(V.x, V.y, V.z);
      if (i < n) {
        const a0 = i * sides + k;
        const a1 = i * sides + ((k + 1) % sides);
        index.push(a0, a1, a0 + sides, a1, a1 + sides, a0 + sides);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export class Sculptor {
  constructor(seed = 7) {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.fx = [];
    this.index = [];
    this.frame = new THREE.Matrix4();
    this.random = seededRandom(seed);
  }

  /** Runs `draw` with everything placed relative to a position, turn and scale. */
  within([x, y, z], turn, draw, scale = 1, tilt = [0, 0]) {
    const saved = this.frame.clone();
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt[0], turn, tilt[1], 'YXZ')),
      new THREE.Vector3(scale, scale, scale),
    );
    this.frame.multiply(local);
    draw(this);
    this.frame.copy(saved);
    return this;
  }

  /**
   * Adds a geometry. `color` paints it, `top` fades it to a second colour upwards, `glow` lights
   * it (0..1 at night, >1 always), `sway` lets wind move it, `mottle` varies the paint.
   */
  add(geometry, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, color = 0xffffff, top = null, glow = 0, sway = 0, mottle = 0.06, flat = false } = {}) {
    let g = geometry;
    if (flat && g.index) {
      g = g.toNonIndexed();
      g.computeVertexNormals();
    }
    const s = Array.isArray(scale) ? scale : [scale, scale, scale];
    M.compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)).premultiply(this.frame);
    M3.getNormalMatrix(M);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const base = this.positions.length / 3;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    const span = max.y - min.y || 1;
    C1.set(color);
    C2.set(top ?? color);
    const piece = 1 + (this.random() - 0.5) * mottle * 2;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) - min.y) / span;
      V.fromBufferAttribute(p, i).applyMatrix4(M);
      this.positions.push(V.x, V.y, V.z);
      const grain = piece * (1 + noise2(V.x * 0.9 + V.y * 0.7, V.z * 0.9 - V.y * 0.4) * mottle);
      this.colors.push((C1.r + (C2.r - C1.r) * t) * grain, (C1.g + (C2.g - C1.g) * t) * grain, (C1.b + (C2.b - C1.b) * t) * grain);
      V.fromBufferAttribute(n, i).applyMatrix3(M3).normalize();
      this.normals.push(V.x, V.y, V.z);
      this.fx.push(glow, sway * t * t);
    }
    const flip = M.determinant() < 0;
    const push = (a, b, c) => (flip ? this.index.push(base + a, base + c, base + b) : this.index.push(base + a, base + b, base + c));
    if (g.index) for (let i = 0; i < g.index.count; i += 3) push(g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2));
    else for (let i = 0; i < p.count; i += 3) push(i, i + 1, i + 2);
    return this;
  }

  /** Boxes, cylinders and cones stand on their base: `at` is the middle of the footprint. */
  box(w, h, d, o = {}) {
    const [x, y, z] = o.at ?? [0, 0, 0];
    const lift = o.centered ? 0 : h / 2;
    return this.add(chamferBox(w, h, d, o.chamfer ?? Math.min(w, h, d) * 0.12), { ...o, at: [x, y + lift, z] });
  }

  cyl(rTop, rBottom, h, o = {}) {
    const g = new THREE.CylinderGeometry(rTop, rBottom, h, o.sides ?? 12, o.rings ?? 1, o.open ?? false);
    if (!o.centered) g.translate(0, h / 2, 0);
    return this.add(g, o);
  }

  cone(r, h, o = {}) {
    return this.cyl(0.001, r, h, o);
  }

  ball(r, o = {}) {
    return this.add(new THREE.SphereGeometry(r, o.sides ?? 14, o.rings ?? 10), o);
  }

  ring(radius, tube, o = {}) {
    return this.add(new THREE.TorusGeometry(radius, tube, o.tubeSides ?? 8, o.sides ?? 28, o.arc ?? TAU), o);
  }

  rock(r, o = {}) {
    return this.add(boulder(r, o.seed ?? this.random() * 99, o.detail ?? 2, o.rough ?? 0.35), o);
  }

  tube(points, radius, o = {}) {
    return this.add(taperedTube(points, typeof radius === 'function' ? radius : () => radius, o.sides ?? 7, o.steps ?? 0), o);
  }

  lathe(outline, o = {}) {
    return this.add(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), o.sides ?? 20), o);
  }

  /** A straight bar from a to b: masts, railings, ropes, spars. */
  bar(a, b, r, o = {}) {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const length = from.distanceTo(to);
    const g = new THREE.CylinderGeometry(o.tip ?? r, r, length, o.sides ?? 6);
    g.translate(0, length / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, to.sub(from).normalize()));
    return this.add(g, { ...o, at: a });
  }

  /** A gabled roof ridge along z. */
  gable(w, h, d, o = {}) {
    const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return this.add(g, o);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.fx, 2));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }

  mesh(material, { cast = true, receive = true } = {}) {
    const mesh = new THREE.Mesh(this.build(), material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }
}
