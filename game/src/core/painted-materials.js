// One look for the whole world: every surface shares the same sun, haze, wind, lamp glow and
// wet-sand rules, so a shell at the player's feet and a landmark on the horizon belong together.
import * as THREE from 'three';

export const SHARED = {
  uTime: { value: 0 },
  uSea: { value: -3 },
  uWetline: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.5, 0.3).normalize() },
  uMoonDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
  uSunColor: { value: new THREE.Color(1, 0.9, 0.7) },
  uHazeColor: { value: new THREE.Color(0.7, 0.8, 0.85) },
  uHazeSun: { value: new THREE.Color(1, 0.8, 0.55) },
  uZenith: { value: new THREE.Color(0.2, 0.45, 0.7) },
  uHazeDensity: { value: 0.00072 },
  uWind: { value: new THREE.Vector3(1, 0, 0.5) },
  uNight: { value: 0 },
  /** The walker's chest; w is 1 while the camera should see through whatever stands in between. */
  uFocus: { value: new THREE.Vector4(0, 0, 0, 0) },
  uRing: { value: new THREE.Vector4(0, 0, -1, 0) },
};

export const HAZE_GLSL = /* glsl */ `
  uniform vec3 uSunDir, uHazeColor, uHazeSun, uZenith;
  uniform float uHazeDensity;
  vec3 hazeTint(vec3 dir) {
    float s = max(dot(normalize(vec3(dir.x, dir.y * 0.35, dir.z)), normalize(vec3(uSunDir.x, max(uSunDir.y, 0.0) * 0.35, uSunDir.z))), 0.0);
    return mix(uHazeColor, uHazeSun, pow(s, 5.0) * 0.85);
  }
  vec3 throughHaze(vec3 color, vec3 world, vec3 eye) {
    vec3 ray = world - eye;
    float d = length(ray);
    float low = exp(-max(world.y + 6.0, 0.0) * 0.012);
    float f = 1.0 - exp(-pow(d * uHazeDensity * (0.45 + 0.75 * low), 1.35));
    return mix(color, hazeTint(ray / max(d, 0.001)), clamp(f, 0.0, 0.96));
  }
`;

const VERTEX_HEAD = /* glsl */ `
  attribute vec2 aFx;
  varying vec3 vWorldP;
  varying float vGlow;
  uniform float uTime;
  uniform vec3 uWind;
`;
const VERTEX_SWAY = /* glsl */ `
  #include <begin_vertex>
  vGlow = aFx.x;
  if (aFx.y > 0.0) {
    vec3 anchor = vec3(modelMatrix[3]);
    #ifdef USE_INSTANCING
      anchor += vec3(instanceMatrix[3]);
    #endif
    float phase = anchor.x * 0.11 + anchor.z * 0.09 + position.y * 0.16;
    vec2 push = uWind.xz * (0.55 + 0.45 * sin(uTime * 1.7 + phase)) + 0.35 * vec2(sin(uTime * 1.1 + phase * 1.7), cos(uTime * 0.9 + phase));
    transformed.xz += push * aFx.y;
    transformed.y -= dot(push, push) * aFx.y * 0.12;
  }
`;
const VERTEX_WORLD = /* glsl */ `
  #include <project_vertex>
  vec4 worldP4 = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    worldP4 = instanceMatrix * worldP4;
  #endif
  vWorldP = (modelMatrix * worldP4).xyz;
`;
const FRAGMENT_HEAD = /* glsl */ `
  varying vec3 vWorldP;
  varying float vGlow;
  uniform float uNight, uTime, uSea, uWetline;
  uniform vec4 uRing, uFocus;
  ${HAZE_GLSL}
`;
/** Thins out coral, stalks and ropes that stand between the camera and the walker. */
const FRAGMENT_SEE_THROUGH = /* glsl */ `
  if (uFocus.w > 0.5) {
    vec3 toWalker = uFocus.xyz - cameraPosition;
    vec3 toHere = vWorldP - cameraPosition;
    float reach = length(toWalker);
    float along = dot(toHere, toWalker) / reach;
    if (along < reach - 0.75) {
      float aside = length(toHere - toWalker * (along / reach));
      float mesh = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (along < 1.5 || smoothstep(0.6, 0.95, aside) < mesh * 0.92 + 0.02) discard;
    }
  }
  #include <map_fragment>
`;
/** Lamp glow: 0..1 lights up at night, above 1 always shines. Then a wet band and the haze. */
const FRAGMENT_GLOW = /* glsl */ `
  #include <emissivemap_fragment>
  float lamp = vGlow > 1.0 ? vGlow - 1.0 : vGlow * smoothstep(0.15, 0.7, uNight) * 2.2;
  totalEmissiveRadiance += diffuseColor.rgb * lamp;
  float soaked = smoothstep(uWetline + 0.5, uWetline - 0.3, vWorldP.y) * WET_AMOUNT;
  diffuseColor.rgb *= mix(1.0, 0.72, soaked);
`;
const FRAGMENT_HAZE = /* glsl */ `
  if (uRing.w > 0.0) {
    float wave = abs(distance(vWorldP.xz, uRing.xy) - uRing.z);
    gl_FragColor.rgb += vec3(1.0, 0.82, 0.45) * uRing.w * exp(-wave * wave * 0.02) * 0.9;
  }
  gl_FragColor.rgb = throughHaze(gl_FragColor.rgb, vWorldP, cameraPosition);
`;

/** Adds the shared rules to any built-in lit material. `extend` may rewrite the shader further. */
export function shareWorldRules(material, { wet = 1, leaf = false, seeThrough = true, extend = null } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, SHARED);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader
      .replace('#include <begin_vertex>', VERTEX_SWAY)
      .replace('#include <project_vertex>', VERTEX_WORLD);
    shader.fragmentShader = `#define WET_AMOUNT ${wet.toFixed(2)}\n` + FRAGMENT_HEAD + shader.fragmentShader
      .replace('#include <map_fragment>', seeThrough ? FRAGMENT_SEE_THROUGH : '#include <map_fragment>')
      .replace('#include <emissivemap_fragment>', FRAGMENT_GLOW)
      .replace('#include <fog_fragment>', FRAGMENT_HAZE);
    // Thin leaves are lit from above on both faces, so no blade ever turns black.
    if (leaf) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
    if (extend) extend(shader);
  };
  material.customProgramCacheKey = () => `ebb-${wet}-${leaf}-${extend ? extend.name || 'x' : ''}`;
  return material;
}

/** Matt painted surface with vertex colours: wood, stone, cloth, coral. */
export function paintedMaterial({ rough = 0.86, metal = 0, side = THREE.FrontSide, wet = 1, flat = false, color = 0xffffff } = {}) {
  return shareWorldRules(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side, flatShading: flat, color }),
    { wet },
  );
}

/** Cheaper surface for the thousands of small plants, shells and stones. */
export function scatterMaterial({ side = THREE.FrontSide, leaf = false } = {}) {
  return shareWorldRules(new THREE.MeshLambertMaterial({ vertexColors: true, side }), { wet: 0.6, leaf });
}

/** Still water that never drains: salt pans and rock pools. Colour comes from the vertices. */
export function brineMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: SHARED,
    vertexShader: 'attribute vec3 color; varying vec3 vTint, vWorldP; void main() { vTint = color; vec4 w = modelMatrix * vec4(position, 1.0); vWorldP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vTint, vWorldP;
      uniform vec3 uSunColor; uniform float uTime, uNight;
      ${HAZE_GLSL}
      void main() {
        vec3 look = normalize(vWorldP - cameraPosition);
        vec3 n = normalize(vec3(sin(vWorldP.x * 1.7 + uTime * 0.8) * 0.008, 1.0, cos(vWorldP.z * 1.9 - uTime * 0.7) * 0.008));
        float fresnel = 0.06 + 0.94 * pow(1.0 - max(dot(-look, n), 0.0), 3.2);
        vec3 r = reflect(look, n);
        vec3 sky = mix(hazeTint(r), uZenith, smoothstep(0.0, 0.6, r.y));
        vec3 body = vTint * (mix(vec3(0.34) + uSunColor * 0.5, vec3(0.10, 0.14, 0.24), uNight));
        vec3 c = mix(body, sky, clamp(fresnel, 0.0, 0.88));
        c += uSunColor * pow(max(dot(r, uSunDir), 0.0), 900.0) * 7.0 * (1.0 - uNight);
        gl_FragColor = vec4(throughHaze(c, vWorldP, cameraPosition), 1.0);
      }`,
  });
}
