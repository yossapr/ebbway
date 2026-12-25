// What you bump into and what you can stand on: boxes, posts and ramps in a coarse grid.
import { clamp } from '../core/noise-and-math.js';

const BUCKET = 16;

export class SolidShapes {
  constructor(field) {
    this.field = field;
    this.grid = new Map();
    this.stamp = 0;
  }

  store(shape, x, z, reach) {
    shape.seen = 0;
    for (let i = Math.floor((x - reach) / BUCKET); i <= Math.floor((x + reach) / BUCKET); i++) {
      for (let j = Math.floor((z - reach) / BUCKET); j <= Math.floor((z + reach) / BUCKET); j++) {
        const key = i * 4096 + j;
        if (!this.grid.has(key)) this.grid.set(key, []);
        this.grid.get(key).push(shape);
      }
    }
    return shape;
  }

  /** A box standing on y0, turned by `turn`; its top can be walked on. */
  box(x, y0, z, w, h, d, turn = 0) {
    const shape = { kind: 'box', x, z, hw: w / 2, hd: d / 2, y0, y1: y0 + h, c: Math.cos(turn), s: Math.sin(turn) };
    return this.store(shape, x, z, Math.hypot(w, d) / 2 + 1);
  }

  post(x, z, r, y0, y1) {
    return this.store({ kind: 'post', x, z, r, y0, y1 }, x, z, r + 1);
  }

  /** A sloping plank from a to b, `width` wide. With rails, a walker cannot stray off its side. */
  ramp(a, b, width, rails = false) {
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const length = Math.hypot(dx, dz);
    const shape = { kind: 'ramp', a, b, ux: dx / length, uz: dz / length, length, half: width / 2, rails };
    return this.store(shape, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, length / 2 + width);
  }

  around(x, z, reach, visit) {
    const mark = ++this.stamp;
    for (let i = Math.floor((x - reach) / BUCKET); i <= Math.floor((x + reach) / BUCKET); i++) {
      for (let j = Math.floor((z - reach) / BUCKET); j <= Math.floor((z + reach) / BUCKET); j++) {
        for (const shape of this.grid.get(i * 4096 + j) ?? []) {
          if (shape.seen === mark || shape.off) continue;
          shape.seen = mark;
          visit(shape);
        }
      }
    }
  }

  /** The highest thing under the feet at (x, z) that a step of `step` can reach. */
  floorAt(x, z, feet, step = 0.55) {
    let best = this.field.heightAt(x, z);
    this.around(x, z, 0.1, (o) => {
      let top;
      if (o.kind === 'box') {
        const dx = x - o.x;
        const dz = z - o.z;
        if (Math.abs(dx * o.c - dz * o.s) > o.hw || Math.abs(dx * o.s + dz * o.c) > o.hd) return;
        top = o.y1;
      } else if (o.kind === 'post') {
        if (Math.hypot(x - o.x, z - o.z) > o.r) return;
        top = o.y1;
      } else {
        const dx = x - o.a[0];
        const dz = z - o.a[2];
        const along = dx * o.ux + dz * o.uz;
        if (along < -0.3 || along > o.length + 0.3 || Math.abs(dz * o.ux - dx * o.uz) > o.half) return;
        top = o.a[1] + (o.b[1] - o.a[1]) * clamp(along / o.length, 0, 1);
      }
      if (top <= feet + step && top > best) best = top;
    });
    return best;
  }

  /** Pushes a standing body out of every solid it overlaps. Returns how far it was moved. */
  pushOut(position, radius, feet, height, step = 0.55) {
    let moved = 0;
    this.around(position.x, position.z, radius + 0.5, (o) => {
      if (o.kind === 'ramp' || o.y1 <= feet + step || o.y0 >= feet + height) return;
      const dx = position.x - o.x;
      const dz = position.z - o.z;
      if (o.kind === 'post') {
        const d = Math.hypot(dx, dz);
        const gap = o.r + radius - d;
        if (gap <= 0) return;
        const k = d > 0.001 ? gap / d : 0;
        position.x += dx * k;
        position.z += dz * k;
        moved += gap;
        return;
      }
      const lx = dx * o.c - dz * o.s;
      const lz = dx * o.s + dz * o.c;
      const px = clamp(lx, -o.hw, o.hw);
      const pz = clamp(lz, -o.hd, o.hd);
      let ox = lx - px;
      let oz = lz - pz;
      const d = Math.hypot(ox, oz);
      if (d >= radius) return;
      let push = radius - d;
      if (d > 0.0001) {
        ox /= d;
        oz /= d;
      } else if (o.hw - Math.abs(lx) < o.hd - Math.abs(lz)) {
        ox = Math.sign(lx) || 1;
        oz = 0;
        push = o.hw - Math.abs(lx) + radius;
      } else {
        ox = 0;
        oz = Math.sign(lz) || 1;
        push = o.hd - Math.abs(lz) + radius;
      }
      position.x += (ox * o.c + oz * o.s) * push;
      position.z += (-ox * o.s + oz * o.c) * push;
      moved += push;
    });
    return moved;
  }

  /** Rope rails: holds a walker who is on a railed way to its width; a jump still clears them. */
  holdToRails(position, before, feet) {
    this.around(position.x, position.z, 1, (o) => {
      if (o.kind !== 'ramp' || !o.rails) return;
      const dx = position.x - o.a[0];
      const dz = position.z - o.a[2];
      const along = dx * o.ux + dz * o.uz;
      if (along < 0.9 || along > o.length - 0.9) return;
      const top = o.a[1] + (o.b[1] - o.a[1]) * (along / o.length);
      if (Math.abs(feet - top) > 0.7) return;
      const side = dz * o.ux - dx * o.uz;
      const was = (before.z - o.a[2]) * o.ux - (before.x - o.a[0]) * o.uz;
      const edge = o.half - 0.22;
      if (Math.abs(side) <= edge || Math.abs(was) > o.half) return;
      const back = Math.sign(side) * edge - side;
      position.x -= o.uz * back;
      position.z += o.ux * back;
    });
  }

  /** How far a ray gets before a solid or the ground stops it: keeps the camera out of walls. */
  clearDistance(from, direction, distance, margin = 0.35) {
    const step = 0.5;
    for (let t = step; t <= distance; t += step) {
      const x = from.x + direction.x * t;
      const y = from.y + direction.y * t;
      const z = from.z + direction.z * t;
      if (y < this.field.heightAt(x, z) + margin) return Math.max(0.6, t - step);
      let hit = false;
      this.around(x, z, margin, (o) => {
        if (hit || o.kind === 'ramp' || y > o.y1 + margin || y < o.y0 - margin) return;
        const dx = x - o.x;
        const dz = z - o.z;
        if (o.kind === 'post') hit = o.r > 0.6 && Math.hypot(dx, dz) < o.r + margin;
        else hit = o.hw + o.hd > 1.6 && Math.abs(dx * o.c - dz * o.s) < o.hw + margin && Math.abs(dx * o.s + dz * o.c) < o.hd + margin;
      });
      if (hit) return Math.max(0.6, t - step);
    }
    return distance;
  }
}
