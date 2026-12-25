// The Moon Gate: a ring taller than the town hill, standing in the deepest part of the basin.
// Its inner ring turns with the tide and one arc of lights wakes for every bell.
import * as THREE from 'three';
import { INK, LandmarkBuilder, TideBell } from './building-kit.js';
import { Sculptor } from '../core/shape-sculptor.js';
import { PLACES } from '../world/atlas-of-places.js';
import { damp, TAU } from '../core/noise-and-math.js';

export const GATE_CENTER = new THREE.Vector3(0, 60, 0);
const OUTER = 78;
const FLOOR = -15.2;

export class MoonGate {
  constructor(world) {
    this.world = world;
    const b = new LandmarkBuilder(world, PLACES.gate, 41);
    this.sculptRing(b);
    this.sculptPlinth(b);
    b.finish(world.materials.painted);
    this.arcs = Array.from({ length: 5 }, (_, i) => this.sculptArc(i));
    this.inner = this.sculptTideRing();
    this.lens = this.makeLens();
    this.bell = new TideBell(world, new THREE.Vector3(0, FLOOR + 9.6, 44), 2.6);
    this.wake = 0;
    this.open = 0;
    world.animated.push(this);
  }

  /** Forty-eight keystones, every fourth one a gilded tooth. */
  sculptRing(b) {
    const count = 48;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      b.within([0, GATE_CENTER.y, 0], 0, () => {
        const wide = (TAU * OUTER / count) * 0.97;
        const tooth = i % 4 === 0;
        b.box(wide, tooth ? 15.5 : 13, tooth ? 13.5 : 11, { centered: true, at: [Math.sin(a) * (OUTER - 6.5), Math.cos(a) * (OUTER - 6.5), 0], rot: [0, 0, -a], color: tooth ? INK.moonstone : i % 2 ? 0xd9ccb2 : 0xcfbfa4, mottle: 0.09, chamfer: 0.7 });
        for (const s of [-1, 1]) {
          b.box(wide * 0.62, 1.3, 0.8, { centered: true, at: [Math.sin(a) * (OUTER - 2.6), Math.cos(a) * (OUTER - 2.6), s * 5.8], rot: [0, 0, -a], color: INK.verdigris, chamfer: 0.15 });
          if (tooth) b.box(3.2, 5.6, 1.4, { centered: true, at: [Math.sin(a) * (OUTER - 6.5), Math.cos(a) * (OUTER - 6.5), s * 7.0], rot: [0, 0, -a], color: INK.gold, chamfer: 0.4 });
        }
        if (tooth) b.box(4.2, 5.5, 5.5, { centered: true, at: [Math.sin(a) * (OUTER + 3.4), Math.cos(a) * (OUTER + 3.4), 0], rot: [0, 0, -a], color: INK.stonePale, top: INK.gold, chamfer: 0.9 });
      });
    }
    for (const z of [-5.7, 5.7]) b.ring(OUTER - 12.4, 0.75, { at: [0, GATE_CENTER.y, z], color: INK.gold, sides: 120, tubeSides: 8 });
  }

  sculptPlinth(b) {
    for (const s of [-1, 1]) {
      // Shoulders that carry the ring where it meets the seabed.
      for (let k = 0; k < 5; k++) b.box(20 - k * 2.6, 9, 24 - k * 3.2, { at: [s * (44 + k * 4.4), FLOOR + k * 8.2 - 1, 0], color: k % 2 ? INK.stone : INK.stonePale, top: INK.stonePale, chamfer: 0.8, solid: true });
      for (const z of [-1, 1]) {
        b.within([s * 72, FLOOR, z * 40], 0, () => {
          b.cyl(2.2, 3.4, 26, { color: INK.stoneDark, top: INK.stonePale, sides: 6, solid: true });
          b.box(5.4, 1.4, 5.4, { at: [0, 26, 0], color: INK.gold });
          b.add(new THREE.OctahedronGeometry(2.4), { at: [0, 31, 0], scale: [0.8, 1.35, 0.8], color: 0xffd58a, glow: 1.85 });
        });
      }
    }
    // The bell court in front, three broad steps up.
    for (let k = 0; k < 3; k++) b.cyl(17 - k * 2.6, 17.8 - k * 2.6, 0.5, { at: [0, FLOOR + k * 0.45 - 0.05, 44], color: k % 2 ? INK.stone : INK.stonePale, sides: 32 });
    const court = b.spot(0, FLOOR, 44);
    for (let k = 0; k < 3; k++) b.solids.post(court.x, court.z, 17 - k * 2.6, FLOOR - 1, FLOOR + 0.45 + k * 0.45);
    for (const s of [-1, 1]) {
      b.cyl(0.8, 1.1, 11, { at: [s * 5.4, FLOOR + 1.3, 44], color: INK.stonePale, sides: 8, solid: true });
      b.ball(1.05, { at: [s * 5.4, FLOOR + 12.9, 44], color: INK.gold });
    }
    b.box(13.4, 1.1, 1.5, { at: [0, FLOOR + 11.2, 44], color: INK.stonePale });
    b.bar([0, FLOOR + 11.2, 44], [0, FLOOR + 9.8, 44], 0.16, { color: INK.ink });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.26;
      b.lampPost(Math.sin(a) * 15.5, FLOOR + 0.4, 44 + Math.cos(a) * 15.5, 3.6, a);
    }
  }

  /** The lights of one bell: a run of crystals on both faces of the ring. */
  sculptArc(index) {
    const s = new Sculptor(60 + index);
    const start = (index / 5) * TAU - TAU / 10;
    for (let i = 0; i < 9; i++) {
      const a = start + ((i + 0.5) / 9) * (TAU / 5) * 0.94;
      for (const z of [-6.1, 6.1]) {
        s.box(4.4, 2.0, 0.9, { centered: true, at: [Math.sin(a) * (OUTER - 9.6), Math.cos(a) * (OUTER - 9.6), z], rot: [0, 0, -a], color: 0xffdf9a, glow: 3.4, chamfer: 0.3, mottle: 0 });
      }
    }
    const mesh = s.mesh(this.world.materials.painted, { cast: false });
    mesh.position.copy(GATE_CENTER);
    mesh.visible = false;
    this.world.scene.add(mesh);
    return mesh;
  }

  sculptTideRing() {
    const s = new Sculptor(77);
    const R = 56;
    s.ring(R, 1.9, { color: INK.brass, sides: 110, tubeSides: 10 });
    s.ring(R - 4.2, 0.55, { color: INK.gold, sides: 100, tubeSides: 6 });
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      const big = i % 7 === 0;
      s.box(big ? 3.4 : 1.6, big ? 7 : 4.4, big ? 3.6 : 2.2, { centered: true, at: [Math.sin(a) * (R - 2), Math.cos(a) * (R - 2), 0], rot: [0, 0, -a], color: big ? INK.verdigris : INK.copper, chamfer: 0.3 });
    }
    for (const a of [Math.PI / 2, -Math.PI / 2]) s.cyl(2.2, 2.2, 10, { centered: true, at: [Math.sin(a) * (R + 5), 0, 0], rot: [0, 0, Math.PI / 2], color: INK.gold });
    const mesh = s.mesh(this.world.materials.metal);
    mesh.position.copy(GATE_CENTER);
    this.world.scene.add(mesh);
    return mesh;
  }

  /** The skin of light that fills the ring when the last bell rings. */
  makeLens() {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uOpen: { value: 0 }, uClock: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy / 65.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform float uOpen, uClock;
        void main() {
          float r = length(vP);
          float a = atan(vP.y, vP.x);
          float ripple = 0.5 + 0.5 * sin(r * 34.0 - uClock * 2.2 + sin(a * 5.0 + uClock * 0.6) * 1.3);
          float rim = smoothstep(0.55, 1.0, r);
          vec3 c = mix(vec3(0.25, 0.75, 0.85), vec3(1.0, 0.82, 0.5), rim);
          gl_FragColor = vec4(c * (0.12 + rim * 0.8 + ripple * 0.22) * uOpen * step(r, 1.0), 1.0);
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(65, 96), material);
    mesh.position.copy(GATE_CENTER);
    mesh.visible = false;
    this.world.scene.add(mesh);
    return mesh;
  }

  showBells(count) {
    this.arcs.forEach((arc, i) => { arc.visible = i < count; });
    this.wake = count;
  }

  animate(dt, time) {
    const { tide } = this.world;
    const turn = tide.ebb * 1.15 + 0.35 + Math.sin(time * 0.11) * 0.05;
    this.inner.rotation.y = damp(this.inner.rotation.y, this.open > 0.5 ? 0 : turn, 0.8, dt);
    this.inner.rotation.z += dt * (0.012 + this.open * 0.25);
    this.lens.visible = this.open > 0.01;
    this.lens.material.uniforms.uOpen.value = this.open;
    this.lens.material.uniforms.uClock.value = time;
  }
}
