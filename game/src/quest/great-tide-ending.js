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
    const body = (t) => Math.sin(Math.min(1, t * 1.12 + 0.05) * Math.PI) ** 0.62 * 4.6 * (t > 0.6 ? lerp(1, 0.32, (t - 0.6) / 0.4) : 1) + 0.25;
    s.tube([[0, 0, -15], [0, 0.6, -8], [0, 0.9, 0], [0, 0.6, 9], [0, 0.9, 17]], body, { sides: 18, steps: 44, color: 0xcfe6e6, top: 0x3f7f9c, mottle: 0.12 });
    for (const side of [-1, 1]) {
      s.add(new THREE.SphereGeometry(1, 14, 8), { at: [side * 5.6, -1.6, -5], rot: [0.2, side * -0.5, side * -0.5], scale: [4, 0.35, 1.5], color: 0x2e5870, top: 0x6fa0b4 });
      s.add(new THREE.SphereGeometry(1, 14, 8), { at: [side * 2.9, 1.1, 18.4], rot: [0.1, side * 0.55, 0], scale: [3.4, 0.28, 1.4], color: 0x24435a });
      s.ball(0.26, { at: [side * 3.7, 0.6, -10], color: 0x111820 });
    }
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4;
      const t = (i / 40) * 0.8;
      s.ball(0.17, { at: [Math.cos(a) * body(t) * 0.93, 0.8 + Math.sin(a) * body(t) * 0.93, -15 + t * 32], color: 0x8ff2e4, glow: 1.9, sides: 6, rings: 5 });
    }
    const mesh = s.mesh(this.game.world.materials.painted);
    mesh.scale.setScalar(1.75);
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
