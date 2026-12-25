// Covers the ground with small life: grass on the islands, seagrass, corals, shells, starfish,
// urchins, driftwood and rocks, planted by depth and by place, and drawn only near the player.
import * as THREE from 'three';
import { Sculptor } from '../core/shape-sculptor.js';
import { fbm, noise2, seededRandom, TAU } from '../core/noise-and-math.js';
import { PLACES } from './atlas-of-places.js';
import { MAIN_ONLY_LAYER } from './tidal-sea.js';

const CELL = 85;

function bladeTuft(seed, blades, height, spread, low, high) {
  const s = new Sculptor(seed);
  for (let i = 0; i < blades; i++) {
    const a = s.random() * TAU;
    const d = s.random() * spread;
    const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
    const h = height * (0.6 + s.random() * 0.6);
    const [lx, lz] = [Math.cos(a) * h * 0.32, Math.sin(a) * h * 0.32];
    const w = 0.05 + height * 0.035;
    const [px, pz] = [-Math.sin(a) * w, Math.cos(a) * w];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x - px, 0, z - pz, x + px, 0, z + pz, x + lx * 0.35 - px * 0.7, h * 0.62, z + lz * 0.35 - pz * 0.7, x + lx * 0.35 + px * 0.7, h * 0.62, z + lz * 0.35 + pz * 0.7, x + lx, h, z + lz], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(5).fill([0, 1, 0]).flat(), 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    s.add(g, { color: low, top: high, sway: 0.13 * height, mottle: 0.16 });
  }
  return s.build();
}

const SPECIES = {
  meadow: { make: (i) => bladeTuft(300 + i, 46, 0.55, 1.75, 0x6c8f3e, [0xc6cf6a, 0xa8c45c, 0xd9d07a][i]), size: [0.8, 1.5], reach: 120, leaf: true },
  seagrass: { make: (i) => bladeTuft(310 + i, 26, 1.25, 1.15, 0x3f6f56, [0x7fb37a, 0x5fa58c, 0x9cbf68][i]), size: [0.7, 1.5], reach: 150, leaf: true },
  flowers: { make: (i) => { const s = new Sculptor(320 + i); const c = [0xf58aa0, 0xffd66b, 0xfff6e8][i]; for (let k = 0; k < 7; k++) { const [x, z, h] = [s.random.range(-0.6, 0.6), s.random.range(-0.6, 0.6), s.random.range(0.35, 0.7)]; s.bar([x, 0, z], [x, h, z], 0.015, { color: 0x6f8f4a, sides: 3, sway: 0.06 }); s.ball(0.085, { at: [x, h, z], scale: [1, 0.55, 1], color: c, sides: 6, rings: 4, sway: 0 }); } return s.build(); }, size: [0.8, 1.4], reach: 90 },
  pebble: { make: (i) => { const s = new Sculptor(330 + i); for (let k = 0; k < 5; k++) s.rock(s.random.range(0.12, 0.42), { at: [s.random.range(-1, 1), 0.02, s.random.range(-1, 1)], color: [0x8d7d72, 0xa99a86, 0x6f7678][i], top: 0xd9cab2, detail: 1, flat: true }); return s.build(); }, size: [0.7, 1.8], reach: 110 },
  boulder: { make: (i) => { const s = new Sculptor(340 + i); s.rock(1.6, { color: [0x6b5f5a, 0x7b6a5e, 0x596468][i], top: 0xc4ae93, detail: 2, flat: true }); s.rock(0.9, { at: [1.6, -0.1, 0.6], color: 0x6b625c, top: 0xb7a48c, detail: 1, flat: true }); for (let k = 0; k < 9; k++) s.cone(0.09, 0.13, { at: [s.random.range(-1, 1), 1.0, s.random.range(-1, 1)], color: 0xf3e7d2, sides: 5 }); return s.build(); }, size: [0.6, 2.4], reach: 420, solid: 1.35, cast: true },
  staghorn: { make: (i) => { const s = new Sculptor(350 + i); const c = [0xff7a5e, 0xf25f94, 0xffb04a][i]; for (let k = 0; k < 11; k++) { const a = s.random() * TAU; const q = s.random.range(0.3, 0.95); const top = [Math.cos(a) * q, s.random.range(0.8, 1.7), Math.sin(a) * q]; s.tube([[0, 0, 0], [top[0] * 0.55, top[1] * 0.45, top[2] * 0.55], top], (t) => 0.12 - t * 0.05, { color: c, top: 0xffe6cc, sides: 5, steps: 4 }); s.bar([top[0] * 0.6, top[1] * 0.55, top[2] * 0.6], [top[0] * 0.5 + 0.3, top[1] * 0.95, top[2] * 0.9], 0.06, { color: c, top: 0xffe6cc, sides: 5 }); } return s.build(); }, size: [0.8, 2.2], reach: 230, cast: true },
  tubes: { make: (i) => { const s = new Sculptor(360 + i); const c = [0x9a63cf, 0x3fb3a6, 0xf0d25c][i]; for (let k = 0; k < 7; k++) { const h = s.random.range(0.7, 2.1); s.lathe([[0.15, 0], [0.2, h * 0.5], [0.27, h], [0.17, h * 0.98], [0.12, h * 0.7]], { at: [s.random.range(-0.6, 0.6), 0, s.random.range(-0.6, 0.6)], rot: [s.random.range(-0.2, 0.2), 0, s.random.range(-0.2, 0.2)], color: c, top: 0xfff0da, sides: 8 }); } return s.build(); }, size: [0.8, 1.9], reach: 210, cast: true },
  anemone: { make: (i) => { const s = new Sculptor(370 + i); const c = [0xf56f8e, 0x57c7b8, 0xffa95c][i]; s.cyl(0.42, 0.5, 0.4, { color: 0x8a5a68, sides: 10 }); for (let k = 0; k < 22; k++) { const a = k * 2.4; const d = Math.sqrt(k / 22) * 0.42; s.bar([Math.cos(a) * d, 0.35, Math.sin(a) * d], [Math.cos(a) * d * 2.3, 0.95 - d * 0.6, Math.sin(a) * d * 2.3], 0.055, { color: c, top: 0xfff1dd, tip: 0.035, sides: 4, sway: 0.09, glow: 0.3 }); } return s.build(); }, size: [0.7, 1.7], reach: 130 },
  shell: { make: (i) => { const s = new Sculptor(380 + i); if (i === 0) { for (let k = 0; k < 9; k++) s.within([0, 0.03, 0], (k - 4) * 0.2, () => s.bar([0, 0, 0], [0, 0.12, 0.5], 0.06, { tip: 0.085, color: 0xf4a68a, top: 0xfff0dc, sides: 5 })); } else if (i === 1) { for (let k = 0; k < 5; k++) s.within([0, 0.05, 0], (k / 5) * TAU, () => s.bar([0, 0, 0], [0, 0, 0.46], 0.12, { tip: 0.035, color: 0xf0713f, top: 0xffa86b, sides: 6 })); } else { s.ball(0.24, { at: [0, 0.18, 0], color: 0x5b3f78, sides: 10, rings: 8 }); for (let k = 0; k < 26; k++) { const a = k * 2.4; const e = Math.acos(1 - (k / 26) * 1.1); s.bar([0, 0.18, 0], [Math.cos(a) * Math.sin(e) * 0.5, 0.18 + Math.cos(e) * 0.5, Math.sin(a) * Math.sin(e) * 0.5], 0.02, { tip: 0.004, color: 0x7a5aa0, sides: 3 }); } } return s.build(); }, size: [0.7, 1.5], reach: 70 },
  driftwood: { make: (i) => { const s = new Sculptor(390 + i); s.tube([[-1.6, 0.12, 0], [-0.4, 0.3, 0.2], [0.9, 0.22, -0.15], [1.9, 0.5, 0.1]], (t) => 0.2 - t * 0.12, { color: 0x9c8468, top: 0xddc8a6, sides: 7, steps: 10 }); s.bar([0.3, 0.25, 0], [0.7, 1.0, 0.5], 0.09, { tip: 0.03, color: 0xb39a78 }); return s.build(); }, size: [0.7, 1.7], reach: 150, cast: true },
  gloweed: { make: (i) => { const s = new Sculptor(400 + i); const c = [0x3fe0cf, 0x6fd0ff, 0xb9f07a][i]; for (let k = 0; k < 5; k++) { const [x, z, h] = [s.random.range(-0.5, 0.5), s.random.range(-0.5, 0.5), s.random.range(0.5, 1.5)]; s.bar([x, 0, z], [x * 1.4, h, z * 1.4], 0.035, { color: 0x35565c, sides: 4 }); s.ball(0.14, { at: [x * 1.4, h, z * 1.4], color: c, glow: 1.12, sides: 8, rings: 6 }); } return s.build(); }, size: [0.8, 1.7], reach: 240 },
};

/** Which plants belong at a spot, as [species, chance] pairs. */
function habitat(x, z, y, road) {
  const out = [];
  if (road > 0.05) return out;
  const near = (p, k = 1) => Math.hypot(x - p.x, z - p.z) < p.radius * k;
  const clump = fbm(x * 0.03 + 9, z * 0.03 - 4, 2);
  const r = Math.hypot(x, z);
  if (y > 2.1 && (near(PLACES.tarrow) || near(PLACES.candlewick, 1.2))) {
    out.push(['meadow', 0.85], ['flowers', clump > 0 ? 0.28 : 0.06], ['boulder', 0.012]);
    return out;
  }
  if (near(PLACES.saltstair, 1.0)) return [['pebble', 0.05]];
  if (near(PLACES.choir, 1.55)) out.push(['staghorn', 0.34], ['tubes', 0.2], ['anemone', 0.24], ['shell', 0.1], ['seagrass', clump > 0.1 ? 0.3 : 0]);
  else if (near(PLACES.marrow, 1.2)) out.push(['pebble', 0.05], ['shell', 0.1], ['driftwood', 0.03]);
  else if (near(PLACES.kelpwood, 1.35)) out.push(['seagrass', 0.8], ['anemone', 0.07], ['gloweed', 0.12], ['boulder', 0.02]);
  else {
    if (clump > 0.08 && y < 0.4 && y > -9) out.push(['seagrass', Math.min(0.85, (clump - 0.05) * 4)]);
    const reef = noise2(x * 0.014 + 31, z * 0.014 - 17);
    if (reef > 0.22 && y < 0) out.push(['staghorn', 0.2], ['tubes', 0.15], ['anemone', 0.12], ['boulder', 0.07]);
    out.push(['pebble', 0.07], ['shell', 0.06], ['boulder', y < -1 ? 0.02 : 0.008], ['driftwood', y > -3 ? 0.012 : 0.004]);
    if (y < -5 && r > 100) out.push(['gloweed', 0.13], ['boulder', 0.03]);
  }
  return out;
}

export class SeabedLife {
  constructor(world) {
    this.world = world;
    this.patches = [];
    this.density = 1;
    const kinds = Object.fromEntries(Object.entries(SPECIES).map(([id, s]) => [id, [0, 1, 2].map(s.make)]));
    const rnd = seededRandom(5150);
    const cells = new Map();
    const { field, solids } = world;
    const STEP = 3.1;
    for (let gx = -690; gx < 690; gx += STEP) {
      for (let gz = -700; gz < 700; gz += STEP) {
        const x = gx + rnd() * STEP;
        const z = gz + rnd() * STEP;
        if (Math.hypot(x, z) > 700) continue;
        const y = field.heightAt(x, z);
        const roll = rnd();
        let sum = 0;
        for (const [id, chance] of habitat(x, z, y, field.roadAt(x, z))) {
          sum += chance * 0.62;
          if (roll > sum) continue;
          if (SPECIES[id].solid && field.roadAt(x + 5, z) + field.roadAt(x - 5, z) + field.roadAt(x, z + 5) + field.roadAt(x, z - 5) > 0) break;
          if (solids.floorAt(x, z, y + 30, 0) > y + 0.3) break;
          const v = Math.floor(rnd() * 3);
          const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)},${id},${v}`;
          if (!cells.has(key)) cells.set(key, { id, v, list: [] });
          const [lo, hi] = SPECIES[id].size;
          const size = lo + (hi - lo) * rnd() ** 1.6;
          cells.get(key).list.push([x, y - 0.06, z, rnd() * TAU, size]);
          if (SPECIES[id].solid) solids.post(x, z, SPECIES[id].solid * size, y - 1, y + 1.1 * size);
          break;
        }
      }
    }
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const n = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const lean = new THREE.Quaternion();
    for (const { id, v, list } of cells.values()) {
      const kind = SPECIES[id];
      // Shuffled, so that thinning a far patch thins it evenly.
      for (let i = list.length - 1; i > 0; i--) {
        const k = Math.floor(rnd() * (i + 1));
        [list[i], list[k]] = [list[k], list[i]];
      }
      const mesh = new THREE.InstancedMesh(kinds[id][v], kind.leaf ? world.materials.scatterLeaf : world.materials.scatter, list.length);
      const center = new THREE.Vector3();
      list.forEach(([x, y, z, turn, size], i) => {
        q.setFromAxisAngle(up, turn);
        field.normalAt(x, z, n);
        q.premultiply(lean.setFromUnitVectors(up, n));
        mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(size, size, size)));
        center.x += x / list.length;
        center.y += y / list.length;
        center.z += z / list.length;
      });
      mesh.castShadow = Boolean(kind.cast);
      mesh.receiveShadow = true;
      mesh.layers.set(kind.reach > 200 ? 0 : MAIN_ONLY_LAYER);
      mesh.matrixAutoUpdate = false;
      mesh.computeBoundingSphere();
      world.scene.add(mesh);
      this.patches.push({ mesh, center, reach: kind.reach + CELL * 0.6, full: list.length });
    }
  }

  showNear(eye) {
    for (const p of this.patches) {
      const d = Math.hypot(p.center.x - eye.x, p.center.z - eye.z);
      p.mesh.visible = d < p.reach * (0.6 + this.density * 0.4);
      // Thin the far patches out instead of dropping them all at once.
      if (p.mesh.visible) p.mesh.count = Math.ceil(p.full * Math.min(1, this.density * 1.25 * (1.35 - d / p.reach)));
    }
  }
}
