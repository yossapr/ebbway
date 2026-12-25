// Turns the rendered scene into the final picture: contact shading, bloom, light shafts, then a
// filmic grade. Everything runs at the size the player's quality setting asks for.
import * as THREE from 'three';
import { SHARED } from './painted-materials.js';

const QUAD_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

function pass(fragmentShader, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: QUAD_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false });
}
const target = (w, h) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false });

export class PicturePipeline {
  constructor(renderer) {
    this.renderer = renderer;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.stage = new THREE.Scene();
    this.stage.add(this.quad);
    this.flatCamera = new THREE.Camera();
    this.samples = 4;
    this.contact = true;
    this.shafts = true;
    const tex = () => ({ value: null });
    this.aoPass = pass(AO_FRAGMENT, { tDepth: tex(), uProjection: { value: new THREE.Matrix4() }, uInverse: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2() } });
    this.blurPass = pass(BLUR_FRAGMENT, { tAo: tex(), tDepth: tex(), uTexel: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 1 } });
    this.brightPass = pass(BRIGHT_FRAGMENT, { tScene: tex(), uTexel: { value: new THREE.Vector2() } });
    this.downPass = pass(DOWN_FRAGMENT, { tScene: tex(), uTexel: { value: new THREE.Vector2() } });
    this.upPass = pass(UP_FRAGMENT, { tScene: tex(), tWide: tex(), uTexel: { value: new THREE.Vector2() } });
    this.shaftPass = pass(SHAFT_FRAGMENT, { tScene: tex(), tDepth: tex(), uSun: { value: new THREE.Vector3() } });
    this.finalPass = pass(FINAL_FRAGMENT, {
      tScene: tex(), tAo: tex(), tBloom: tex(), tShafts: tex(), tDepth: tex(), uTexel: { value: new THREE.Vector2() },
      uAo: { value: 1 }, uShafts: { value: 0 }, uShaftColor: { value: new THREE.Color() }, uExposure: { value: 1 },
      uFade: { value: 0 }, uFlash: { value: 0 }, uNight: SHARED.uNight, uTime: SHARED.uTime, uUnder: { value: 0 },
    });
  }

  resize(width, height) {
    this.dispose();
    const depthTexture = new THREE.DepthTexture(width, height, THREE.UnsignedIntType);
    this.scene = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: this.samples, depthTexture });
    const [hw, hh] = [width / 2, height / 2];
    this.ao = target(hw, hh);
    this.aoSoft = target(hw, hh);
    this.shaft = target(width / 3, height / 3);
    this.down = [];
    this.up = [];
    for (let i = 0, w = hw, h = hh; i < 6; i++, w /= 2, h /= 2) {
      this.down.push(target(w, h));
      if (i < 5) this.up.push(target(w, h));
    }
  }

  dispose() {
    for (const t of [this.scene, this.ao, this.aoSoft, this.shaft, ...(this.down ?? []), ...(this.up ?? [])]) t?.dispose();
  }

  draw(material, into) {
    this.quad.material = material;
    this.renderer.setRenderTarget(into);
    this.renderer.render(this.stage, this.flatCamera);
  }

  render(scene, camera) {
    const { renderer } = this;
    renderer.setRenderTarget(this.scene);
    renderer.clear();
    renderer.render(scene, camera);
    const depth = this.scene.depthTexture;
    const image = this.scene.texture;

    if (this.contact) {
      const u = this.aoPass.uniforms;
      u.tDepth.value = depth;
      u.uProjection.value.copy(camera.projectionMatrix);
      u.uInverse.value.copy(camera.projectionMatrixInverse);
      u.uTexel.value.set(1 / this.ao.width, 1 / this.ao.height);
      this.draw(this.aoPass, this.ao);
      const b = this.blurPass.uniforms;
      b.tAo.value = this.ao.texture;
      b.tDepth.value = depth;
      b.uTexel.value.copy(u.uTexel.value);
      b.uNear.value = camera.near;
      b.uFar.value = camera.far;
      this.draw(this.blurPass, this.aoSoft);
    }

    this.brightPass.uniforms.tScene.value = image;
    this.brightPass.uniforms.uTexel.value.set(1 / this.scene.width, 1 / this.scene.height);
    this.draw(this.brightPass, this.down[0]);
    for (let i = 1; i < this.down.length; i++) {
      this.downPass.uniforms.tScene.value = this.down[i - 1].texture;
      this.downPass.uniforms.uTexel.value.set(1 / this.down[i - 1].width, 1 / this.down[i - 1].height);
      this.draw(this.downPass, this.down[i]);
    }
    let wide = this.down[this.down.length - 1];
    for (let i = this.up.length - 1; i >= 0; i--) {
      this.upPass.uniforms.tScene.value = this.down[i].texture;
      this.upPass.uniforms.tWide.value = wide.texture;
      this.upPass.uniforms.uTexel.value.set(1 / wide.width, 1 / wide.height);
      this.draw(this.upPass, this.up[i]);
      wide = this.up[i];
    }

    const f = this.finalPass.uniforms;
    const sun = SHARED.uSunDir.value.clone().multiplyScalar(1000).add(camera.position).project(camera);
    const facing = camera.getWorldDirection(new THREE.Vector3()).dot(SHARED.uSunDir.value);
    const strength = this.shafts ? Math.max(0, facing) * Math.max(0, 1 - Math.max(Math.abs(sun.x), Math.abs(sun.y)) * 0.55) * (1 - SHARED.uNight.value) : 0;
    if (strength > 0.01) {
      this.shaftPass.uniforms.tScene.value = image;
      this.shaftPass.uniforms.tDepth.value = depth;
      this.shaftPass.uniforms.uSun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5, 0);
      this.draw(this.shaftPass, this.shaft);
    }
    f.tScene.value = image;
    f.tDepth.value = depth;
    f.tAo.value = this.aoSoft.texture;
    f.tBloom.value = this.up[0].texture;
    f.tShafts.value = this.shaft.texture;
    f.uAo.value = this.contact ? 1 : 0;
    f.uShafts.value = strength;
    f.uShaftColor.value.copy(SHARED.uHazeSun.value);
    f.uTexel.value.set(1 / this.scene.width, 1 / this.scene.height);
    this.draw(this.finalPass, null);
  }
}

const AO_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tDepth;
  uniform mat4 uProjection, uInverse;
  uniform vec2 uTexel;
  vec3 place(vec2 uv) {
    vec4 p = uInverse * vec4(vec3(uv, textureLod(tDepth, uv, 0.0).r) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
  }
  void main() {
    vec3 p = place(vUv);
    if (-p.z > 420.0) { gl_FragColor = vec4(1.0); return; }
    vec3 dx = place(vUv + vec2(uTexel.x, 0.0)) - p;
    vec3 dx2 = p - place(vUv - vec2(uTexel.x, 0.0));
    vec3 dy = place(vUv + vec2(0.0, uTexel.y)) - p;
    vec3 dy2 = p - place(vUv - vec2(0.0, uTexel.y));
    if (abs(dx2.z) < abs(dx.z)) dx = dx2;
    if (abs(dy2.z) < abs(dy.z)) dy = dy2;
    vec3 n = normalize(cross(dx, dy));
    float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
    float reach = clamp(-p.z * 0.035, 0.55, 5.0);
    float shade = 0.0;
    for (int i = 0; i < 12; i++) {
      float t = (float(i) + 0.5) / 12.0;
      float a = spin + float(i) * 2.39996;
      vec2 offset = vec2(cos(a), sin(a)) * reach * sqrt(t) * uProjection[1][1] / -p.z * 0.5;
      offset.x *= uProjection[0][0] / uProjection[1][1];
      vec3 v = place(vUv + offset) - p;
      float d2 = dot(v, v);
      shade += max(dot(v, n) / sqrt(d2 + 0.0001) - 0.12, 0.0) * smoothstep(reach * reach * 2.2, 0.0, d2);
    }
    gl_FragColor = vec4(clamp(1.0 - shade / 12.0 * 2.5, 0.0, 1.0));
  }
`;
const BLUR_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tAo, tDepth;
  uniform vec2 uTexel;
  uniform float uNear, uFar;
  float dist(vec2 uv) { float z = textureLod(tDepth, uv, 0.0).r * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
  void main() {
    float d0 = dist(vUv);
    float sum = 0.0;
    float weight = 0.0;
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
      vec2 uv = vUv + vec2(float(x), float(y)) * uTexel;
      float w = exp(-abs(dist(uv) - d0) / (0.25 + d0 * 0.02));
      sum += textureLod(tAo, uv, 0.0).r * w;
      weight += w;
    }
    gl_FragColor = vec4(sum / max(weight, 0.001));
  }
`;
const BRIGHT_FRAGMENT = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tScene; uniform vec2 uTexel;
  vec3 tap(vec2 o) { vec3 c = min(texture2D(tScene, vUv + o * uTexel).rgb, vec3(14.0)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(0.85, 2.1, l) / (1.0 + l * 0.12); }
  void main() { gl_FragColor = vec4((tap(vec2(-1.0)) + tap(vec2(1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, -1.0))) * 0.25, 1.0); }
`;
const DOWN_FRAGMENT = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tScene; uniform vec2 uTexel;
  vec3 s(float x, float y) { return texture2D(tScene, vUv + vec2(x, y) * uTexel).rgb; }
  void main() {
    vec3 c = s(0.0, 0.0) * 0.25 + (s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0)) * 0.125 + (s(-2.0, 0.0) + s(2.0, 0.0) + s(0.0, -2.0) + s(0.0, 2.0)) * 0.0625;
    gl_FragColor = vec4(c, 1.0);
  }
`;
const UP_FRAGMENT = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tScene, tWide; uniform vec2 uTexel;
  vec3 w(float x, float y) { return texture2D(tWide, vUv + vec2(x, y) * uTexel).rgb; }
  void main() {
    vec3 soft = w(0.0, 0.0) * 0.25 + (w(-1.0, 0.0) + w(1.0, 0.0) + w(0.0, -1.0) + w(0.0, 1.0)) * 0.125 + (w(-1.0, -1.0) + w(1.0, -1.0) + w(-1.0, 1.0) + w(1.0, 1.0)) * 0.0625;
    gl_FragColor = vec4(texture2D(tScene, vUv).rgb * 0.5 + soft * 0.78, 1.0);
  }
`;
const SHAFT_FRAGMENT = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tScene, tDepth; uniform vec3 uSun;
  void main() {
    vec2 hop = (uSun.xy - vUv) / 40.0 * 0.92;
    vec2 uv = vUv + hop * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
    float sum = 0.0;
    float fade = 1.0;
    for (int i = 0; i < 40; i++) {
      float open = step(0.99999, textureLod(tDepth, uv, 0.0).r);
      float glow = smoothstep(0.55, 0.0, distance(uv, uSun.xy));
      sum += open * glow * fade;
      fade *= 0.965;
      uv += hop;
    }
    gl_FragColor = vec4(vec3(sum / 24.0), 1.0);
  }
`;
const FINAL_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tScene, tAo, tBloom, tShafts, tDepth;
  uniform vec2 uTexel;
  uniform float uAo, uShafts, uExposure, uFade, uFlash, uNight, uTime, uUnder;
  uniform vec3 uShaftColor;
  vec3 film(vec3 x) {
    // A gentle shoulder: keeps saturated corals from burning to white.
    x = max(x, 0.0);
    vec3 a = x * (x * 2.30 + 0.06);
    vec3 b = x * (x * 2.18 + 0.72) + 0.16;
    return a / b;
  }
  void main() {
    vec2 uv = vUv;
    if (uUnder > 0.0) uv += vec2(sin(uv.y * 22.0 + uTime * 2.0), cos(uv.x * 18.0 + uTime * 1.6)) * 0.003 * uUnder;
    vec3 c = texture2D(tScene, uv).rgb;
    vec3 blur = (texture2D(tScene, uv + vec2(uTexel.x, 0.0)).rgb + texture2D(tScene, uv - vec2(uTexel.x, 0.0)).rgb + texture2D(tScene, uv + vec2(0.0, uTexel.y)).rgb + texture2D(tScene, uv - vec2(0.0, uTexel.y)).rgb) * 0.25;
    c = max(c + clamp((c - blur) * 0.38, -0.12, 0.12), 0.0);
    float ao = mix(1.0, texture2D(tAo, uv).r, uAo * 0.82);
    c *= mix(vec3(0.42, 0.40, 0.56), vec3(1.0), ao);
    c += texture2D(tBloom, uv).rgb * 0.32;
    c += uShaftColor * texture2D(tShafts, uv).r * uShafts * 0.34;
    c = mix(c, c * vec3(0.35, 0.85, 0.95) + vec3(0.0, 0.06, 0.08), uUnder);
    c = film(c * uExposure);
    float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(grey), c, 1.24);
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.24);
    c = mix(c, c * vec3(0.94, 1.0, 1.06), smoothstep(0.45, 0.0, grey) * 0.7);
    vec2 v = vUv - 0.5;
    c *= 1.0 - dot(v, v) * 0.42;
    c = mix(c, vec3(1.0, 0.95, 0.84), uFlash);
    c *= 1.0 - uFade;
    c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    c += (fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    gl_FragColor = vec4(c, 1.0);
  }
`;
