// The camera: close behind a walker, low and wide behind the skiff, always leaving room for the
// horizon. It eases back behind you on its own and can be borrowed for a short scene.
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, saturate, smoothstep } from '../core/noise-and-math.js';

export class FollowCamera {
  constructor(world, aspect) {
    this.world = world;
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.18, 6500);
    this.camera.layers.enable(1);
    this.yaw = 0;
    this.pitch = 0.1;
    this.zoom = 1;
    this.focus = new THREE.Vector3();
    this.reach = 5;
    this.kick = 0;
    this.scene = null;
    this.sensitivity = 1;
    this.invert = false;
  }

  snapTo(target) {
    this.focus.copy(target);
  }

  /** A held view: { from, to, look, seconds, done }. */
  playScene(scene) {
    this.scene = { time: 0, ...scene };
  }

  shake(power) {
    this.kick = Math.max(this.kick, power);
  }

  follow(dt, input, rider) {
    const { camera } = this;
    if (this.scene) {
      this.runScene(dt);
      return;
    }
    const idle = (performance.now() - input.lastLook) / 1000;
    this.yaw -= input.look.x * 0.0024 * this.sensitivity;
    this.pitch = clamp(this.pitch + input.look.y * 0.0021 * this.sensitivity * (this.invert ? -1 : 1), -0.72, 1.25);
    this.zoom = clamp(this.zoom * (1 + input.zoom * 0.09), 0.6, 2.1);
    if (input.held('KeyQ')) this.yaw += dt * 1.7;
    if (input.held('KeyC')) this.yaw -= dt * 1.7;

    if (rider.riding && idle > 1.1 && rider.speed > 3) {
      const ease = smoothstep(1.1, 2.6, idle) * 1.9;
      this.yaw = dampAngle(this.yaw, rider.yaw, ease, dt);
      this.pitch = damp(this.pitch, 0.13, ease * 0.5, dt);
    } else if (!rider.riding && idle > 2.5 && rider.speed > 3) {
      this.yaw = dampAngle(this.yaw, rider.yaw, 0.5, dt);
    }

    const height = rider.riding ? 2.7 : 1.62;
    const want = (rider.riding ? 11.4 : rider.gliding ? 8 : 5.2) * this.zoom * (1 + saturate(rider.speed / 34) * 0.16);
    const lag = rider.riding ? 13 : 11;
    this.focus.x = damp(this.focus.x, rider.position.x, lag, dt);
    this.focus.z = damp(this.focus.z, rider.position.z, lag, dt);
    this.focus.y = damp(this.focus.y, rider.position.y + height, 8, dt);

    const out = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const shoulder = rider.riding ? 1.5 : 0.55;
    const pivot = this.focus.clone().add(new THREE.Vector3(Math.cos(this.yaw) * shoulder, 0, -Math.sin(this.yaw) * shoulder));
    const clear = this.world.solids.clearDistance(pivot, out, want);
    this.reach = clear < this.reach ? damp(this.reach, clear, 22, dt) : damp(this.reach, clear, 3.2, dt);
    camera.position.copy(pivot).addScaledVector(out, this.reach);
    const floor = Math.max(this.world.field.heightAt(camera.position.x, camera.position.z) + 0.4, this.world.tide.sea + 0.42);
    camera.position.y = Math.max(camera.position.y, floor);
    this.kick = damp(this.kick, 0, 5, dt);
    const t = performance.now() * 0.02;
    camera.position.x += noise2(t, 1) * this.kick * 0.5;
    camera.position.y += noise2(t, 9) * this.kick * 0.5;
    camera.lookAt(pivot.addScaledVector(out, -9));
    this.widen(dt, 56 + smoothstep(8, 27, rider.speed) * 11);
  }

  widen(dt, fov) {
    const next = damp(this.camera.fov, fov, 3, dt);
    if (Math.abs(next - this.camera.fov) > 0.005) {
      this.camera.fov = next;
      this.camera.updateProjectionMatrix();
    }
  }

  runScene(dt) {
    const s = this.scene;
    s.time += dt;
    const t = saturate(s.time / s.seconds);
    const e = t * t * (3 - 2 * t);
    this.camera.position.lerpVectors(s.from, s.to, e);
    const floor = Math.max(this.world.field.heightAt(this.camera.position.x, this.camera.position.z), this.world.tide.sea) + 0.8;
    this.camera.position.y = Math.max(this.camera.position.y, floor);
    const look = s.lookTo ? s.look.clone().lerp(s.lookTo, e) : s.look;
    this.camera.lookAt(look);
    this.widen(dt, s.fov ?? lerp(58, 52, e));
    if (t >= 1) {
      this.scene = null;
      s.done?.();
    }
  }
}
