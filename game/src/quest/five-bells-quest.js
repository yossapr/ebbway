// The task chain: meet the harbourmaster, wake five Tide Bells in any order, then follow the last
// ebb down to the Moon Gate. Each woken bell lowers the sea and so redraws the map of roads.
import * as THREE from 'three';
import { BELL_PLACES, PLACES } from '../world/atlas-of-places.js';
import { EBB_LEVELS } from '../world/tide-clock.js';
import { makeBellChallenges } from './bell-challenges.js';

export class FiveBellsQuest {
  constructor(game) {
    this.game = game;
    this.stage = 'meet';
    this.woken = [];
    this.goal = 'choir';
    this.challenges = makeBellChallenges(game);
  }

  get bellCount() {
    return this.woken.length;
  }

  /** What the task card, compass, map and route ribbon all show. */
  objective() {
    const { world } = this.game;
    if (this.stage === 'meet') {
      return { title: 'The Harbourmaster', line: 'Speak to Oda on the quay', target: this.game.townsfolk.find('oda').position, node: 'tarrow' };
    }
    if (this.stage === 'bells') {
      const c = this.challenges[this.goal];
      const step = c.step();
      return { title: `Wake the Tide Bells`, place: PLACES[this.goal].name, line: step.line, target: step.target, node: this.goal, steps: `${this.bellCount} of 5` };
    }
    if (this.stage === 'gate') {
      return { title: 'The Moon Gate', place: 'The bottom of the sea', line: world.tide.sea < -14 ? 'Ring the last bell' : 'Follow the ebb down to the Gate', target: world.landmarks.gate.bell.position, node: 'gate' };
    }
    return { title: 'The Tidekeeper', line: this.game.discoveries.remainingLine(), target: null, node: null };
  }

  /** Chosen on the map: any sleeping bell can be the next goal. */
  chooseGoal(id) {
    if (this.stage !== 'bells' || !BELL_PLACES.includes(id) || this.woken.includes(id)) return false;
    this.goal = id;
    this.game.refreshRoute();
    return true;
  }

  meetHarbourmaster() {
    if (this.stage !== 'meet') return;
    this.stage = 'bells';
    this.goal = 'choir';
    this.game.hud.banner('Task begun', 'Wake the Five Tide Bells', 'Any order you like. Press M to choose on the map.');
    this.game.sound.chime([0, 4, 7]);
    this.game.refreshRoute();
    this.game.save();
  }

  /** Every place the player can press E for the quest right now. */
  interactions() {
    if (this.stage === 'bells') return Object.keys(this.challenges).filter((id) => !this.woken.includes(id)).flatMap((id) => this.challenges[id].interactions());
    if (this.stage === 'gate') {
      const bell = this.game.world.landmarks.gate.bell;
      return [{ at: bell.position, reach: 9, prompt: 'Ring the Moon Gate bell', act: () => this.game.ending.begin() }];
    }
    return [];
  }

  wake(id) {
    const { world, hud, sound, view } = this.game;
    if (this.woken.includes(id)) return;
    this.woken.push(id);
    const n = this.bellCount;
    const bell = world.landmarks[id].bell;
    bell.strike();
    world.landmarks.gate.showBells(n);
    world.startRingWave(bell.position);
    sound.bell(1 - n * 0.06);
    sound.addVoice(n);
    const next = BELL_PLACES.filter((b) => !this.woken.includes(b));
    if (next.length) {
      const here = PLACES[id];
      next.sort((a, b) => Math.hypot(PLACES[a].x - here.x, PLACES[a].z - here.z) - Math.hypot(PLACES[b].x - here.x, PLACES[b].z - here.z));
      this.goal = next[0];
    } else {
      this.stage = 'gate';
    }
    const depth = Math.abs(EBB_LEVELS[n]).toFixed(1);
    const at = bell.position;
    const out = new THREE.Vector3(at.x, 0, at.z).normalize();
    view.playScene({
      from: at.clone().addScaledVector(out, 15).add(new THREE.Vector3(0, 2.5, 0)),
      to: at.clone().addScaledVector(out, 34).add(new THREE.Vector3(0, 15, 0)),
      look: at.clone(),
      lookTo: new THREE.Vector3(at.x * 0.2, 28, at.z * 0.2),
      seconds: 7.5,
      done: () => {
        this.game.refreshRoute();
        this.game.save();
      },
    });
    world.tide.wakeBell(n);
    hud.banner(`Tide Bell ${n} of 5`, `${PLACES[id].name} is awake`, n === 5 ? 'The whole sea is leaving. Go down to the Moon Gate.' : `The sea can now fall ${depth} m. New roads are drying out.`, 8);
  }

  restore(saved) {
    this.stage = saved.stage;
    this.woken = saved.woken ?? [];
    this.goal = saved.goal ?? 'choir';
    const { world, sound } = this.game;
    for (const id of this.woken) {
      this.challenges[id].finish();
      world.landmarks[id].bell.setAwake(true);
    }
    world.landmarks.gate.showBells(this.bellCount);
    world.tide.bells = this.bellCount;
    for (let i = 1; i <= this.bellCount; i++) sound.addVoice(i);
  }

  toSave() {
    return { stage: this.stage, woken: this.woken, goal: this.goal };
  }
}
