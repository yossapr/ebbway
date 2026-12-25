// The sea surface: it reads the ground under it, so shallows glow turquoise, deeps go dark, foam
// walks along every shore at every tide, and the landmarks stand mirrored in it.
import * as THREE from 'three';
import { FIELD_RES, FIELD_SIZE } from './seabed-heightfield.js';
import { HAZE_GLSL, SHARED } from '../core/painted-materials.js';

export const MAIN_ONLY_LAYER = 1;

/** Renders the world upside down across the water line into a texture. */
export class SeaMirror {
  constructor(width, height) {
    this.target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.camera = new THREE.PerspectiveCamera();
    this.camera.layers.set(0);
    this.matrix = { value: new THREE.Matrix4() };
    this.texture = { value: this.target.texture };
    this.blank = new THREE.Texture();
    this.enabled = true;
    this.warm = false;
  }

  resize(width, height) {
    this.target.setSize(width, height);
  }

  render(renderer, scene, camera, level, hidden) {
    // The first frame has no shadow map yet, and the mirror borrows the main one.
    if (!this.enabled || !this.warm) {
      this.warm = true;
      return;
    }
    const eye = this.camera;
    const position = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const turn = new THREE.Matrix4().extractRotation(camera.matrixWorld);
    const ahead = new THREE.Vector3(0, 0, -1).applyMatrix4(turn);
    const flip = (v) => v.set(v.x, 2 * level - v.y, v.z);
    const target = flip(position.clone().add(ahead));
    eye.position.copy(flip(position.clone()));
    eye.up.set(0, 1, 0).applyMatrix4(turn);
    eye.up.y *= -1;
    eye.lookAt(target);
    eye.far = camera.far;
    eye.near = camera.near;
    eye.updateMatrixWorld();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    this.matrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // Slant the near plane onto the water so nothing below the surface shows.
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -level + 0.05).applyMatrix4(eye.matrixWorldInverse);
    const clip = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = eye.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x;
    e[6] = clip.y;
    e[10] = clip.z + 1;
    e[14] = clip.w;
    for (const o of hidden) o.visible = false;
    const auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    this.texture.value = this.blank;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    this.texture.value = this.target.texture;
    renderer.shadowMap.autoUpdate = auto;
    for (const o of hidden) o.visible = true;
  }
}

export class TidalSea {
  constructor({ heights, waves, noise, mirror }) {
    const near = new THREE.PlaneGeometry(1, 1, 180, 180);
    const p = near.attributes.position;
    // Pack the grid tightly around the eye and stretch it out to the horizon.
    for (let i = 0; i < p.count; i++) {
      const stretch = (v) => Math.sign(v) * (Math.abs(v * 2) ** 2.6) * 3000;
      p.setXYZ(i, stretch(p.getX(i)), 0, stretch(-p.getY(i)));
    }
    near.computeBoundingSphere();
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      uniforms: {
        ...SHARED,
        tHeights: { value: heights }, tWaves: { value: waves }, tNoise: { value: noise },
        tMirror: mirror.texture, uMirrorMatrix: mirror.matrix, uMirrorOn: { value: 1 }, uCalm: { value: 1 },
      },
      vertexShader: SEA_VERTEX,
      fragmentShader: SEA_FRAGMENT,
    });
    this.mesh = new THREE.Mesh(near, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  follow(eye, sea) {
    const snap = 4;
    this.mesh.position.set(Math.round(eye.x / snap) * snap, sea, Math.round(eye.z / snap) * snap);
  }
}

/** The same swell the shader draws, for boats and swimmers to ride. */
export function swellAt(x, z, time, depth) {
  const calm = Math.min(1, Math.max(0, depth) * 0.35);
  return (Math.sin(x * 0.09 + time * 0.9) * 0.11 + Math.sin(z * 0.13 - time * 1.15 + x * 0.04) * 0.08 + Math.sin((x + z) * 0.21 + time * 1.7) * 0.035) * calm;
}

const FIELD_LOOKUP = /* glsl */ `
  uniform sampler2D tHeights;
  float seabed(vec2 p) {
    return texture2D(tHeights, (p + ${(FIELD_SIZE / 2).toFixed(1)}) / ${(FIELD_SIZE * FIELD_RES / (FIELD_RES - 1)).toFixed(5)} + ${(0.5 / FIELD_RES).toFixed(8)}).r;
  }
`;

const SEA_VERTEX = /* glsl */ `
  varying vec3 vWorldP;
  varying vec4 vMirror;
  varying float vDepth;
  uniform float uTime, uSea;
  uniform mat4 uMirrorMatrix;
  ${FIELD_LOOKUP}
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vDepth = uSea - seabed(world.xz);
    float calm = min(1.0, max(vDepth, 0.0) * 0.35);
    world.y += (sin(world.x * 0.09 + uTime * 0.9) * 0.11 + sin(world.z * 0.13 - uTime * 1.15 + world.x * 0.04) * 0.08
      + sin((world.x + world.z) * 0.21 + uTime * 1.7) * 0.035) * calm;
    vWorldP = world.xyz;
    vMirror = uMirrorMatrix * world;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const SEA_FRAGMENT = /* glsl */ `
  varying vec3 vWorldP;
  varying vec4 vMirror;
  varying float vDepth;
  uniform float uTime, uSea, uNight, uMirrorOn;
  uniform vec3 uSunColor, uMoonDir;
  uniform vec4 uRing;
  uniform sampler2D tWaves, tNoise, tMirror;
  ${HAZE_GLSL}
  ${FIELD_LOOKUP}
  void main() {
    vec2 p = vWorldP.xz;
    float depth = uSea - seabed(p);
    float away = distance(vWorldP, cameraPosition);
    vec3 look = (vWorldP - cameraPosition) / away;
    // Two crossing wave fields, plus a broad one that survives at distance.
    vec2 n1 = texture2D(tWaves, p * 0.034 + uTime * vec2(0.011, 0.006)).rg - 0.5;
    vec2 n2 = texture2D(tWaves, p.yx * 0.081 - uTime * vec2(0.013, 0.009)).rg - 0.5;
    vec2 n3 = texture2D(tWaves, p * 0.0071 + uTime * 0.002).rg - 0.5;
    float shelter = smoothstep(0.0, 2.2, depth);
    vec2 tilt = (n1 * 0.75 + n2 * 0.55 * exp(-away * 0.012) + n3 * 0.7) * mix(0.22, 1.0, shelter);
    vec3 normal = normalize(vec3(tilt.x * 0.5, 1.0, tilt.y * 0.5));
    float edge = depth + (texture2D(tNoise, p * 0.035 + uTime * 0.004).r - 0.5) * 0.42;
    if (edge < 0.0) discard;

    float day = 1.0 - uNight;
    vec3 light = mix(vec3(0.05, 0.09, 0.16), vec3(0.35) + uSunColor * 0.65, day);
    vec3 shallow = vec3(0.23, 0.72, 0.66);
    vec3 middle = vec3(0.035, 0.36, 0.43);
    vec3 deep = vec3(0.010, 0.115, 0.20);
    vec3 body = mix(shallow, middle, smoothstep(0.2, 3.4, depth));
    body = mix(body, deep, smoothstep(2.6, 13.0, depth)) * light;
    float toSun = pow(max(dot(look, uSunDir), 0.0), 3.0);
    body += vec3(0.10, 0.34, 0.28) * toSun * shelter * day * 0.6;

    float facing = max(dot(-look, normal), 0.0);
    float fresnel = 0.025 + 0.975 * pow(1.0 - facing, 5.0);
    vec3 bounce = reflect(look, normal);
    bounce.y = abs(bounce.y);
    vec3 sky = mix(hazeTint(bounce), uZenith, smoothstep(0.0, 0.55, bounce.y));
    vec2 muv = vMirror.xy / vMirror.w + tilt * vec2(0.035, 0.05);
    vec3 image = texture2D(tMirror, clamp(muv, 0.002, 0.998)).rgb;
    sky = mix(sky, image, uMirrorOn * step(abs(muv.x - 0.5), 0.52) * step(muv.y, 1.0));
    vec3 color = mix(body, sky, clamp(fresnel * 1.05, 0.0, 0.92));

    vec3 lamp = uNight > 0.55 ? uMoonDir : uSunDir;
    vec3 half_ = normalize(lamp - look);
    vec3 fine = normalize(vec3((n1 + n2 * 1.4).x, 1.35, (n1 + n2 * 1.4).y));
    float glint = pow(max(dot(fine, half_), 0.0), 420.0) * 5.0 + pow(max(dot(normal, half_), 0.0), 90.0) * 0.35;
    color += (uNight > 0.55 ? vec3(0.5, 0.62, 0.8) : uSunColor) * glint * smoothstep(-0.02, 0.06, lamp.y);

    // Foam: a lace edge, and wave lines rolling in over the last metre of depth.
    float lace = texture2D(tNoise, p * 0.13 + n1 * 0.25).g;
    float roll = sin(edge * 7.5 + uTime * 1.25 + texture2D(tNoise, p * 0.017).r * 9.0);
    float foam = smoothstep(0.24, 0.02, edge) * 0.95 + smoothstep(0.72, 1.0, roll) * smoothstep(1.15, 0.15, edge) * smoothstep(0.42, 0.60, lace);
    foam += smoothstep(0.62, 0.72, lace + n3.x * 0.6) * shelter * 0.12;
    foam = clamp(foam, 0.0, 1.0);
    color = mix(color, vec3(0.97, 0.98, 0.95) * (light * 0.9 + 0.06), foam * 0.86);
    // Small lights that wake in the water after dark.
    float spark = smoothstep(0.66, 0.80, texture2D(tNoise, p * 0.21 + n1 * 0.2 + uTime * 0.004).g) * smoothstep(3.6, 0.3, depth);
    color += vec3(0.06, 0.85, 0.75) * spark * uNight * 0.55;
    if (uRing.w > 0.0) {
      float wave = abs(distance(p, uRing.xy) - uRing.z);
      color += vec3(1.0, 0.85, 0.5) * uRing.w * exp(-wave * wave * 0.012);
    }
    float cover = clamp(1.0 - exp(-depth * 0.62), 0.0, 1.0);
    float alpha = max(max(cover, foam), fresnel * 0.9) * smoothstep(0.0, 0.05, edge);
    gl_FragColor = vec4(throughHaze(color, vWorldP, cameraPosition), clamp(alpha, 0.0, 0.985));
  }
`;
