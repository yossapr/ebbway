// Old Marrow: a whale so long dead that the village hung lamps from its ribs. The bell lost its
// tongue to the sea; the clapper lies in a pool that only a falling tide opens.
import * as THREE from 'three';
import { INK, LandmarkBuilder, TideBell } from './building-kit.js';
import { Sculptor } from '../core/shape-sculptor.js';
import { PLACES } from '../world/atlas-of-places.js';
import { lerp, smoothstep } from '../core/noise-and-math.js';

export const CLAPPER_SPOT = { x: -286, z: -352 };

export class OldMarrow {
  constructor(world) {
    this.world = world;
    const place = PLACES.marrow;
    const b = new LandmarkBuilder(world, place, 21);
    const y = world.field.heightAt(place.x, place.z);
    b.within([0, y, 0], 0.62, () => sculptWhale(b, 1));
    // Cloth and lamps strung across the ribs by the people who come here on holidays.
    b.within([0, y, 0], 0.62, () => {
      for (const [z, h] of [[-16, 17], [-4, 19], [9, 17.5]]) {
        b.lightString([-11, h * 0.62, z], [11, h * 0.62, z + 2], 2.2, 11);
        b.bunting([-10, h * 0.76, z + 5], [10, h * 0.76, z + 4], 1.8, [INK.coral, 0xfff1d6, INK.gold]);
      }
      for (let k = 0; k < 2; k++) b.cyl(6 - k * 1.4, 6.5 - k * 1.4, 0.32, { at: [0, k * 0.28 - 0.04, 0], color: k ? 0xf2e5cb : 0xd9c6a4, sides: 24 });
      b.bar([0, 21, 0], [0, 7.8, 0], 0.13, { color: INK.rope });
      for (const s of [-1, 1]) for (const z of [-22, 20]) b.lampPost(s * 7, 0, z, 3.4, s > 0 ? Math.PI : 0);
    });
    b.finish(world.materials.painted, { stain: 0.4 });
    this.bell = new TideBell(world, new THREE.Vector3(place.x, y + 7.6, place.z), 2.3, 0.62);
    this.clapper = this.placeClapper();
    world.animated.push(this);
  }

  placeClapper() {
    const s = new Sculptor(8);
    s.lathe([[0.001, 0], [0.42, 0.12], [0.5, 0.42], [0.36, 0.75], [0.15, 0.95], [0.12, 2.1], [0.24, 2.3], [0.001, 2.35]], { color: INK.bone, top: 0xfffaf0, sides: 12 });
    for (const h of [0.95, 1.5]) s.ring(0.17, 0.06, { at: [0, h, 0], rot: [Math.PI / 2, 0, 0], color: INK.gold });
    s.ring(1.15, 0.05, { at: [0, 0.6, 0], rot: [Math.PI / 2, 0, 0], color: 0xffdf9a, glow: 2.4, sides: 26 });
    const mesh = s.mesh(this.world.materials.painted);
    const { x, z } = CLAPPER_SPOT;
    mesh.position.set(x, this.world.field.heightAt(x, z) + 0.35, z);
    this.world.scene.add(mesh);
    return mesh;
  }

  animate(dt, time) {
    if (!this.clapper.visible) return;
    this.clapper.rotation.set(0.5, time * 0.5, 0);
    this.clapper.position.y = this.world.field.heightAt(CLAPPER_SPOT.x, CLAPPER_SPOT.z) + 0.6 + Math.sin(time * 1.4) * 0.12;
  }
}

/** Skull, spine and ribs along z, head towards -z. `scale` 1 is about 100 m of whale. */
export function sculptWhale(b, scale) {
  const k = scale;
  const bone = { color: 0xd9c8a6, top: 0xfff6e2, mottle: 0.05 };
  const spine = (t) => new THREE.Vector3(Math.sin(t * 2.1) * 4 * k, lerp(17, 0.8, smoothstep(0.42, 1, t)) * k + Math.sin(Math.min(1, t * 1.7) * Math.PI) * 7 * k, lerp(-26, 62, t) * k);
  const solidAt = (x, y, z, r, h) => {
    const p = b.spot(x, y, z);
    b.solids.post(p.x, p.z, r, p.y - 1, p.y + h);
  };
  b.tube(Array.from({ length: 16 }, (_, i) => spine(i / 15)), (t) => (0.95 - t * 0.62) * k, { sides: 9, steps: 60, ...bone });
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const p = spine(t);
    const size = (1.75 - t * 1.25) * k;
    p.y = Math.max(p.y, size);
    b.ball(size, { at: p.toArray(), scale: [1.05, 0.95, 1.15], sides: 12, rings: 8, ...bone });
    if (t < 0.85) b.add(new THREE.ConeGeometry(size * 0.5, size * 2.3, 6), { at: [p.x, p.y + size * 1.5, p.z + size * 0.4], rot: [0.32, 0, 0], ...bone });
    for (const s of [-1, 1]) if (t > 0.55) b.bar([p.x, p.y, p.z], [p.x + s * size * 2.6, p.y - size * 0.3, p.z + size], size * 0.28, { tip: size * 0.12, ...bone });
  }
  for (let i = 0; i < 10; i++) {
    const t = 0.05 + (i / 9) * 0.5;
    const p = spine(t);
    const reach = (10.5 + Math.sin((i / 9) * Math.PI) * 4.6) * k;
    for (const s of [-1, 1]) {
      const foot = [p.x + s * reach * 0.93, -1.4 * k, p.z + 4.2 * k];
      b.tube([[p.x, p.y, p.z], [p.x + s * reach * 0.72, p.y * 1.0, p.z + 0.8 * k], [p.x + s * reach * 1.16, p.y * 0.52, p.z + 2.8 * k], foot], (u) => (0.92 - u * 0.42) * k, { sides: 9, steps: 22, ...bone });
      solidAt(foot[0], 0, foot[2], 0.8 * k, 6 * k);
    }
  }
  // The skull: a long beak, two cheek arches, and jaws half sunk in the sand.
  b.within([0, 11.5 * k, -34 * k], 0, () => {
    b.add(new THREE.SphereGeometry(6.6 * k, 24, 16), { scale: [1.05, 0.82, 1.1], ...bone });
    b.tube([[0, 0.5 * k, -4 * k], [0, 1.4 * k, -14 * k], [0, -1.6 * k, -25 * k], [0, -7.6 * k, -33 * k]], (u) => (4.2 - u * 3.1) * k, { sides: 12, steps: 18, ...bone });
    for (const s of [-1, 1]) {
      b.tube([[s * 5.8 * k, -1.5 * k, 2 * k], [s * 8.6 * k, -7 * k, -6 * k], [s * 6.4 * k, -11 * k, -18 * k], [s * 1.2 * k, -11.8 * k, -31 * k]], (u) => (1.5 - u * 0.65) * k, { sides: 9, steps: 20, ...bone });
      b.ball(2.1 * k, { at: [s * 5.6 * k, 0.6 * k, -2.6 * k], scale: [0.55, 1, 1], color: 0x3b3340 });
      b.tube([[s * 4 * k, 2.6 * k, -1 * k], [s * 7.4 * k, 3 * k, -3 * k], [s * 5 * k, 0.4 * k, -8 * k]], 0.75 * k, { sides: 8, steps: 10, ...bone });
      solidAt(s * 7.6 * k, -11 * k, -12 * k, 1.8 * k, 7 * k);
    }
    solidAt(0, -11 * k, -30 * k, 2.4 * k, 9 * k);
  });
  for (const s of [-1, 1]) {
    for (let f = 0; f < 4; f++) {
      const a = 0.5 + f * 0.2;
      b.tube([[s * 13 * k, 0.6 * k, -9 * k], [s * (17 + f * 1.4) * k, 1.6 * k, (-8 + f * 3) * k], [s * (22 + Math.sin(a) * 5) * k, 0.3 * k, (-5 + f * 5) * k]], (u) => (0.62 - u * 0.36) * k, { sides: 7, steps: 10, ...bone });
    }
  }
  b.within([Math.sin(2.1) * 4 * k, 0.8 * k, 64 * k], 0, () => {
    for (const s of [-1, 1]) b.tube([[0, 0, 0], [s * 6 * k, 0.8 * k, 4 * k], [s * 12 * k, 0.4 * k, 9 * k]], (u) => (0.8 - u * 0.5) * k, { sides: 7, steps: 10, ...bone });
  });
}
