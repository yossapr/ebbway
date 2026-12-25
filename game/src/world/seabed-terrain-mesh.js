// Draws the ground: chunks that swap detail with distance, and a surface that knows whether it is
// dry sand, wet mirror-flat, paved causeway, bare rock or seabed under moving light.
import * as THREE from 'three';
import { FIELD_RES, FIELD_SIZE } from './seabed-heightfield.js';
import { shareWorldRules } from '../core/painted-materials.js';

const CHUNKS = 16;
const SPAN = (FIELD_RES - 1) / CHUNKS;
const CELL = FIELD_SIZE / (FIELD_RES - 1);
const DETAIL_STEPS = [1, 2, 4, 8];
const DETAIL_DISTANCE = [150, 330, 640];

function makeChunkIndex(step) {
  const side = SPAN + 1;
  const index = [];
  for (let j = 0; j < SPAN; j += step) {
    for (let i = 0; i < SPAN; i += step) {
      const a = j * side + i;
      const b = a + step;
      const c = a + step * side;
      const d = c + step;
      index.push(a, c, b, b, c, d);
    }
  }
  // Skirts hide the cracks between neighbouring detail levels.
  const skirt = side * side;
  const edge = (k, i) => [i, SPAN * side + i, i * side, i * side + SPAN][k];
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < SPAN; i += step) {
      const a = edge(k, i);
      const b = edge(k, i + step);
      const c = skirt + k * side + i;
      const d = c + step;
      if (k === 0 || k === 3) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  return new THREE.BufferAttribute(new Uint16Array(index), 1);
}

export class SeabedTerrainMesh {
  constructor(field, textures) {
    this.group = new THREE.Group();
    this.material = makeSeabedMaterial(textures);
    this.chunks = [];
    const indices = DETAIL_STEPS.map(makeChunkIndex);
    for (let cj = 0; cj < CHUNKS; cj++) {
      for (let ci = 0; ci < CHUNKS; ci++) this.chunks.push(this.makeChunk(field, ci, cj, indices));
    }
  }

  makeChunk(field, ci, cj, indices) {
    const side = SPAN + 1;
    const total = side * side + side * 4;
    const position = new Float32Array(total * 3);
    const normal = new Float32Array(total * 3);
    const n = FIELD_RES;
    const put = (slot, i, j, drop) => {
      const gi = ci * SPAN + i;
      const gj = cj * SPAN + j;
      const h = field.heights;
      const at = (a, b) => h[Math.min(n - 1, Math.max(0, b)) * n + Math.min(n - 1, Math.max(0, a))];
      position.set([gi * CELL - FIELD_SIZE / 2, at(gi, gj) - drop, gj * CELL - FIELD_SIZE / 2], slot * 3);
      const nx = at(gi - 1, gj) - at(gi + 1, gj);
      const nz = at(gi, gj - 1) - at(gi, gj + 1);
      const len = Math.hypot(nx, CELL * 2, nz);
      normal.set([nx / len, (CELL * 2) / len, nz / len], slot * 3);
    };
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) put(j * side + i, i, j, 0);
    for (let i = 0; i < side; i++) {
      put(side * side + i, i, 0, 4);
      put(side * side + side + i, i, SPAN, 4);
      put(side * side + side * 2 + i, 0, i, 4);
      put(side * side + side * 3 + i, SPAN, i, 4);
    }
    const p = new THREE.BufferAttribute(position, 3);
    const q = new THREE.BufferAttribute(normal, 3);
    const levels = indices.map((index) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', p);
      g.setAttribute('normal', q);
      g.setIndex(index);
      g.computeBoundingSphere();
      return g;
    });
    const mesh = new THREE.Mesh(levels[2], this.material);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    return { mesh, levels, center: levels[0].boundingSphere.center };
  }

  /** Picks each chunk's detail for the current eye position. */
  chooseDetail(eye, quality = 1) {
    for (const { mesh, levels, center } of this.chunks) {
      const d = Math.hypot(center.x - eye.x, center.z - eye.z) / quality;
      const level = d < DETAIL_DISTANCE[0] ? 0 : d < DETAIL_DISTANCE[1] ? 1 : d < DETAIL_DISTANCE[2] ? 2 : 3;
      if (mesh.geometry !== levels[level]) mesh.geometry = levels[level];
    }
  }
}

function makeSeabedMaterial({ paint, ripples, waves, noise, mirror, mirrorMatrix }) {
  const uniforms = {
    tPaint: { value: paint }, tRipples: { value: ripples }, tWaves: { value: waves }, tNoise: { value: noise },
    tMirror: mirror, uMirrorMatrix: mirrorMatrix,
  };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  return shareWorldRules(material, {
    wet: 0,
    seeThrough: false,
    extend: function seabedSurface(shader) {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('varying vec3 vWorldP;', 'varying vec3 vWorldP;\nvarying vec4 vMirror;\nuniform mat4 uMirrorMatrix;')
        .replace('vWorldP = (modelMatrix * worldP4).xyz;', 'vWorldP = (modelMatrix * worldP4).xyz;\nvMirror = uMirrorMatrix * vec4(vWorldP, 1.0);');
      shader.fragmentShader = shader.fragmentShader
        .replace('varying vec3 vWorldP;', `varying vec3 vWorldP;
          varying vec4 vMirror;
          uniform sampler2D tPaint, tRipples, tWaves, tNoise, tMirror;
          float gWet, gPuddle, gRock;`)
        .replace('#include <map_fragment>', /* glsl */ `
          vec2 fieldUv = (vWorldP.xz + ${(FIELD_SIZE / 2).toFixed(1)}) / ${(FIELD_SIZE * FIELD_RES / (FIELD_RES - 1)).toFixed(5)} + ${(0.5 / FIELD_RES).toFixed(8)};
          vec4 paint = texture2D(tPaint, fieldUv);
          vec3 groundN = normalize(vNormal * mat3(viewMatrix));
          vec4 patchy = texture2D(tNoise, vWorldP.xz * 0.011);
          vec4 grain = texture2D(tNoise, vWorldP.xz * 0.23);
          float steep = 1.0 - groundN.y;
          gRock = smoothstep(0.16, 0.34, steep + (patchy.g - 0.5) * 0.16);
          vec3 strata = mix(vec3(0.33, 0.25, 0.21), vec3(0.62, 0.50, 0.41), smoothstep(0.3, 0.7, texture2D(tNoise, vec2(vWorldP.y * 0.09, (vWorldP.x + vWorldP.z) * 0.006)).r));
          // Fine beds of shell and salt, laid flat one tide at a time.
          float beds = texture2D(tNoise, vec2(vWorldP.y * 0.31 + patchy.r * 0.25, (vWorldP.x - vWorldP.z) * 0.013)).g;
          float seam = smoothstep(0.10, 0.02, abs(fract(vWorldP.y * 0.62 + patchy.g * 0.7) - 0.5));
          strata *= (0.72 + 0.56 * beds) * (1.0 - seam * 0.34);
          vec3 ground = paint.rgb * (0.86 + 0.28 * grain.g) * (0.9 + 0.2 * patchy.r);
          strata = mix(strata, paint.rgb * (0.42 + 1.0 * strata.r), 0.6);
          ground = mix(ground, strata * (0.8 + 0.4 * grain.r), gRock * (1.0 - paint.a));
          // Salt crust and grit that only shows up close.
          float close = exp(-distance(vWorldP, cameraPosition) * 0.06);
          float grit = texture2D(tNoise, vec2(vWorldP.x + vWorldP.y * 0.7, vWorldP.z - vWorldP.y * 0.7) * 0.9).g;
          ground *= 1.0 + (smoothstep(0.35, 0.68, grit) - 0.5) * 0.3 * close * (0.45 + gRock);
          // Paving: rows of set stones, sunk a little into the sand at their edges.
          vec2 cobble = vWorldP.xz * 2.35 + (patchy.gb - 0.5) * 4.2 + (grain.rg - 0.5) * 0.3;
          cobble.x = cobble.x * 0.72 + step(1.0, mod(cobble.y, 2.0)) * 0.5;
          vec2 cell = abs(fract(cobble) - 0.5);
          float seen = exp(-distance(vWorldP, cameraPosition) * 0.022);
          float joint = mix(0.86, smoothstep(0.5, 0.36, max(cell.x, cell.y)), seen);
          float stone = mix(0.5, texture2D(tNoise, floor(cobble) * 0.137).r, 0.35 + 0.65 * seen);
          float paved = smoothstep(0.35, 0.75, paint.a + (grain.r - 0.5) * 0.7);
          ground = mix(ground, paint.rgb * mix(0.56, 0.72 + stone * 0.62, joint), paved);
          gWet = smoothstep(uWetline + 0.45, uWetline - 0.55, vWorldP.y + (patchy.r - 0.5) * 0.8);
          float hollow = smoothstep(0.50, 0.62, texture2D(tNoise, vWorldP.xz * 0.021 + 0.37).b + (texture2D(tRipples, vWorldP.xz * 0.05).b - 0.5) * 0.22);
          gPuddle = gWet * hollow * smoothstep(0.045, 0.012, steep) * (1.0 - paved * 0.75) * step(uSea, vWorldP.y + 0.05);
          ground *= mix(1.0, 0.66, gWet * 0.85);
          float under = uSea - vWorldP.y;
          if (under > 0.0) {
            vec2 flow = vWorldP.xz * 0.075;
            float a = texture2D(tWaves, flow + uTime * 0.013).b;
            float b = texture2D(tWaves, flow * 1.13 - uTime * 0.011 + 0.4).b;
            float caustic = pow(1.0 - abs(a - b) * 1.5, 14.0);
            ground += ground * caustic * 1.5 * exp(-under * 0.22) * smoothstep(0.0, 0.7, under) * max(uSunDir.y, 0.0);
          }
          diffuseColor.rgb = ground;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.96, 0.42, gWet), 0.08, gPuddle);')
        .replace('#include <normal_fragment_maps>', /* glsl */ `
          vec3 nW = groundN;
          float nearBy = exp(-distance(vWorldP, cameraPosition) * 0.012);
          vec2 r1 = texture2D(tRipples, vWorldP.xz * 0.16).rg - 0.5;
          vec2 r2 = texture2D(tRipples, vec2(vWorldP.z, -vWorldP.x) * 0.043 + 0.3).rg - 0.5;
          float loose = (1.0 - gRock) * (1.0 - paved) * (1.0 - gPuddle);
          nW.xz += (r1 * 0.8 * nearBy + vec2(-r2.y, r2.x) * 0.36) * loose;
          vec2 chips = (texture2D(tNoise, vWorldP.xz * 0.09 + vWorldP.y * 0.07).rg - 0.5);
          nW.xz += chips * (gRock * 0.9 + paved * 0.35 * nearBy);
          nW = normalize(nW);
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);`)
        .replace('totalEmissiveRadiance += diffuseColor.rgb * lamp;', /* glsl */ `
          if (gWet > 0.01) {
            vec3 look = normalize(vWorldP - cameraPosition);
            float grazing = pow(1.0 - max(dot(-look, mix(nW, vec3(0.0, 1.0, 0.0), gPuddle)), 0.0), 4.0);
            vec3 sky = mix(hazeTint(look), uZenith, clamp(-look.y * 1.6, 0.0, 1.0));
            vec2 muv = vMirror.xy / max(vMirror.w, 0.001) + r2 * 0.012;
            vec3 image = texture2D(tMirror, clamp(muv, 0.002, 0.998)).rgb;
            float inFrame = step(abs(muv.x - 0.5), 0.498) * step(abs(muv.y - 0.5), 0.498);
            sky = mix(sky, image, inFrame * gPuddle);
            totalEmissiveRadiance += sky * (gPuddle * (0.16 + 0.8 * grazing) + (gWet - gPuddle) * grazing * 0.24);
            diffuseColor.rgb *= 1.0 - gPuddle * 0.45;
          }`);
    },
  });
}
