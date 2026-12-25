// Lantern posts mark every road, and a ribbon of light on the ground shows the way to the goal.
// The ribbon is redrawn whenever the tide opens or closes a road.
import * as THREE from 'three';
import { Sculptor } from '../core/shape-sculptor.js';
import { SHARED, HAZE_GLSL } from '../core/painted-materials.js';
import { ROADS } from './ebb-routes.js';

const KIND_COLOR = { high: 0xffd48a, ford: 0xffa56b, ebb: 0x5fe3d6, deep: 0xff8fb4 };
const RIBBON_POINTS = 420;

export class RouteLanterns {
  constructor(world) {
    this.world = world;
    for (const kind of Object.keys(KIND_COLOR)) this.plantPosts(kind);
    this.ribbon = this.makeRibbon();
    world.scene.add(this.ribbon);
  }

  plantPosts(kind) {
    const s = new Sculptor(500);
    s.rock(0.42, { at: [0, 0.05, 0], color: 0x6f6a6c, top: 0xb9a78f, detail: 1, flat: true });
    s.cyl(0.075, 0.12, 2.5, { color: 0x4a3a34, top: 0x8a6a4a, sides: 6 });
    s.cyl(0.2, 0.15, 0.42, { at: [0, 2.45, 0], color: KIND_COLOR[kind], glow: 1.9, sides: 6, mottle: 0 });
    s.cone(0.3, 0.24, { at: [0, 2.88, 0], color: 0x3a3338, sides: 6 });
    const geometry = s.build();
    const spots = [];
    for (const road of ROADS) {
      if (road.kind !== kind) continue;
      let side = 1;
      for (let i = 2; i < road.samples.length - 2; i += 5) {
        const [a, b] = [road.samples[i - 1], road.samples[i + 1]];
        const d = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const x = road.samples[i][0] - ((b[2] - a[2]) / d) * 5.6 * side;
        const z = road.samples[i][2] + ((b[0] - a[0]) / d) * 5.6 * side;
        side = -side;
        if (this.world.field.roadAt(x, z) > 0.4) continue;
        spots.push([x, this.world.field.heightAt(x, z), z]);
      }
    }
    const mesh = new THREE.InstancedMesh(geometry, this.world.materials.scatter, spots.length);
    const m = new THREE.Matrix4();
    spots.forEach(([x, y, z], i) => {
      mesh.setMatrixAt(i, m.makeRotationZ(Math.sin(i * 7) * 0.05).setPosition(x, y, z));
      this.world.solids.post(x, z, 0.2, y, y + 2.8);
      this.world.lamps.push({ x, y: y + 2.7, z, reach: 11, color: KIND_COLOR[kind] });
    });
    mesh.castShadow = true;
    mesh.computeBoundingSphere();
    this.world.scene.add(mesh);
  }

  makeRibbon() {
    const g = new THREE.BufferGeometry();
    this.ribbonPositions = new Float32Array(RIBBON_POINTS * 2 * 3);
    this.ribbonAlong = new Float32Array(RIBBON_POINTS * 2 * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.ribbonPositions, 3));
    g.setAttribute('aAlong', new THREE.BufferAttribute(this.ribbonAlong, 2));
    const index = [];
    for (let i = 0; i < RIBBON_POINTS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(index);
    g.setDrawRange(0, 0);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      uniforms: { ...SHARED, uTint: { value: new THREE.Color(1.0, 0.13, 0.045) } },
      vertexShader: `attribute vec2 aAlong; varying vec2 vAlong; varying vec3 vWorldP; uniform float uSea;
        void main() { vAlong = aAlong; vec3 p = position; p.y = max(p.y, uSea + 0.16); vWorldP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec2 vAlong; varying vec3 vWorldP; uniform vec3 uTint; uniform float uTime, uNight;
        ${HAZE_GLSL}
        void main() {
          float side = abs(vAlong.x);
          float chevron = fract(vAlong.y * 0.24 - uTime * 0.55 + side * 0.42);
          float arrow = smoothstep(0.50, 0.56, chevron) * smoothstep(0.96, 0.90, chevron) * smoothstep(1.0, 0.86, side);
          float edge = smoothstep(0.80, 0.88, side) * smoothstep(1.0, 0.95, side);
          float near = smoothstep(2.0, 7.0, vAlong.y);
          float a = (arrow * 0.92 + edge * 0.72 + 0.13) * near;
          vec3 c = uTint * mix(1.3, 1.1, uNight);
          gl_FragColor = vec4(throughHaze(c, vWorldP, cameraPosition), a);
        }`,
    });
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    mesh.layers.set(1);
    return mesh;
  }

  /** `points` is the polyline from routePolyline(); null hides the ribbon. */
  showRoute(points) {
    this.points = points;
    const g = this.ribbon.geometry;
    if (!points || points.length < 2) {
      g.setDrawRange(0, 0);
      return;
    }
    const half = 0.85;
    let along = 0;
    const n = Math.min(points.length, RIBBON_POINTS);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = points[i];
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const nx = (-(b[2] - a[2]) / d) * half;
      const nz = ((b[0] - a[0]) / d) * half;
      if (i) along += Math.hypot(x - points[i - 1][0], z - points[i - 1][2]);
      const lift = (px, pz) => Math.max(y, this.world.field.heightAt(px, pz)) + 0.13;
      this.ribbonPositions.set([x - nx, lift(x - nx, z - nz), z - nz, x + nx, lift(x + nx, z + nz), z + nz], i * 6);
      this.ribbonAlong.set([-1, along, 1, along], i * 4);
    }
    g.attributes.position.needsUpdate = true;
    g.attributes.aAlong.needsUpdate = true;
    g.setDrawRange(0, (n - 1) * 6);
  }
}
