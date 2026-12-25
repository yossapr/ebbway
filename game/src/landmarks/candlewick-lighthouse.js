// Candlewick Stack: a rock pillar with a stair wound round it, a lighthouse on its head, and the
// best view of the whole tidal basin. From up here the kite-cloth will carry you almost anywhere.
import * as THREE from 'three';
import { INK, LandmarkBuilder, TideBell } from './building-kit.js';
import { PLACES } from '../world/atlas-of-places.js';
import { noise2, TAU } from '../core/noise-and-math.js';

export const STACK_TOP = 58;
const FOOT = 3.4;
const radiusAt = (t, a) => 20 - t * 6.4 + Math.sin(t * 9) * 0.7 + noise2(Math.cos(a) * 1.7 + 4, Math.sin(a) * 1.7 + t * 5) * 2.4;

export class CandlewickLighthouse {
  constructor(world) {
    this.world = world;
    const place = PLACES.candlewick;
    const b = new LandmarkBuilder(world, place, 52);
    this.sculptStack(b);
    this.windStair(b);
    this.raiseLighthouse(b);
    this.keepersYard(b);
    b.finish(world.materials.painted, { stain: 0.7 });
    this.bell = new TideBell(world, new THREE.Vector3(place.x, STACK_TOP + 6.4, place.z + 9.6), 1.7);
    this.beam = this.makeBeam(place);
    world.animated.push(this);
  }

  sculptStack(b) {
    const rows = 36;
    const cols = 40;
    const pos = [];
    const index = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      for (let k = 0; k < cols; k++) {
        const a = (k / cols) * TAU;
        const ledge = Math.floor(t * 9) / 9;
        const r = radiusAt(t * 0.6 + ledge * 0.4, a);
        pos.push(Math.cos(a) * r, FOOT - 5 + t * (STACK_TOP - FOOT + 5), Math.sin(a) * r);
        if (i < rows) {
          const p = i * cols + k;
          const q = i * cols + ((k + 1) % cols);
          index.push(p, p + cols, q, q, p + cols, q + cols);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    b.add(g, { color: 0x7d6a62, top: 0xc9ad8c, flat: true, mottle: 0.16 });
    b.cyl(14.4, 15.2, 1.4, { at: [0, STACK_TOP - 1.4, 0], color: 0x9db05c, top: 0xa9bd63, sides: 40 });
    const p = b.spot(0, 0, 0);
    b.solids.post(p.x, p.z, 14.6, -6, STACK_TOP);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU;
      const h = 6 + ((k * 7) % 24) * 2;
      b.within([Math.cos(a) * (radiusAt(h / 60, a) - 0.6), h, Math.sin(a) * (radiusAt(h / 60, a) - 0.6)], -a, () => b.rock(1.9 + (k % 3) * 0.7, { color: 0x8a756a, top: 0xc2a586, flat: true, detail: 1 }));
    }
  }

  /** Two and a half turns of timber stair, with landings and lamps. */
  windStair(b) {
    const turns = 2.5;
    const legs = 30;
    const start = Math.PI / 2;
    const at = (i) => {
      const a = start + (i / legs) * turns * TAU;
      const t = i / legs;
      const r = 23.2 - t * 6.2;
      return [Math.cos(a) * r, FOOT + 0.3 + t * (STACK_TOP - FOOT - 0.35), Math.sin(a) * r];
    };
    for (let i = 0; i < legs; i++) {
      const [p, q] = [at(i), at(i + 1)];
      b.walkway(p, q, 3.0, { rails: i < legs - 1 });
      const out = Math.hypot(p[0], p[2]);
      b.bar([p[0] * 0.98, p[1] - 0.3, p[2] * 0.98], [p[0] / out * (out - 6.5), p[1] - 5.2, p[2] / out * (out - 6.5)], 0.17, { color: INK.timberDark });
      b.cyl(1.75, 1.75, 0.2, { at: [p[0], p[1] - 0.24, p[2]], color: INK.plank, sides: 10 });
      if (i % 3 === 1) b.lampPost(p[0] * 1.055, p[1], p[2] * 1.055, 2.7, Math.atan2(-p[2], -p[0]) * -1);
    }
    const end = at(legs);
    b.walkway(end, [end[0] * 0.66, STACK_TOP, end[2] * 0.66], 3.0, { rails: false });
  }

  raiseLighthouse(b) {
    b.within([0, STACK_TOP, 0], 0, () => {
      b.cyl(5.2, 5.8, 1.2, { color: INK.stoneDark, top: INK.stone, sides: 20, solid: true });
      const bands = 6;
      for (let i = 0; i < bands; i++) {
        const r = (t) => 4.4 - t * 1.5;
        b.cyl(r((i + 1) / bands), r(i / bands), 3.6, { at: [0, 1.2 + i * 3.6, 0], color: i % 2 ? 0xfdf3df : INK.coral, sides: 24, mottle: 0.03 });
        b.within([0, 1.2 + i * 3.6, 0], i * 1.3, () => b.box(0.85, 1.4, 0.3, { at: [0, 1.2, r((i + 0.5) / bands) - 0.02], color: INK.window, glow: 0.9 }));
      }
      const p = b.spot(0, 0, 0);
      b.solids.post(p.x, p.z, 4.5, p.y, p.y + 30);
      b.cyl(4.6, 3.4, 0.8, { at: [0, 22.8, 0], color: INK.ink, sides: 20 });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        b.bar([Math.cos(a) * 4.4, 23.6, Math.sin(a) * 4.4], [Math.cos(a) * 4.4, 24.7, Math.sin(a) * 4.4], 0.06, { color: INK.ink });
      }
      b.ring(4.4, 0.08, { at: [0, 24.7, 0], rot: [Math.PI / 2, 0, 0], color: INK.ink, sides: 32 });
      b.cyl(2.5, 2.5, 4.4, { at: [0, 23.6, 0], color: 0xffe2a0, glow: 1.75, sides: 12 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        b.box(0.2, 4.4, 0.2, { at: [Math.cos(a) * 2.6, 23.6, Math.sin(a) * 2.6], color: INK.ink });
      }
      b.lathe([[3.3, 0], [2.6, 1.0], [1.0, 2.2], [0.2, 3.4]], { at: [0, 28, 0], color: INK.coral, top: 0xff9a7a, sides: 16 });
      b.ball(0.5, { at: [0, 31.6, 0], color: INK.gold });
      // The bell's own frame, facing the basin.
      for (const s of [-1, 1]) b.box(0.5, 7.4, 0.5, { at: [s * 2.6, 0, 9.6], color: INK.timber, solid: true });
      b.box(6.2, 0.6, 0.7, { at: [0, 7.2, 9.6], color: INK.timberDark });
      b.gable(3.0, 1.2, 6.8, { at: [0, 7.8, 9.6], rot: [0, Math.PI / 2, 0], color: INK.teal });
    });
  }

  keepersYard(b) {
    const y = FOOT;
    b.house(-30, y, 9, 1.2, { w: 5.4, d: 6.4, floors: 1, roof: INK.coral, wall: 0xfdf3df });
    b.house(27, y, -19, -2.4, { w: 4.6, d: 5.2, floors: 1, roof: INK.teal });
    b.crates(-22, y, 24, 3);
    b.crates(20, y, 27, 3);
    b.lampPost(-6, y, 33, 3.4);
    b.lampPost(6, y, 35, 3.4, Math.PI);
    b.lightString([-30, y + 4.8, 13], [-6, y + 3.4, 33], 1.8, 9);
  }

  /** Two long blades of light that sweep the flats after dark. */
  makeBeam(place) {
    const length = 420;
    const g = new THREE.CylinderGeometry(26, 1.6, length, 24, 1, true);
    g.translate(0, length / 2, 0);
    g.rotateZ(-Math.PI / 2);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uPower: { value: 0 } },
      vertexShader: 'varying float vT; varying vec3 vN, vV; void main() { vT = position.x / 420.0; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vT; varying vec3 vN, vV; uniform float uPower; void main() { float face = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(1.0, 0.86, 0.58) * uPower * pow(face, 1.6) * pow(1.0 - abs(vT), 1.7) * 0.42, 1.0); }',
    });
    const group = new THREE.Group();
    const one = new THREE.Mesh(g, material);
    const two = new THREE.Mesh(g, material);
    two.rotation.y = Math.PI;
    group.add(one, two);
    group.position.set(place.x, STACK_TOP + 25.8, place.z);
    this.world.scene.add(group);
    return group;
  }

  animate(dt) {
    this.beam.rotation.y += dt * 0.32;
    const night = this.world.night();
    this.beam.visible = night > 0.05;
    this.beam.children[0].material.uniforms.uPower.value = night;
  }
}
