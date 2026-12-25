// The traveller as one thing, whether walking, swimming, gliding or sailing: boards and leaves the
// skiff, calls it, finds what E would do here, and keeps the log of the journey.
import * as THREE from 'three';
import { TIDEKEEPER, WalkingFigure } from './tidekeeper-character.js';
import { WalkSwimGlide } from './walk-swim-glide.js';
import { SailSkiff } from './sail-skiff-vehicle.js';
import { ROADS } from '../world/ebb-routes.js';

export class TidekeeperTravel {
  constructor(game) {
    this.game = game;
    const { world } = game;
    this.walker = new WalkSwimGlide(world);
    this.skiff = new SailSkiff(world);
    this.figure = new WalkingFigure(world.materials, TIDEKEEPER);
    this.figure.enter(world.scene);
    this.riding = false;
    this.log = { walked: 0, sailed: 0, glided: 0, seconds: 0 };
    this.walker.place(-2, 437, 0);
    this.skiff.place(-7, 416, 0.12);
    this.wasSwimming = false;
  }

  get position() { return this.riding ? this.skiff.position : this.walker.position; }
  get yaw() { return this.riding ? this.skiff.yaw : this.walker.yaw; }
  get speed() { return this.riding ? this.skiff.speed : this.walker.speed; }
  get gliding() { return !this.riding && this.walker.mode === 'glide'; }

  boardAt(x, z, yaw) {
    this.skiff.place(x, z, yaw);
    this.riding = true;
  }

  /** The nearest thing E would use. */
  nearestInteraction() {
    const { quest, townsfolk, discoveries } = this.game;
    const p = this.position;
    const list = [...quest.interactions(), ...discoveries.interactions()];
    if (!this.riding) {
      list.push(...townsfolk.interactions());
      list.push({ at: this.skiff.position, reach: 3.6, prompt: 'Board the sand-skiff', act: () => this.board() });
    }
    let best = null;
    let score = Infinity;
    for (const item of list) {
      const flat = Math.hypot(item.at.x - p.x, item.at.z - p.z);
      const rise = Math.abs(item.at.y - p.y - 1);
      if (flat > item.reach || rise > item.reach + 1.5) continue;
      const s = flat / item.reach + (item.prompt.startsWith('Board') ? 0.35 : 0);
      if (s < score) [best, score] = [item, s];
    }
    if (!best && this.riding && this.skiff.speed < 9) return { prompt: 'Step off', act: () => this.stepOff(), quiet: true };
    return best;
  }

  act(dt, input) {
    const item = this.nearestInteraction();
    this.game.hud.prompt(item?.quiet ? null : item);
    this.reaching = Boolean(item?.hold && input.held('KeyE'));
    if (item?.hold) {
      if (input.held('KeyE')) item.work(dt);
    } else if (input.pressed('KeyE')) {
      if (item) item.act();
      else if (this.riding) this.game.hud.whisper('Slow down before you step off.');
    }
    if (input.pressed('KeyF')) this.hopOnOrOff();
    if (input.pressed('KeyR') && !this.riding) this.callSkiff();
  }

  /** F always means the skiff, even beside a bell or a friend. */
  hopOnOrOff() {
    if (this.riding) {
      if (this.skiff.speed < 9) this.stepOff();
      else this.game.hud.whisper('Slow down before you step off.');
    } else if (this.skiff.position.distanceTo(this.walker.position) < 5) this.board();
  }

  board() {
    this.riding = true;
    this.game.sound.creak();
    this.game.routeClock = 99;
  }

  stepOff() {
    const s = this.skiff;
    const c = Math.cos(s.yaw);
    const n = Math.sin(s.yaw);
    for (const side of [2.3, -2.3, 3.4, -3.4]) {
      const x = s.position.x + c * side;
      const z = s.position.z - n * side;
      const y = this.game.world.solids.floorAt(x, z, s.position.y + 0.6, 0.8);
      if (Math.abs(y - s.position.y) < 1.6 || s.afloat) {
        this.walker.place(x, z, s.yaw, Math.max(y, s.afloat ? this.game.world.tide.sea - 1 : y));
        break;
      }
    }
    this.riding = false;
    this.game.sound.creak();
    this.game.routeClock = 99;
  }

  /** The way out of any corner: both traveller and skiff stand on the nearest road again. */
  returnToRoad() {
    const p = this.position;
    let best = null;
    let nearest = Infinity;
    for (const road of ROADS) {
      for (let i = 1; i < road.samples.length; i++) {
        const [x, y, z] = road.samples[i];
        const d = Math.hypot(x - p.x, z - p.z) + (y < this.game.world.tide.sea ? 60 : 0);
        if (d < nearest) [nearest, best] = [d, [road.samples[i - 1], road.samples[i]]];
      }
    }
    const [[ax, , az], [x, , z]] = best;
    const yaw = Math.atan2(ax - x, az - z);
    this.riding = false;
    this.skiff.place(x, z, yaw);
    this.walker.place(x + Math.cos(yaw) * 2.6, z - Math.sin(yaw) * 2.6, yaw);
    this.game.view.snapTo(this.walker.position);
    this.game.refreshRoute();
  }

  /** The skiff knows the whistle: it comes to the nearest level spot beside you. */
  callSkiff() {
    const p = this.walker.position;
    const { field, tide, solids } = this.game.world;
    const near = Math.hypot(this.skiff.position.x - p.x, this.skiff.position.z - p.z);
    if (near < 9) return;
    for (let r = 5; r < 60; r += 3) {
      for (let k = 0; k < 12; k++) {
        const a = this.game.view.yaw + (k * Math.PI) / 6;
        const x = p.x - Math.sin(a) * r;
        const z = p.z - Math.cos(a) * r;
        const y = Math.max(field.heightAt(x, z), tide.sea);
        const probe = new THREE.Vector3(x, y, z);
        if (field.slopeAt(x, z) > 0.3 || solids.pushOut(probe, 2.6, y, 2, 0.4) > 0 || solids.floorAt(x, z, y + 12, 0) > field.heightAt(x, z) + 0.4) continue;
        this.skiff.place(x, z, this.game.view.yaw);
        this.game.sound.chime([7, 12, 7]);
        this.game.hud.whisper('The skiff rolls up beside you.');
        for (let i = 0; i < 12; i++) this.game.world.nature.dust.puff(x, y + 0.3, z, { size: 0.6, spread: 2, life: 1.2 });
        return;
      }
    }
    this.game.hud.whisper('No level ground near enough for the skiff.');
  }

  move(dt, input) {
    const stick = input ? input.stick : { x: 0, y: 0 };
    const { world, sound, view } = this.game;
    this.log.seconds += dt;
    if (this.riding) {
      const before = this.skiff.bump;
      this.skiff.drive(dt, stick, Boolean(input?.held('ShiftLeft', 'ShiftRight')));
      this.log.sailed += this.skiff.speed * dt;
      if (this.skiff.bump > before + 0.2) {
        sound.thud(this.skiff.bump);
        view.shake(this.skiff.bump * 0.6);
      }
      if (this.skiff.repelled && !this.warned) {
        this.warned = true;
        this.game.hud.whisper('The Gate breathes out. Nothing that floats can reach it; the sea has to leave first.', 6);
        this.game.later(14, () => { this.warned = false; });
      }
      this.kickUpGround(dt);
    } else {
      const w = this.walker;
      w.move(dt, stick, view.yaw, { run: Boolean(input?.held('ShiftLeft', 'ShiftRight')), jump: Boolean(input?.pressed('Space')), glide: Boolean(input?.held('Space')) });
      this.log[w.mode === 'glide' ? 'glided' : 'walked'] += w.speed * dt;
      const p = w.position;
      if (w.footfall) {
        const wet = world.tide.sea > p.y + 0.05;
        const raised = p.y > world.field.heightAt(p.x, p.z) + 0.2;
        sound.footstep(wet ? 'water' : raised ? 'wood' : world.field.roadAt(p.x, p.z) > 0.4 ? 'road' : 'sand');
        if (!raised) for (let i = 0; i < (w.speed > 5 ? 3 : 1); i++) world.nature.dust.puff(p.x, p.y + 0.08, p.z, wet ? { size: 0.12, grow: 0.3, life: 0.5, rise: 1.8, spread: 0.9, fall: 7, color: [0.9, 0.98, 1], alpha: 0.7 } : { size: 0.14, grow: 0.5, life: 0.7, rise: 0.3, alpha: 0.28 });
      }
      if (w.mode === 'swim' && !this.wasSwimming) sound.splash();
      this.wasSwimming = w.mode === 'swim';
      if (w.landed > 0.55 && !this.hitGround) {
        sound.thud(w.landed);
        view.shake(w.landed * 0.4);
      }
      this.hitGround = w.landed > 0.3;
      if (Math.hypot(this.skiff.position.x - p.x, this.skiff.position.z - p.z) < 400) this.skiff.coast(dt);
    }
    this.skiff.trimSail(dt);
    this.poseFigure(dt);
  }

  idle(dt) {
    this.skiff.coast(dt);
    this.skiff.trimSail(dt);
    this.poseFigure(dt);
  }

  poseFigure(dt) {
    const { figure, walker, skiff } = this;
    if (this.riding) {
      skiff.seat(figure.root.position);
      figure.root.rotation.set(skiff.pitch, skiff.yaw, skiff.roll, 'YXZ');
      figure.pose(dt, { mode: 'ride', speed: 0, lean: -skiff.spin * 0.22, lookSide: skiff.spin * 0.5 });
      walker.position.copy(skiff.position);
      walker.yaw = skiff.yaw;
    } else {
      figure.root.position.copy(walker.position);
      figure.root.position.y -= walker.landed * 0.16;
      figure.root.rotation.set(0, walker.yaw, 0, 'YXZ');
      figure.pose(dt, { mode: walker.mode, speed: walker.speed, lean: walker.lean, reaching: this.reaching });
    }
  }

  /** Sand behind the wheels, spray beside the hull. */
  kickUpGround(dt) {
    const s = this.skiff;
    this.puffClock = (this.puffClock ?? 0) - dt * s.speed;
    if (this.puffClock > 0 || s.speed < 4 || s.airborne) return;
    this.puffClock = s.afloat ? 0.42 : 0.6;
    const c = Math.cos(s.yaw);
    const n = Math.sin(s.yaw);
    const { dust } = this.game.world.nature;
    const spots = s.afloat ? [[-0.9, -1.7], [0.9, -1.7], [0, 2.6]] : [[-1.1, -1.2], [1.1, -1.2], [0, 2.3]];
    for (const [x, z] of spots) {
      const wx = s.position.x + x * c + z * n;
      const wz = s.position.z - x * n + z * c;
      if (s.afloat) {
        const y = this.game.world.tide.sea;
        for (let i = 0; i < 4; i++) dust.puff(wx, y + 0.1, wz, { size: 0.035 + Math.random() * 0.035, grow: 0.03, life: 0.6, rise: 1.3 + s.speed * 0.09, spread: 1, vx: x * c * 2.4, vz: -x * n * 2.4, fall: 7.5, color: [0.95, 1, 1], alpha: 0.75 });
        dust.puff(wx, y + 0.22, wz, { size: 0.3, grow: 0.7, life: 0.8, rise: 0.25, spread: 0.6, color: [0.93, 0.99, 1], alpha: 0.13 });
      }
      else if (s.surface === 'sand' || s.slip > 2) dust.puff(wx, s.position.y + 0.12, wz, { size: 0.22, grow: 0.95, life: 1.2, rise: 0.8, spread: 0.7, color: this.sandTint(wx, wz), alpha: 0.27 });
    }
  }

  sandTint(x, z) {
    const { colors } = this.game.world.field;
    const i = this.game.world.field.cellAt(x, z) * 4;
    return [colors[i] / 255 * 1.04, colors[i + 1] / 255, colors[i + 2] / 255 * 0.92];
  }

  toSave() {
    const p = this.position;
    return { x: p.x, y: p.y, z: p.z, yaw: this.yaw, riding: this.riding, skiff: [this.skiff.position.x, this.skiff.position.z, this.skiff.yaw], log: this.log };
  }

  restore(saved) {
    if (!saved) return;
    this.skiff.place(...saved.skiff);
    this.riding = saved.riding;
    if (!saved.riding) this.walker.place(saved.x, saved.z, saved.yaw, saved.y + 0.3);
    this.log = { ...this.log, ...saved.log };
  }
}
