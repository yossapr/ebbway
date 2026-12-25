// The sky: a day that turns, clouds that catch it, and one enormous moon whose height is the tide.
import * as THREE from 'three';
import { HAZE_GLSL, SHARED } from '../core/painted-materials.js';
import { clamp, lerp, smoothstep, TAU } from '../core/noise-and-math.js';

export const DAY_SECONDS = 1080;

// hour, zenith, haze, haze near the sun, sunlight, sun strength, sky fill, ground fill, fill strength
const HOURS = [
  [0, 0x0d1746, 0x27457a, 0x345890, 0xa9c2ff, 1.75, 0x5674bd, 0x33465e, 1.35],
  [4.6, 0x13205a, 0x3c5a8f, 0x7a6a8f, 0xa9c2ff, 1.6, 0x5c78bc, 0x364862, 1.3],
  [5.8, 0x3a5a9c, 0xd99a94, 0xffa45f, 0xffa366, 1.7, 0x7d92c4, 0x6b5560, 1.05],
  [7.2, 0x3079bf, 0xeebd96, 0xffd08a, 0xffd09a, 3.0, 0x9dbde0, 0x9a8268, 1.15],
  [10, 0x1f7fca, 0xa9d6de, 0xfff0c4, 0xfff0d2, 3.7, 0xa9d2ee, 0xb09a78, 1.2],
  [14, 0x1f7fca, 0xa9d6de, 0xfff0c4, 0xffeccc, 3.7, 0xa9d2ee, 0xb09a78, 1.2],
  [16.4, 0x2c74ba, 0xf0c492, 0xffca7c, 0xffc987, 3.4, 0x9fbfe0, 0xa88a66, 1.15],
  [18.0, 0x3d5aa0, 0xf0a184, 0xff9a4e, 0xff9552, 2.8, 0x9aa0d4, 0x94706a, 1.35],
  [19.0, 0x2a3a80, 0xa8759a, 0xff7a56, 0xff8a66, 1.4, 0x7c8bd0, 0x605a7c, 1.45],
  [20.2, 0x15225e, 0x3d5d9c, 0x54669f, 0xa9c2ff, 1.6, 0x5e7bc0, 0x384a66, 1.4],
  [24, 0x0d1746, 0x27457a, 0x345890, 0xa9c2ff, 1.75, 0x5674bd, 0x33465e, 1.35],
];
const PALETTE = HOURS.map(([hour, ...rest]) => [hour, ...rest.map((v, i) => (i === 4 || i === 7 ? v : new THREE.Color(v)))]);

export class SkyAndLight {
  constructor(scene, noise) {
    this.hour = 7.4;
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.09;
    this.fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
    this.setShadowQuality(4096, 165);
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(4200, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false,
        uniforms: { ...SHARED, tNoise: { value: noise }, uMoonGlow: { value: 1 }, uSunSize: { value: 1 } },
        vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
        fragmentShader: SKY_FRAGMENT,
      }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    scene.add(this.dome, this.sun, this.sun.target, this.fill);
  }

  setShadowQuality(size, reach) {
    this.reach = reach;
    const s = this.sun.shadow;
    s.mapSize.set(size, size);
    if (s.map) {
      s.map.dispose();
      s.map = null;
    }
    Object.assign(s.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 10, far: 900 });
    s.camera.updateProjectionMatrix();
  }

  advance(dt) {
    this.hour = (this.hour + (dt / DAY_SECONDS) * 24) % 24;
  }

  /** `ebb` 0..1 lifts the moon: high moon, low sea. */
  update(focus, ebb, moonOverride = null) {
    const hour = this.hour;
    let k = 0;
    while (k < PALETTE.length - 2 && hour >= PALETTE[k + 1][0]) k++;
    const a = PALETTE[k];
    const b = PALETTE[k + 1];
    const t = smoothstep(a[0], b[0], hour);
    const color = (i, out) => out.copy(a[i]).lerp(b[i], t);
    color(1, SHARED.uZenith.value);
    color(2, SHARED.uHazeColor.value);
    color(3, SHARED.uHazeSun.value);
    color(4, this.sun.color);
    this.sun.intensity = lerp(a[5], b[5], t);
    color(6, this.fill.color);
    color(7, this.fill.groundColor);
    this.fill.intensity = lerp(a[8], b[8], t) * 1.25;

    // The sun rises in the east, leans south at noon and sets in the west.
    const swing = ((hour - 5.6) / 13.2) * Math.PI;
    const sunDir = SHARED.uSunDir.value.set(Math.cos(swing), Math.sin(swing) * 0.86, 0.42 + Math.sin(swing) * 0.18).normalize();
    const moonHeight = moonOverride ?? lerp(0.075, 0.3, clamp(ebb, 0, 1));
    const moonDir = SHARED.uMoonDir.value.set(Math.sin(hour / 24 * TAU) * 0.05, moonHeight, -1).normalize();
    const night = 1 - smoothstep(-0.1, 0.12, sunDir.y);
    SHARED.uNight.value = night;
    SHARED.uSunColor.value.copy(this.sun.color).multiplyScalar(Math.min(1.2, this.sun.intensity / 3));

    const useMoon = sunDir.y < 0.0;
    const from = useMoon ? new THREE.Vector3(moonDir.x + 0.35, 0.62, moonDir.z * 0.72).normalize() : sunDir.clone();
    from.y = Math.max(from.y, 0.1);
    this.sun.intensity *= smoothstep(0, 0.07, Math.abs(sunDir.y));
    // Move the shadow frame in whole texels so edges do not crawl.
    const texel = (this.reach * 2) / this.sun.shadow.mapSize.x;
    const grid = texel * 16;
    const target = this.sun.target.position;
    target.set(Math.round(focus.x / grid) * grid, Math.round(focus.y / 4) * 4, Math.round(focus.z / grid) * grid);
    this.sun.position.copy(target).addScaledVector(from.normalize(), 420);
    this.sun.target.updateMatrixWorld();
  }
}

const SKY_FRAGMENT = /* glsl */ `
  varying vec3 vDir;
  uniform float uTime, uNight, uMoonGlow;
  uniform vec3 uMoonDir, uSunColor, uWind;
  uniform sampler2D tNoise;
  ${HAZE_GLSL}
  float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  void main() {
    vec3 dir = normalize(vDir);
    float up = max(dir.y, 0.0);
    vec3 horizon = hazeTint(dir);
    vec3 sky = mix(horizon, uZenith, pow(smoothstep(-0.02, 0.62, up), 0.62));
    float sunny = max(dot(dir, uSunDir), 0.0);
    float day = 1.0 - uNight;

    // Stars, thicker along a slanted band.
    if (uNight > 0.02) {
      vec3 cell = floor(dir * 190.0);
      float h = hash(cell);
      vec3 inside = fract(dir * 190.0) - 0.5;
      float band = exp(-pow(dot(dir, normalize(vec3(0.6, 0.45, 0.35))) * 3.2, 2.0));
      float star = step(0.9965 - band * 0.012, h) * smoothstep(0.42, 0.05, length(inside));
      sky += star * (0.6 + 0.5 * sin(uTime * 2.0 + h * 900.0)) * uNight * smoothstep(0.02, 0.25, up) * vec3(0.9, 0.95, 1.1);
      sky += vec3(0.10, 0.13, 0.24) * band * uNight * (0.5 + texture2D(tNoise, dir.xz * 0.9).r) * up;
    }

    // The tide moon: huge, ringed, with seas of its own.
    vec3 mx = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDir));
    vec3 my = cross(uMoonDir, mx);
    vec2 m = vec2(dot(dir, mx), dot(dir, my)) / 0.118;
    float md = length(m);
    float front = step(0.0, dot(dir, uMoonDir));
    float disc = smoothstep(1.0, 0.985, md) * front;
    vec3 mn = vec3(m, sqrt(max(1.0 - md * md, 0.0)));
    vec2 muv = m * 0.24 / (1.0 + mn.z * 0.55);
    float seas = smoothstep(0.45, 0.58, texture2D(tNoise, muv * 1.3 + 0.21).r);
    float pits = texture2D(tNoise, muv * 3.3 + 0.6).g;
    vec3 moon = mix(vec3(1.0, 0.90, 0.74), vec3(0.56, 0.60, 0.74), seas * 0.8) * (0.62 + 0.72 * pits);
    moon *= 0.55 + 0.5 * mn.z;
    float ringPlane = length(vec2(m.x * 0.94 + m.y * 0.34, (m.y * 0.94 - m.x * 0.34) * 4.6));
    float band = smoothstep(1.34, 1.38, ringPlane) * smoothstep(1.92, 1.86, ringPlane) * (0.62 + 0.38 * smoothstep(0.03, 0.06, abs(ringPlane - 1.62)));
    float behind = step(0.0, m.y * 0.94 - m.x * 0.34);
    float ring = band * front * (1.0 - disc * behind);
    vec3 moonLight = mix(moon * mix(vec3(1.0), horizon, 0.28) * 1.12, moon * 1.25, uNight);
    float veil = smoothstep(-0.01, 0.05, dir.y);
    sky = mix(sky, mix(sky, moonLight, mix(0.86, 1.0, uNight)), disc * veil);
    sky = mix(sky, vec3(1.0, 0.88, 0.70) * mix(1.0, 1.15, uNight), ring * veil * mix(0.62, 0.85, uNight));
    float halo = exp(-md * 0.62) * front;
    sky += vec3(0.75, 0.80, 0.95) * halo * mix(0.10, 0.34, uNight) * uMoonGlow * (1.0 - disc);

    // Sun disc and bloom of light round it.
    sky += uSunColor * (smoothstep(0.99935, 0.99965, sunny) * 9.0 + pow(sunny, 220.0) * 0.9 + pow(sunny, 14.0) * 0.17) * step(-0.05, uSunDir.y) * (1.0 - disc);

    // Clouds: a high thin sheet, and heaped banks standing on the horizon.
    vec2 cp = dir.xz / (up + 0.16);
    vec2 drift = uWind.xz * uTime * 0.0009;
    float sheet = texture2D(tNoise, cp * 0.05 + drift).r * 0.7 + texture2D(tNoise, cp * 0.14 - drift).g * 0.35;
    float thin = smoothstep(0.54, 0.80, sheet) * smoothstep(0.05, 0.35, up);
    float az = atan(dir.x, -dir.z) * 0.31831;
    vec2 bank = vec2(az * 1.5 + uTime * 0.00012, dir.y * 1.5);
    vec2 puffUv = vec2(az * 6.0 + uTime * 0.0002, dir.y * 6.6);
    float mass = texture2D(tNoise, vec2(bank.x, 0.31)).b * 0.75 + texture2D(tNoise, vec2(bank.x * 2.0, 0.77)).r * 0.45;
    float puff = texture2D(tNoise, puffUv * 0.5).r * 0.6 + texture2D(tNoise, puffUv).r * 0.4;
    float top = (mass - 0.42) * 0.62 + (puff - 0.5) * 0.26;
    float pile = smoothstep(0.0, 0.016, top - dir.y) * smoothstep(0.0, 0.05, dir.y);
    float crest = clamp(1.0 - (top - dir.y) * 5.0, 0.0, 1.0);
    float billow = texture2D(tNoise, puffUv + vec2(uSunDir.x * -0.03, 0.035)).r - texture2D(tNoise, puffUv).r;
    float lit = clamp(0.42 + crest * 0.45 - billow * 3.2, 0.0, 1.0);
    vec3 cloudLit = mix(horizon, vec3(1.0), 0.45) * (0.5 + 0.62 * uSunColor) * mix(0.30, 1.06, day);
    vec3 cloudShade = mix(horizon, uZenith, 0.42) * mix(0.7, 0.98, day);
    vec3 cloud = mix(cloudShade, cloudLit, lit) + uSunColor * pow(sunny, 8.0) * 0.35 * day;
    float clear = 1.0 - max(disc, ring) * 0.9;
    sky = mix(sky, mix(horizon, cloud, smoothstep(0.0, 0.11, dir.y) * 0.75 + 0.2), pile * 0.92 * clear);
    sky = mix(sky, cloudLit * 1.02, thin * 0.46 * clear);
    sky = mix(sky, horizon, smoothstep(0.045, -0.02, dir.y));
    gl_FragColor = vec4(sky, 1.0);
  }
`;
