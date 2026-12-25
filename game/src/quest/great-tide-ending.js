// The ending: the last bell, the moon sliding into the ring, the sea coming home, and a whale.
import * as THREE from 'three';
import { Sculptor } from '../core/shape-sculptor.js';
import { damp, lerp, saturate, smoothstep, TAU } from '../core/noise-and-math.js';

export class GreatTideEnding {
  constructor(game) {
    this.game = game;
    this.time = -1;
    this.whale = this.sculptLivingWhale();
  }

  get running() {
    return this.time >= 0;
  }

  /** The moon's height while the ending plays, so that it sits exactly inside the Gate. */
  get moonHeight() {
    return this.running ? lerp(0.3, 0.235, smoothstep(0, 9, this.time)) : null;
  }

  sculptLivingWhale() {
    const s = new Sculptor(66);
    const [NOSE, TAIL] = [-16, 18];
    // Blunt head, deep chest, and a strong stem down to the flukes.
    const girth = (t) => (t < 0.32 ? 5.4 * Math.sqrt(Math.max(0, 1 - ((0.32 - t) / 0.32) ** 2.6)) : lerp(5.4, 0.95, smoothstep(0.3, 1, t) ** 0.85)) + 0.04;
    const spine = (t) => 0.9 * Math.sin(t * Math.PI) + 1.5 * t * t;
    const points = [];
    for (let i = 0; i <= 12; i++) points.push([0, spine(i / 12), lerp(NOSE, TAIL, i / 12)]);
    const [hide, belly] = [0x2f7191, 0xe4f0ea];
    s.tube(points, girth, { sides: 24, steps: 64, color: belly, top: hide, mottle: 0.1 });
    const onSide = (t, angle, out = 1) => [Math.cos(angle) * girth(t) * out, spine(t) + Math.sin(angle) * girth(t) * out, lerp(NOSE, TAIL, t)];
    const line = (from, to, angle, bend) => {
      const run = [];
      for (let i = 0; i <= 10; i++) run.push(onSide(lerp(from, to, i / 10), angle(i / 10) + bend * Math.sin((i / 10) * Math.PI), 1.002));
      return run;
    };
    for (const side of [-1, 1]) {
      const turn = (a) => (side > 0 ? a : Math.PI - a);
      s.tube(line(0.03, 0.27, (k) => turn(lerp(-0.25, 0.02, k)), side * -0.16), () => 0.13, { sides: 6, steps: 20, color: 0x17394b });
      for (let g = 0; g < 4; g++) s.tube(line(0.08, 0.5, () => turn(-0.72 - g * 0.21), 0), () => 0.09, { sides: 5, steps: 18, color: 0x9fbfc2 });
      s.ball(0.52, { at: onSide(0.27, turn(0.2), 0.97), color: 0xf6f2df });
      s.ball(0.34, { at: onSide(0.266, turn(0.2), 1.05), color: 0x101a22 });
      s.add(new THREE.SphereGeometry(1, 18, 10), { at: [side * 7.4, -2.5, -4.2], rot: [0.15, side * -0.62, side * -0.42], scale: [5, 0.42, 1.6], color: belly, top: hide });
      s.add(new THREE.SphereGeometry(1, 20, 10), { at: [side * 3.3, spine(1) + 0.1, TAIL + 1.5], rot: [0, side * -0.5, side * 0.1], scale: [4.7, 0.48, 1.9], color: 0x9fc4c9, top: hide });
    }
    s.add(new THREE.SphereGeometry(1, 14, 8), { at: [0, spine(0.68) + girth(0.68), lerp(NOSE, TAIL, 0.7)], rot: [0.5, 0, 0], scale: [0.35, 1.2, 1.6], color: hide });
    // Moon-moss on the back, in long rows like stars.
    for (let i = 0; i < 46; i++) s.ball(0.14 + (i % 3) * 0.05, { at: onSide(0.16 + ((i * 0.618) % 1) * 0.7, 0.5 + ((i * 0.381) % 1) * 2.1, 1.0), color: 0x8ff2e4, glow: 1.9, sides: 6, rings: 5 });
    const mesh = s.mesh(this.game.world.materials.painted);
    mesh.scale.setScalar(1.6);
    mesh.visible = false;
    this.game.world.scene.add(mesh);
    return mesh;
  }

  begin() {
    const { world, sound, view, hud } = this.game;
    if (this.running) return;
    this.time = 0;
    const gate = world.landmarks.gate;
    gate.bell.strike();
    world.startRingWave(gate.bell.position);
    sound.bell(0.62);
    sound.finale();
    hud.bannerTime = 0;
    hud.cinema(true);
    world.gateCalm = true;
    view.playScene({
      from: new THREE.Vector3(9, -9, 74), to: new THREE.Vector3(3, 2, 128), look: new THREE.Vector3(0, 6, 40), lookTo: new THREE.Vector3(0, 58, 0), seconds: 9, fov: 60,
      done: () => this.secondShot(),
    });
  }

  secondShot() {
    const { world, view } = this.game;
    world.tide.override = 0.2;
    this.game.boardSkiffAt(14, 172, 0.06);
    view.playScene({
      from: new THREE.Vector3(-46, 7, 214), to: new THREE.Vector3(-16, 5, 206), look: new THREE.Vector3(4, 34, 0), lookTo: new THREE.Vector3(2, 48, 0), seconds: 17, fov: 58,
      done: () => this.finish(),
    });
  }

  finish() {
    const { world, hud, quest } = this.game;
    quest.stage = 'free';
    this.game.discoveries.found.add('gate');
    world.tide.override = null;
    world.tide.flooding = true;
    world.tide.hold = 60;
    hud.cinema(false);
    hud.endingCard(this.game.journeySummary());
    this.time = -1;
    this.whale.visible = false;
    this.game.save();
  }

  update(dt) {
    const gate = this.game.world.landmarks.gate;
    const open = this.running || this.game.quest.stage === 'free' ? 1 : 0;
    gate.open = damp(gate.open, open, 0.6, dt);
    if (!this.running) return;
    this.time += dt;
    const t = saturate((this.time - 15) / 8.5);
    this.whale.visible = this.time > 14.5 && this.time < 25;
    if (!this.whale.visible) return;
    // One long leap out of the flood, through the ring of light.
    const sea = this.game.world.tide.sea;
    const arc = Math.sin(t * Math.PI);
    const x = lerp(46, -40, t);
    const z = lerp(18, 70, t);
    this.whale.position.set(x, sea - 24 + arc * 66, z);
    const climb = Math.cos(t * Math.PI);
    this.whale.rotation.set(climb * 0.95, Math.atan2(86, -52) + Math.PI * 0.02, Math.sin(t * TAU * 0.5) * 0.7, 'YXZ');
    if (Math.random() < 0.9) {
      const spray = this.game.world.nature.dust;
      for (let i = 0; i < 5; i++) spray.puff(x + (Math.random() - 0.5) * 9, arc > 0.35 ? this.whale.position.y - 3 : sea + 1, z + (Math.random() - 0.5) * 9, { size: 0.7, grow: 1.1, life: 1.6, rise: arc > 0.35 ? -2 : 9, spread: 4, fall: 9, color: [0.92, 0.98, 1], alpha: 0.7 });
    }
  }
}
