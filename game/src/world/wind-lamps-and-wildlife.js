// Everything that moves without being asked: the wind and its streaks, gulls, crabs, drifting
// lantern-jellies after dark, chimney smoke, dust and spray, and the lamps nearest the player.
import * as THREE from 'three';
import { Sculptor } from '../core/shape-sculptor.js';
import { HAZE_GLSL, SHARED } from '../core/painted-materials.js';
import { clamp, damp, lerp, noise2, seededRandom, TAU } from '../core/noise-and-math.js';
import { PLACES } from './atlas-of-places.js';

export class WindLampsAndWildlife {
  constructor(world) {
    this.world = world;
    this.lights = [0, 1, 2].map(() => {
      const light = new THREE.PointLight(0xffb866, 0, 17, 1.6);
      world.scene.add(light);
      return light;
    });
    // The lantern at the Tidekeeper's belt, lit after dark.
    this.beltLantern = new THREE.PointLight(0xffc27a, 0, 13, 1.5);
    world.scene.add(this.beltLantern);
    this.lampClock = 0;
    this.nearest = [];
    this.gulls = this.hatchGulls();
    this.crabs = this.hatchCrabs();
    this.jellies = this.hatchJellies();
    this.dust = new DriftingPuffs(world.scene);
    this.streaks = this.drawWindStreaks();
    this.smokeClock = 0;
  }

  hatchGulls() {
    const s = new Sculptor(70);
    s.add(new THREE.SphereGeometry(0.2, 10, 8), { scale: [0.8, 0.75, 2.1], color: 0xfdf8ee });
    s.ball(0.12, { at: [0, 0.08, -0.45], color: 0xffffff, sides: 8, rings: 6 });
    s.bar([0, 0.07, -0.55], [0, 0.03, -0.75], 0.03, { tip: 0.008, color: 0xf0a03c });
    const wing = (side) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.05, -0.2, 0, 0.05, 0.2, side * 0.75, 0.16, -0.12, side * 0.75, 0.16, 0.16, side * 1.45, 0.06, 0.16], 3));
      g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
      g.computeVertexNormals();
      s.add(g, { color: 0xeef0f0, top: 0xc9d2d8 });
    };
    wing(1);
    wing(-1);
    const geometry = s.build();
    const material = this.world.materials.cloth.clone();
    material.onBeforeCompile = (shader) => {
      this.world.materials.cloth.onBeforeCompile(shader);
      shader.vertexShader = shader.vertexShader.replace('vGlow = aFx.x;', 'vGlow = aFx.x; transformed.y += abs(position.x) * sin(uTime * 7.0 + instanceMatrix[3].x * 0.3) * 0.38 * step(0.25, abs(position.x));');
    };
    material.customProgramCacheKey = () => 'gull';
    const mesh = new THREE.InstancedMesh(geometry, material, 54);
    mesh.frustumCulled = false;
    this.world.scene.add(mesh);
    const rnd = seededRandom(14);
    const homes = [[0, 440, 24], [40, -570, 74], [565, 110, 46], [-400, -330, 34], [0, 0, 96], [-525, 120, 34]];
    this.gullPlans = Array.from({ length: 54 }, (_, i) => {
      const [x, z, y] = homes[i % homes.length];
      return { x, z, y: y + rnd.range(-8, 10), r: rnd.range(18, 74), speed: rnd.range(0.11, 0.23) * rnd.sign(), phase: rnd() * TAU, bob: rnd() * 9 };
    });
    return mesh;
  }

  hatchCrabs() {
    const s = new Sculptor(72);
    s.add(new THREE.SphereGeometry(0.17, 12, 8), { at: [0, 0.14, 0], scale: [1.35, 0.6, 1], color: 0xe2603f, top: 0xffa06b });
    for (const side of [-1, 1]) {
      s.ball(0.035, { at: [side * 0.06, 0.28, -0.12], color: 0x2b2430, sides: 6, rings: 5 });
      s.ball(0.075, { at: [side * 0.27, 0.18, -0.17], color: 0xf27a50, sides: 8, rings: 6 });
      for (let i = 0; i < 3; i++) s.bar([side * 0.17, 0.12, i * 0.08 - 0.05], [side * 0.36, 0.0, i * 0.12 - 0.07], 0.02, { color: 0xc94f35, sides: 4 });
    }
    const mesh = new THREE.InstancedMesh(s.build(), this.world.materials.scatter, 70);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    this.world.scene.add(mesh);
    const rnd = seededRandom(15);
    this.crabPlans = Array.from({ length: 70 }, () => {
      const a = rnd() * TAU;
      const d = 260 + rnd() * 330;
      return { x: Math.sin(a) * d, z: Math.cos(a) * d, yaw: rnd() * TAU, pause: rnd() * 4, run: 0 };
    });
    return mesh;
  }

  hatchJellies() {
    const s = new Sculptor(73);
    s.add(new THREE.SphereGeometry(0.8, 18, 10, 0, TAU, 0, Math.PI * 0.55), { scale: [1, 0.85, 1], color: 0x4fd8d0, top: 0xc8fff0, glow: 1.75, mottle: 0.02 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      s.tube([[Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6], [Math.cos(a + 0.4) * 0.5, -1.1, Math.sin(a + 0.4) * 0.5], [Math.cos(a) * 0.36, -2.3 - (i % 3) * 0.6, Math.sin(a) * 0.36]], (t) => 0.045 - t * 0.032, { color: 0xffc4e0, top: 0x9ff5ea, glow: 1.6, sides: 4, steps: 8 });
    }
    const mesh = new THREE.InstancedMesh(s.build(), this.world.materials.cloth, 90);
    mesh.frustumCulled = false;
    this.world.scene.add(mesh);
    const rnd = seededRandom(16);
    this.jellyPlans = Array.from({ length: 90 }, () => {
      const a = rnd() * TAU;
      const d = 90 + Math.sqrt(rnd()) * 480;
      return { x: Math.sin(a) * d, z: Math.cos(a) * d, h: rnd.range(3, 21), phase: rnd() * 40, size: rnd.range(0.55, 1.7) };
    });
    return mesh;
  }

  drawWindStreaks() {
    const count = 60;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 4 * 3);
    const data = new Float32Array(count * 4 * 3);
    const index = [];
    const rnd = seededRandom(17);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = [rnd.range(-60, 60), rnd.range(0.4, 7) ** 1.1, rnd.range(-60, 60)];
      for (let k = 0; k < 4; k++) {
        pos.set([x, y, z], (i * 4 + k) * 3);
        data.set([k < 2 ? 0 : 1, k % 2 ? 1 : -1, rnd() * 0.001 + i / count], (i * 4 + k) * 3);
      }
      index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aData', new THREE.BufferAttribute(data, 3));
    g.setIndex(index);
    this.streakPower = { value: 0.5 };
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { ...SHARED, uPower: this.streakPower },
      vertexShader: `attribute vec3 aData; uniform float uTime; uniform vec3 uWind; varying float vA; varying float vT;
        void main() {
          vec2 w = normalize(uWind.xz + 0.0001);
          vec3 p = position;
          float speed = 13.0 + aData.z * 9.0;
          p.xz = mod(p.xz + w * uTime * speed - cameraPosition.xz + 60.0, 120.0) - 60.0 + cameraPosition.xz;
          p.y += sin(uTime * 0.9 + aData.z * 40.0) * 0.6 + cameraPosition.y - 2.4;
          p.xz += w * (aData.x - 0.5) * 9.0;
          p.y += sin(aData.x * 6.0 + uTime * 3.0) * 0.12 + aData.y * 0.022;
          vT = aData.x; vA = smoothstep(58.0, 26.0, distance(p.xz, cameraPosition.xz)) * smoothstep(3.0, 9.0, distance(p.xz, cameraPosition.xz)) * step(0.45, fract(aData.z * 7.0 + uTime * 0.07));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying float vA, vT; uniform float uPower; void main() { gl_FragColor = vec4(vec3(1.0, 0.98, 0.92), vA * sin(vT * 3.1416) * 0.5 * uPower); }',
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    mesh.layers.set(1);
    this.world.scene.add(mesh);
    return mesh;
  }

  update(dt, eye, player) {
    const time = SHARED.uTime.value;
    // The wind swings slowly round the compass and breathes.
    const heading = 0.6 + Math.sin(time * 0.006) * 2.2 + Math.sin(time * 0.017) * 0.5;
    const strength = 0.75 + noise2(time * 0.05, 3) * 0.5;
    SHARED.uWind.value.set(Math.sin(heading) * strength, 0, Math.cos(heading) * strength);
    this.streakPower.value = damp(this.streakPower.value, player.riding || player.gliding ? 0.85 : 0.35, 1, dt);

    const night = SHARED.uNight.value;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    this.gullPlans.forEach((g, i) => {
      const a = g.phase + time * g.speed;
      e.set(0, -a - (g.speed > 0 ? Math.PI : 0), g.speed > 0 ? 0.32 : -0.32);
      m.compose(new THREE.Vector3(g.x + Math.cos(a) * g.r, g.y + Math.sin(time * 0.4 + g.bob) * 3, g.z + Math.sin(a) * g.r), q.setFromEuler(e), new THREE.Vector3(1, 1, 1));
      this.gulls.setMatrixAt(i, m);
    });
    this.gulls.visible = night < 0.7;
    this.gulls.instanceMatrix.needsUpdate = true;

    this.crabPlans.forEach((c, i) => {
      const d = Math.hypot(c.x - player.position.x, c.z - player.position.z);
      if (d < 180) {
        if (d < 5.5) {
          c.yaw = Math.atan2(c.x - player.position.x, c.z - player.position.z) + Math.PI / 2;
          c.run = 1.1;
        }
        c.pause -= dt;
        if (c.pause < 0) {
          c.pause = 1.5 + Math.abs(noise2(i, time)) * 6;
          c.run = Math.max(c.run, 0.7);
          c.yaw += noise2(i * 3.3, time * 0.7) * 2;
        }
        c.run = Math.max(0, c.run - dt);
        const pace = c.run > 0 ? 3.4 : 0;
        c.x += Math.cos(c.yaw) * pace * dt * -1;
        c.z += Math.sin(c.yaw) * pace * dt;
      }
      e.set(0, c.yaw, 0);
      m.compose(new THREE.Vector3(c.x, this.world.field.heightAt(c.x, c.z) + (c.run > 0 ? Math.abs(Math.sin(time * 22)) * 0.05 : 0), c.z), q.setFromEuler(e), new THREE.Vector3(1.5, 1.5, 1.5));
      this.crabs.setMatrixAt(i, m);
    });
    this.crabs.instanceMatrix.needsUpdate = true;

    this.jellies.visible = night > 0.02;
    if (this.jellies.visible) {
      this.jellyPlans.forEach((j, i) => {
        const beat = Math.sin(time * 1.6 + j.phase);
        const x = j.x + Math.sin(time * 0.05 + j.phase) * 22;
        const z = j.z + Math.cos(time * 0.043 + j.phase * 1.7) * 22;
        const y = Math.max(this.world.tide.sea, this.world.field.heightAt(x, z)) + lerp(-6, j.h, night) + Math.sin(time * 0.3 + j.phase) * 1.6;
        const k = j.size;
        m.compose(new THREE.Vector3(x, y, z), q.identity(), new THREE.Vector3(k * (1 + beat * 0.12), k * (1 - beat * 0.13), k * (1 + beat * 0.12)));
        this.jellies.setMatrixAt(i, m);
      });
      this.jellies.instanceMatrix.needsUpdate = true;
    }

    this.lightNearestLamps(dt, player.position, night);
    this.smokeClock -= dt;
    if (this.smokeClock < 0) {
      this.smokeClock = 0.35;
      const c = this.world.chimneys;
      if (c.length && Math.hypot(eye.x - PLACES.tarrow.x, eye.z - PLACES.tarrow.z) < 330) {
        const p = c[Math.floor(Math.random() * c.length)];
        this.dust.puff(p.x, p.y, p.z, { size: 0.7, grow: 1.3, life: 4.5, rise: 1.2, color: [0.86, 0.84, 0.86], alpha: 0.3 });
      }
    }
    this.dust.update(dt);
  }

  lightNearestLamps(dt, at, night) {
    const behind = SHARED.uTime.value * 0.7;
    this.beltLantern.position.set(at.x + Math.sin(behind) * 0.1, at.y + 2.3, at.z + Math.cos(behind) * 0.1);
    this.beltLantern.intensity = damp(this.beltLantern.intensity, night * 9, 3, dt);
    this.lampClock -= dt;
    if (this.lampClock < 0) {
      this.lampClock = 0.4;
      this.nearest = this.world.lamps
        .map((l) => [Math.hypot(l.x - at.x, l.y - at.y - 1, l.z - at.z), l])
        .filter(([d]) => d < 34)
        .sort((a, b) => a[0] - b[0])
        .slice(0, this.lights.length)
        .map(([, l]) => l);
    }
    this.lights.forEach((light, i) => {
      const lamp = this.nearest[i];
      const same = lamp && light.position.x === lamp.x && light.position.z === lamp.z;
      const want = same ? clamp(night * 1.3, 0, 1) * 26 : 0;
      light.intensity = damp(light.intensity, want, 7, dt);
      if (lamp && !same && light.intensity < 0.4) {
        light.position.set(lamp.x, lamp.y, lamp.z);
        light.color.set(lamp.color ?? 0xffb866);
      }
    });
  }
}

/** Soft round puffs for smoke, dust, spray and sparks: one draw call, oldest replaced first. */
export class DriftingPuffs {
  constructor(scene) {
    const count = 420;
    this.count = count;
    this.next = 0;
    this.items = Array.from({ length: count }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, grow: 0, alpha: 0, glow: 0, fall: 0, c: [1, 1, 1] }));
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.spot = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    g.setAttribute('aSpot', this.spot);
    g.setAttribute('aTint', this.tint);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: SHARED,
      vertexShader: `attribute vec4 aSpot, aTint; varying vec4 vTint; varying vec2 vP; varying vec3 vWorldP;
        void main() { vTint = aTint; vP = position.xy; vWorldP = aSpot.xyz; vec4 mv = viewMatrix * vec4(aSpot.xyz, 1.0); mv.xy += position.xy * aSpot.w; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vTint; varying vec2 vP; varying vec3 vWorldP; uniform vec3 uSunColor; uniform float uNight;
        ${HAZE_GLSL}
        void main() {
          float r = length(vP);
          float soft = smoothstep(1.0, 0.15, r);
          vec3 light = mix(vec3(0.42) + uSunColor * 0.62, vec3(0.2, 0.26, 0.4), uNight);
          vec3 c = vTint.a > 1.0 ? vTint.rgb * 2.4 : vTint.rgb * light;
          gl_FragColor = vec4(throughHaze(c, vWorldP, cameraPosition), soft * (vTint.a > 1.0 ? vTint.a - 1.0 : vTint.a));
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
    this.mesh.layers.set(1);
    scene.add(this.mesh);
  }

  puff(x, y, z, { size = 0.4, grow = 0.6, life = 1, rise = 0.4, spread = 0.3, vx = 0, vz = 0, fall = 0, color = [0.9, 0.8, 0.65], alpha = 0.4, glow = false } = {}) {
    const p = this.items[this.next];
    this.next = (this.next + 1) % this.count;
    const j = () => (Math.random() - 0.5) * 2 * spread;
    Object.assign(p, { life, max: life, x: x + j() * 0.5, y, z: z + j() * 0.5, vx: vx + j(), vy: rise + j() * 0.3, vz: vz + j(), size, grow, alpha, glow, fall, c: color });
  }

  update(dt) {
    const wind = SHARED.uWind.value;
    this.items.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= p.fall * dt;
        p.x += (p.vx + wind.x * (p.fall ? 0.2 : 0.8)) * dt;
        p.y += p.vy * dt;
        p.z += (p.vz + wind.z * (p.fall ? 0.2 : 0.8)) * dt;
        p.size += p.grow * dt;
      }
      const k = Math.max(0, p.life / p.max);
      this.spot.setXYZW(i, p.x, p.y, p.z, k > 0 ? p.size : 0);
      const a = p.alpha * Math.min(1, k * 2.2) * Math.min(1, (1 - k) * 8 + 0.2);
      this.tint.setXYZW(i, p.c[0], p.c[1], p.c[2], p.glow ? 1 + a : a);
    });
    this.spot.needsUpdate = this.tint.needsUpdate = true;
  }
}
