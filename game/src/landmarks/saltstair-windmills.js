// Saltstair: a hill cut into mirrors. Each pan dries at its own pace and turns its own colour,
// and the mills on the top lift the sea up to the first one, a bucket at a time.
import * as THREE from 'three';
import { INK, LandmarkBuilder } from './building-kit.js';
import { Sculptor } from '../core/shape-sculptor.js';
import { PLACES } from '../world/atlas-of-places.js';
import { seededRandom, TAU } from '../core/noise-and-math.js';
import { TERRACE } from '../world/seabed-heightfield.js';

const PAN_COLORS = [0xf7a8b8, 0x7fd6d0, 0xfff3ec, 0xf28f9c, 0xa8e0d8, 0xffd3c2, 0xd98fc0];

export class SaltstairMills {
  constructor(world) {
    this.world = world;
    const place = PLACES.saltstair;
    const b = new LandmarkBuilder(world, place, 63);
    const ground = (x, z) => world.field.heightAt(place.x + x, place.z + z);
    this.wheels = [];
    this.keepClear = [[0, 0, 8], [-39, 22, 6.5], [33, 30, 6.5], [42, -26, 6], [-54, -58, 6], [-66, -46, 6], [-48, -74, 7]].map(([x, z, r]) => [place.x + x, place.z + z, r]);
    this.raiseMill(b, 0, ground(0, 0), 0, 1.35, INK.coral, 2.55);
    this.raiseMill(b, -39, ground(-39, 22), 22, 0.95, INK.teal, 2.2);
    this.raiseMill(b, 33, ground(33, 30), 30, 0.95, INK.gold, 2.9);
    this.raiseMill(b, 42, ground(42, -26), -26, 0.85, INK.plum, 2.5);
    b.house(-54, ground(-54, -58), -58, 0.7, { w: 5, d: 6, floors: 1, wall: 0xfff6ee, roof: INK.coral });
    b.house(-66, ground(-66, -46), -46, 0.9, { w: 4.6, d: 5, floors: 1, wall: 0xfff6ee, roof: INK.teal });
    const r = b.random;
    for (let i = 0; i < 46; i++) {
      const a = r() * TAU;
      const d = r.range(18, 92);
      const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
      const y = ground(x, z);
      if (y < 0.8 || world.field.slopeAt(place.x + x, place.z + z) > 0.16) continue;
      const s = r.range(0.7, 1.9);
      b.add(new THREE.ConeGeometry(s, s * 1.2, 12), { at: [x, y + s * 0.55, z], color: 0xf1dcd8, top: 0xffffff, mottle: 0.02 });
    }
    this.start = b.spot(-48, 0, -74);
    for (const s of [-1, 1]) {
      const [x, z] = [-48 + s * 4.5, -74 - s * 2];
      b.cyl(0.18, 0.24, 7, { at: [x, ground(x, z), z], color: INK.timberDark, sides: 6 });
    }
    const y0 = ground(-48, -74);
    b.box(9.6, 1.5, 0.2, { at: [-48, y0 + 5.2, -74], rot: [0, 0.42, 0], color: INK.coral });
    b.bunting([-52.5, y0 + 6.8, -72], [-43.5, y0 + 6.8, -76], 0.9);
    b.finish(world.materials.painted, { stain: 0.6 });
    this.fillPans(place);
    world.animated.push(this);
  }

  raiseMill(b, x, y, z, k, color, facing) {
    b.within([x, y, z], 0, () => {
      b.cyl(3.0 * k, 4.6 * k, 13 * k, { at: [0, -0.4, 0], color: 0xf6e6d6, top: 0xfffaf2, sides: 14, mottle: 0.03 });
      b.cyl(4.7 * k, 5.1 * k, 1.6 * k, { at: [0, -0.8, 0], color: INK.stone, sides: 14, solid: true });
      const p = b.spot(0, 0, 0);
      b.solids.post(p.x, p.z, 4.4 * k, p.y, p.y + 14 * k);
      b.lathe([[3.7 * k, 0], [3.0 * k, 1.7 * k], [1.4 * k, 3.6 * k], [0.05, 4.8 * k]], { at: [0, 12.4 * k, 0], color, top: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.3).getHex(), sides: 14 });
      for (let i = 0; i < 5; i++) b.within([0, 0, 0], i * 1.26 + 0.4, () => b.box(0.9 * k, 1.5 * k, 0.4, { at: [0, (3 + (i % 3) * 3) * k, (4.35 - (i % 3) * 0.36) * k], color: INK.window, glow: 0.8 }));
      b.within([0, 0, 0], facing, () => {
        b.box(1.5 * k, 2.6 * k, 0.5, { at: [0, 0.6 * k, 4.4 * k], color });
        b.bar([0, 13.6 * k, 0], [0, 13.6 * k, 4.9 * k], 0.4 * k, { color: INK.timberDark, sides: 8 });
      });
    }, 1);
    const s = new Sculptor(16 + this.wheels.length);
    s.ball(0.75 * k, { color: INK.gold });
    for (let i = 0; i < 6; i++) {
      s.within([0, 0, 0], 0, () => {
        const a = (i / 6) * TAU;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        s.bar([0, 0, 0], [c * 11 * k, d * 11 * k, 0], 0.15 * k, { color: INK.timber });
        const pos = [c * 2.4 * k, d * 2.4 * k, 0.05, c * 10.6 * k, d * 10.6 * k, 0.05, (c * 9.6 - d * 4.6) * k, (d * 9.6 + c * 4.6) * k, -0.9 * k, (c * 3 - d * 1.8) * k, (d * 3 + c * 1.8) * k, -0.4 * k];
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        g.computeVertexNormals();
        s.add(g, { color: i % 2 ? 0xfff4e2 : color, top: i % 2 ? 0xfffaf0 : color, mottle: 0.04 });
      });
    }
    const wheel = s.mesh(this.world.materials.cloth);
    const place = PLACES.saltstair;
    const hub = 5.1 * k;
    wheel.position.set(place.x + x + Math.sin(facing) * hub, y + 13.6 * k, place.z + z + Math.cos(facing) * hub);
    wheel.rotation.order = 'YXZ';
    wheel.rotation.y = facing;
    this.world.scene.add(wheel);
    this.wheels.push(wheel);
  }

  /** Mirror-still brine on every level step of the hill, each pan inside its own low wall. */
  fillPans(place) {
    const s = new Sculptor(17);
    const rnd = seededRandom(61);
    const field = this.world.field;
    const heightAt = (a, r) => field.heightAt(place.x + Math.sin(a) * r, place.z + Math.cos(a) * r);
    const blocked = (x, z) => field.roadAt(x, z) > 0 || this.keepClear.some(([kx, kz, kr]) => Math.hypot(kx - x, kz - z) < kr);
    let color = 0;
    for (let level = 1; level < 9; level++) {
      const y = 1 + level * TERRACE;
      // Walk round the hill at this level; each stretch of flat ground becomes a pan.
      for (let a = rnd(); a < TAU + 0.4; ) {
        const middle = 96 - level * 10;
        const sweep = (5 + rnd() * 7) / Math.max(16, middle);
        const columns = [];
        const n = 7;
        for (let k = 0; k <= n; k++) {
          const t = a + (k / n) * sweep;
          let outer = 0;
          let inner = 0;
          for (let r = 104; r > 10; r -= 0.6) {
            const flat = Math.abs(heightAt(t, r) - y) < 0.2;
            if (flat && !outer) outer = r;
            if (flat) inner = r;
            else if (outer && inner) break;
          }
          const squeeze = 0.5 + 0.35 * Math.sin((k / n) * Math.PI) ** 0.5;
          const mid = (outer + inner) / 2;
          columns.push([t, mid + (outer - inner) * 0.5 * squeeze - 0.35, mid - (outer - inner) * 0.5 * squeeze + 0.35]);
        }
        const at = (t, r) => [place.x + Math.sin(t) * r, place.z + Math.cos(t) * r];
        const good = columns.every(([t, o, i]) => o - i > 1.7 && !blocked(...at(t, o)) && !blocked(...at(t, i)));
        a += sweep + 1.1 / Math.max(16, middle);
        if (!good) continue;
        const pos = [];
        const index = [];
        columns.forEach(([t, o, i], k) => {
          const [ox, oz] = at(t, o);
          const [ix, iz] = at(t, i);
          pos.push(ox, y + 0.2, oz, ix, y + 0.2, iz);
          if (k < n) index.push(k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 1, k * 2 + 2, k * 2 + 3);
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(index);
        this.world.brine.push({ geometry: g, color: PAN_COLORS[color++ % PAN_COLORS.length] });
        const rim = [...columns.map(([t, o]) => at(t, o)), ...[...columns].reverse().map(([t, , i]) => at(t, i))];
        rim.push(rim[0], rim[1]);
        s.tube(rim.map(([x, z]) => new THREE.Vector3(x, y + 0.14, z)), 0.23, { color: 0xecd6cd, top: 0xffffff, sides: 5, steps: 44 });
      }
    }
    this.world.scene.add(s.mesh(this.world.materials.painted, { cast: false }));
  }

  animate(dt) {
    const wind = 0.5 + this.world.windStrength() * 0.7;
    this.wheels.forEach((wheel, i) => { wheel.rotation.z -= dt * wind * (0.75 + i * 0.08); });
  }
}
