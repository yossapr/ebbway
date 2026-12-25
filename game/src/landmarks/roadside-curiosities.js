// Twelve small wonders between the great places: each one is a shape worth leaving the road for.
import * as THREE from 'three';
import { INK, LandmarkBuilder } from './building-kit.js';
import { Sculptor } from '../core/shape-sculptor.js';
import { CURIOSITIES } from '../world/atlas-of-places.js';
import { TAU } from '../core/noise-and-math.js';
import { sculptWhale } from './old-marrow-whale.js';
import { spiralShell } from './coral-choir.js';
import { sculptHull } from './tarrow-quay-town.js';

const BUILDERS = { buoys: nineBuoys, anchor: pilgrimsAnchor, carousel: drownedCarousel, orchard: barnacleOrchard, diver: diversTable, columns: glassColumns, mailboat: mailboatSeven, parliament: crabParliament, moonpool: moonPool, ribs: whaleCalf, signal: listeningShells, stilts: stiltMarket };

export class RoadsideCuriosities {
  constructor(world) {
    this.world = world;
    this.spinning = [];
    let seed = 200;
    for (const [id, build] of Object.entries(BUILDERS)) {
      const site = CURIOSITIES[id];
      const b = new LandmarkBuilder(world, site, seed++);
      const y = world.field.heightAt(site.x, site.z);
      const ground = (x, z) => world.field.heightAt(site.x + x, site.z + z);
      build(b, y, ground, this);
      b.finish(world.materials.painted, { stain: 0.75 });
    }
    world.animated.push(this);
  }

  animate(dt) {
    for (const { mesh, speed } of this.spinning) mesh.rotation.y += speed * dt;
  }
}

function nineBuoys(b, y, ground) {
  const paint = [INK.coral, 0xfdf3df, INK.teal, INK.gold, INK.plum];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const d = 5 + i * 2.6;
    const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
    const c = paint[i % 5];
    const size = 1.2 + (i % 3) * 0.35;
    b.within([x, ground(x, z) + 0.4, z], a, () => {
      b.lathe([[0.4, 0], [2, 0.5], [2.2, 1.4], [1.4, 2.6], [0.9, 5.2], [0.6, 6.2]], { color: c, top: c, sides: 14, flat: true });
      b.cyl(1.72, 1.98, 0.8, { at: [0, 1.7, 0], color: i % 2 ? 0xfdf3df : INK.coral, sides: 14 });
      b.cyl(0.98, 1.22, 0.8, { at: [0, 3.6, 0], color: i % 2 ? 0xfdf3df : INK.gold, sides: 14 });
      for (let k = 0; k < 4; k++) b.bar([Math.cos(k * 1.57) * 0.7, 6, Math.sin(k * 1.57) * 0.7], [Math.cos(k * 1.57) * 0.45, 8, Math.sin(k * 1.57) * 0.45], 0.08, { color: INK.ink });
      b.ball(0.5, { at: [0, 7.2, 0], color: 0xffd68a, glow: 1 });
      b.cone(0.75, 0.7, { at: [0, 8, 0], color: INK.ink, sides: 8 });
      const p = b.spot(0, 0, 0);
      b.solids.post(p.x, p.z, 2 * size, p.y - 1, p.y + 7);
    }, size, [0.16 * Math.sin(i * 3), 0.42 * Math.cos(i * 2)]);
  }
}

function pilgrimsAnchor(b, y) {
  b.within([0, y - 1.2, 0], 0.5, () => {
    const iron = { color: 0x4a3d3a, top: 0x96705a, mottle: 0.16 };
    b.box(1.9, 21, 1.6, { at: [0, 1, 0], ...iron, solid: true });
    b.box(11, 1.3, 1.3, { at: [0, 17.5, 0], color: INK.timber });
    b.ring(2.2, 0.55, { at: [0, 23.6, 0], ...iron });
    b.tube([[-9.5, 7.5, 0], [-7.6, 2.6, 0], [0, 0.4, 0], [7.6, 2.6, 0], [9.5, 7.5, 0]], (t) => 1.25 - Math.abs(t - 0.5) * 0.9, { ...iron, sides: 9, steps: 26 });
    for (const s of [-1, 1]) b.add(new THREE.ConeGeometry(1.9, 4.6, 4), { at: [s * 9.7, 8.4, 0], rot: [0, 0, s * -0.42], scale: [1, 1, 0.42], ...iron });
    for (let i = 0; i < 13; i++) b.ring(1.05, 0.32, { at: [3 + i * 1.6, 22 - Math.min(20.4, i * i * 0.34 + i * 1.5), 1 + i * 0.7], rot: [0, i * 1.57, 0.9], ...iron, sides: 14 });
  }, 1, [0.1, 0.2]);
}

function drownedCarousel(b, y, ground, owner) {
  b.cyl(8.6, 9.2, 0.7, { at: [0, y - 0.1, 0], color: INK.coral, top: 0xf7c2a6, sides: 24 });
  const p = b.spot(0, 0, 0);
  b.solids.post(p.x, p.z, 8.6, y - 1, y + 0.6);
  b.cyl(1.0, 1.2, 8, { at: [0, y + 0.6, 0], color: INK.gold, sides: 12, solid: true });
  const s = new Sculptor(31);
  for (let i = 0; i < 16; i++) {
    const g = new THREE.CylinderGeometry(0.3, 9.4, 3.6, 2, 1, true, (i / 16) * TAU, TAU / 16);
    s.add(g, { at: [0, 9.4, 0], color: i % 2 ? 0xfdf0d8 : INK.teal, mottle: 0.05 });
    const a = ((i + 0.5) / 16) * TAU;
    s.ball(0.25, { at: [Math.sin(a) * 9.2, 7.45, Math.cos(a) * 9.2], color: 0xffd98a, glow: 1.2, sides: 8, rings: 6 });
  }
  s.ball(0.7, { at: [0, 11.5, 0], color: INK.gold });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const h = 1.5 + (i % 2) * 0.7;
    const coat = [0xfdf3df, INK.coral, INK.gold, 0x7fc4b4][i % 4];
    s.within([Math.sin(a) * 6.6, h, Math.cos(a) * 6.6], a + Math.PI / 2, () => {
      s.bar([0, -0.9 - (h - 1.5), 0], [0, 8.4 - h, 0], 0.07, { color: INK.gold });
      s.add(new THREE.SphereGeometry(0.62, 14, 10), { scale: [0.72, 0.8, 1.6], color: coat });
      s.tube([[0, 0.3, 0.7], [0, 1.1, 1.2], [0, 1.35, 1.7]], (t) => 0.36 - t * 0.12, { color: coat, sides: 8, steps: 8 });
      for (const e of [-1, 1]) for (const f of [-0.6, 0.6]) s.bar([e * 0.25, -0.3, f], [e * 0.28, -1.05, f + 0.3], 0.1, { color: coat });
      s.tube([[0, 0.2, -0.9], [0, 0, -1.4], [0, -0.6, -1.5]], 0.12, { color: INK.plum, sides: 6, steps: 6 });
      s.box(0.7, 0.16, 0.7, { at: [0, 0.42, 0], color: INK.plum });
    });
  }
  const mesh = s.mesh(b.world.materials.cloth);
  mesh.position.set(p.x, y, p.z);
  b.world.scene.add(mesh);
  owner.spinning.push({ mesh, speed: 0.16 });
}

/** True where a trunk or wall would stand in the way of wheels. */
function nearRoad(b, x, z, room = 3.2) {
  const p = b.spot(x, 0, z);
  for (let k = 0; k < 8; k++) if (b.world.field.roadAt(p.x + Math.cos(k * 0.785) * room, p.z + Math.sin(k * 0.785) * room) > 0.1) return true;
  return b.world.field.roadAt(p.x, p.z) > 0.1;
}

function barnacleOrchard(b, y, ground) {
  for (let row = -2; row <= 2; row++) {
    for (let k = -2; k <= 2; k++) {
      const [x, z] = [row * 7.5 + b.random.range(-1, 1), k * 7.5 + b.random.range(-1, 1)];
      if ((row === 0 && k === 0) || nearRoad(b, x, z)) continue;
      const branch = (from, dir, length, r, depth) => {
        const to = from.clone().addScaledVector(dir, length);
        b.bar(from.toArray(), to.toArray(), r, { tip: r * 0.62, color: 0x6e5f63, top: 0xb39c93, sides: 6 });
        if (depth === 0) {
          for (let i = 0; i < 3; i++) b.ball(0.16 + b.random() * 0.14, { at: [to.x + b.random.range(-0.4, 0.4), to.y + b.random.range(-0.3, 0.3), to.z + b.random.range(-0.4, 0.4)], color: b.random.pick([0xffe9d0, 0xf3b6a5, 0xffffff]), glow: 0.55, sides: 7, rings: 5 });
          return;
        }
        for (let i = 0; i < 3; i++) {
          const d = dir.clone().add(new THREE.Vector3(b.random.range(-0.8, 0.8), b.random.range(-0.1, 0.4), b.random.range(-0.8, 0.8))).normalize();
          branch(to, d, length * 0.72, r * 0.6, depth - 1);
        }
      };
      const g = ground(x, z);
      branch(new THREE.Vector3(x, g - 0.3, z), new THREE.Vector3(b.random.range(-0.25, 0.25), 1, b.random.range(-0.25, 0.25)).normalize(), 2.1, 0.36, 3);
      const p = b.spot(x, 0, z);
      b.solids.post(p.x, p.z, 0.5, g - 1, g + 3);
    }
  }
}

function diversTable(b, y) {
  b.box(3.4, 0.16, 1.9, { at: [0, y + 1.0, 0], color: INK.timberPale, solid: true });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.16, 1, 0.16, { at: [sx * 1.5, y, sz * 0.75], color: INK.timberDark });
  for (const [x, turn] of [[-2.7, 0], [3.4, 0.7]]) {
    b.within([x, y, 0], turn, () => {
      b.box(0.9, 0.12, 0.9, { at: [0, 0.6, 0], color: INK.timber });
      b.box(0.12, 1.3, 0.9, { at: [x < 0 ? -0.42 : 0.42, 0.6, 0], color: INK.timber });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.1, 0.6, 0.1, { at: [sx * 0.38, 0, sz * 0.38], color: INK.timberDark });
    });
  }
  b.ball(0.62, { at: [0.2, y + 1.75, 0], color: INK.brass, top: 0xffcf7e });
  b.ring(0.32, 0.09, { at: [0.2, y + 1.8, 0.56], color: INK.gold });
  b.cyl(0.3, 0.3, 0.06, { at: [0.2, y + 1.8, 0.52], rot: [Math.PI / 2, 0, 0], color: 0x9fe0dd, glow: 0.8, sides: 16 });
  for (const s of [-1, 1]) b.cyl(0.4, 0.34, 0.05, { at: [s * 1.1, y + 1.17, 0], color: 0xf6ead4, sides: 16 });
  b.cyl(0.07, 0.07, 0.4, { at: [-0.4, y + 1.17, 0.2], color: 0xfff3dc });
  b.ball(0.08, { at: [-0.4, y + 1.64, 0.2], color: 0xffc56b, glow: 2.5 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    b.rock(b.random.range(0.9, 2.3), { at: [Math.sin(a) * 9, y, Math.cos(a) * 9], color: 0x4f5a62, top: 0x8b9a98, flat: true, detail: 1 });
  }
}

function glassColumns(b, y, ground) {
  for (let i = 0; i < 74; i++) {
    const a = i * 2.39996;
    const d = Math.sqrt(i) * 1.75;
    const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
    const h = 11.5 * Math.exp(-d * d * 0.008) + b.random() * 1.6;
    const g = ground(x, z);
    b.cyl(1.5, 1.55, h, { at: [x, g - 0.6, z], color: 0x18242f, top: i % 6 === 0 ? 0x3fd0c4 : 0x40606e, sides: 6, solid: i < 60, glow: i % 6 === 0 ? 0.35 : 0 });
  }
}

function mailboatSeven(b, y) {
  b.within([0, y + 1.6, 0], 0.9, () => {
    sculptHull(b, 17, 5.4, 3.2, 0x355f8c, INK.gold);
    b.box(3.4, 2.6, 4.2, { at: [0, 0.8, 2.6], color: 0xfdf3df });
    b.box(4, 0.3, 4.9, { at: [0, 3.4, 2.6], color: INK.coral });
    for (const s of [-1, 1]) b.box(0.1, 0.9, 1.5, { at: [s * 1.72, 1.9, 2.6], color: INK.window, glow: 0.8 });
    b.cyl(0.55, 0.6, 2.4, { at: [0, 3.7, 3.6], color: INK.coral, sides: 12 });
    b.bar([0, 0.4, -3], [0, 9, -3], 0.16, { color: INK.timberPale });
    b.solidBox(5, 4.4, 15, [0, -1.6, 0]);
    for (let i = 0; i < 30; i++) b.box(0.42, 0.03, 0.28, { at: [b.random.range(-7, 7), -1.5, b.random.range(-9, 9)], rot: [0, b.random() * 3, 0.1], color: 0xfff8ea, mottle: 0.02, chamfer: 0.005 });
  }, 1, [0.09, 0.3]);
}

function crabParliament(b, y, ground) {
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    const [x, z] = [Math.sin(a) * 9, Math.cos(a) * 9];
    const speaker = i === 0;
    b.within([x, ground(x, z), z], a + Math.PI, () => {
      const k = speaker ? 1.7 : 1;
      const shell = speaker ? INK.gold : b.random.pick([INK.coral, 0xe98a4e, 0xd4574a]);
      b.rock(1.15 * k, { at: [0, 0.2, 0], color: 0x6f6a6c, top: 0xb3a797, flat: true, detail: 1 });
      b.add(new THREE.SphereGeometry(0.72 * k, 16, 10), { at: [0, 1.45 * k, 0], scale: [1.35, 0.62, 1], color: shell, top: new THREE.Color(shell).lerp(new THREE.Color(0xffffff), 0.25).getHex() });
      for (const s of [-1, 1]) {
        b.ball(0.12 * k, { at: [s * 0.24 * k, 2.12 * k, 0.5 * k], color: INK.ink, sides: 8, rings: 6 });
        b.bar([s * 0.24 * k, 1.7 * k, 0.45 * k], [s * 0.24 * k, 2.1 * k, 0.5 * k], 0.04 * k, { color: shell });
        b.ball(0.32 * k, { at: [s * 1.15 * k, 1.75 * k, 0.75 * k], scale: [0.8, 1.2, 0.7], color: shell });
        b.bar([s * 0.8 * k, 1.35 * k, 0.4 * k], [s * 1.15 * k, 1.6 * k, 0.75 * k], 0.11 * k, { color: shell });
        for (let l = 0; l < 3; l++) b.bar([s * 0.7 * k, 1.35 * k, (0.1 - l * 0.25) * k], [s * 1.4 * k, 0.8 * k, (0.2 - l * 0.4) * k], 0.07 * k, { color: shell });
      }
      if (speaker) b.cyl(0.5, 0.55, 0.8, { at: [0, 2.2, -0.1], color: INK.ink, sides: 14 });
      const p = b.spot(0, 0, 0);
      b.solids.post(p.x, p.z, 1.1 * k, p.y, p.y + 1.6 * k);
    });
  }
  b.cyl(1.3, 1.6, 0.9, { at: [0, y, 0], color: INK.stone, sides: 10, solid: true });
  b.lampPost(0, y + 0.8, 0, 2.6);
}

function moonPool(b, y, ground) {
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    b.rock(b.random.range(1.0, 2.1), { at: [Math.sin(a) * 11.5, ground(Math.sin(a) * 11.5, Math.cos(a) * 11.5), Math.cos(a) * 11.5], color: 0x58656c, top: 0xb9c1b4, flat: true, detail: 1 });
  }
  const pool = new THREE.CircleGeometry(11.6, 40);
  pool.rotateX(-Math.PI / 2);
  const p = b.spot(0, 0, 0);
  pool.translate(p.x, y + 0.75, p.z);
  b.world.brine.push({ geometry: pool, color: 0x4fb8c4 });
  b.ball(1.5, { at: [0, y + 0.9, 0], scale: [1, 0.35, 1], color: 0xfff0cc, glow: 1.75 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const d = 3.4 + (i % 4) * 1.7;
    b.cyl(0.8, 0.72, 0.09, { at: [Math.sin(a) * d, y + 0.77, Math.cos(a) * d], color: 0x4f9a6c, sides: 14 });
    if (i % 3 === 0) b.lathe([[0.05, 0], [0.38, 0.22], [0.48, 0.55], [0.1, 0.3]], { at: [Math.sin(a) * d, y + 0.84, Math.cos(a) * d], color: 0xf08aa8, top: 0xfff0f0, sides: 8, flat: true });
  }
}

function whaleCalf(b, y) {
  b.within([0, y - 0.4, 0], Math.atan2(PLACE_DELTA.x, PLACE_DELTA.z) + Math.PI, () => sculptWhale(b, 0.36));
}
const PLACE_DELTA = { x: -185, z: 100 };

function listeningShells(b, y) {
  for (const s of [-1, 1]) b.within([s * 11, y + 4.0, 0], s > 0 ? 2.6 : 0.4, () => {
    spiralShell(b, 6.4, s > 0 ? 0xe89a7c : 0x7fb4c4);
    const p = b.spot(0, 0, 0);
    b.solids.post(p.x, p.z, 5.2, y - 1, y + 7);
  });
  for (let i = 0; i < 12; i++) b.rock(b.random.range(0.5, 1.4), { at: [b.random.range(-19, 19), y, b.random.range(-15, 15)], color: 0x9a8577, top: 0xe0cbb0, flat: true, detail: 1 });
}

function stiltMarket(b, y, ground) {
  const spots = [[-11, -6, INK.coral], [0, -11, INK.teal], [11, -5, INK.gold], [9, 8, INK.plum], [-6, 9, INK.teal]];
  spots.forEach(([x, z, color], i) => {
    const deck = 2.2;
    b.within([x, 0, z], i * 0.5, () => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(0.2, 0.28, deck - y + 1.2, { at: [sx * 2.5, y - 1, sz * 2.3], color: INK.timberDark, sides: 7, solid: true });
      b.box(6, 0.35, 5.6, { at: [0, deck - 0.35, 0], color: INK.plank });
      b.solidBox(6, 0.35, 5.6, [0, deck - 0.35, 0]);
      b.box(4.4, 2.5, 3.6, { at: [0, deck, -0.6], color: b.random.pick([INK.plaster, INK.plasterRose, INK.plasterBlue]), solid: true });
      b.gable(5.8, 1.9, 5.2, { at: [0, deck + 2.5, -0.6], color, top: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.2).getHex() });
      b.box(1.7, 1.2, 0.16, { at: [0.7, deck + 0.9, 1.22], color: INK.window, glow: 0.9 });
      b.box(0.9, 1.9, 0.16, { at: [-1.2, deck, 1.22], color });
      for (let r = 0; r < 6; r++) b.box(0.9, 0.09, 0.12, { at: [0, y + 0.3 + r * 0.68, 2.95], color: INK.timberPale });
    });
    const n = spots[(i + 1) % spots.length];
    b.lightString([x, 6.2, z], [n[0], 6.2, n[1]], 1.4, 9);
    if (i < 4) b.walkway([x + (n[0] - x) * 0.24, deck, z + (n[1] - z) * 0.24], [x + (n[0] - x) * 0.76, deck, z + (n[1] - z) * 0.76], 1.5);
  });
  b.walkway([-24, ground(-24, -2), -2], [-13.6, 2.2, -5], 2);
}
