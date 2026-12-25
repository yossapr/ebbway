// Rewards for leaving the road: named places to find, pearls that the falling tide uncovers, the
// Millers' sailing race, and the shipwright who turns pearls into a better skiff.
import * as THREE from 'three';
import { ALL_SITES, CURIOSITIES, PLACES } from '../world/atlas-of-places.js';
import { Sculptor } from '../core/shape-sculptor.js';
import { seededRandom, TAU } from '../core/noise-and-math.js';

export const UPGRADES = [
  { id: 'sail', name: 'Broad sail', cost: 6, line: 'A bigger moon on a bigger sail: 17% more speed.' },
  { id: 'keel', name: 'Copper keel', cost: 10, line: 'Holds its line, so sailing into the wind costs less.' },
  { id: 'cloth', name: 'Long kite-cloth', cost: 14, line: 'Two more panels: glide further and sink slower.' },
];
const RACE_GATES = [[318, 292], [372, 262], [432, 224], [474, 172], [488, 112], [470, 40], [454, -20], [470, -108]];
const RACE_PAR = 34;

export class DiscoveriesAndPearls {
  constructor(game) {
    this.game = game;
    this.found = new Set();
    this.pearls = 0;
    this.taken = new Set();
    this.bought = new Set();
    this.race = null;
    this.bestRace = null;
    this.plantPearls();
    this.raiseRaceGates();
  }

  plantPearls() {
    const { field, solids, scene, materials } = this.game.world;
    const rnd = seededRandom(808);
    const spots = [];
    for (const site of Object.values(CURIOSITIES)) for (let i = 0; i < 2; i++) spots.push([site.x + rnd.range(-15, 15), site.z + rnd.range(-15, 15)]);
    for (const [id, dx, dz] of [['tarrow', 9, 4], ['choir', 40, -30], ['marrow', -20, -38], ['candlewick', -9, -4], ['kelpwood', -40, -50], ['heron', 26, 38], ['saltstair', 11, 6]]) spots.push([PLACES[id].x + dx, PLACES[id].z + dz]);
    // The rest lie on the open flats, deeper and deeper towards the Gate.
    for (let i = 0; i < 15; i++) {
      const a = rnd() * TAU;
      const d = 130 + (i / 15) * 330;
      spots.push([Math.sin(a) * d, Math.cos(a) * d]);
    }
    this.spots = spots.map(([x, z]) => {
      const p = { position: new THREE.Vector3(x, 0, z), radius: 0.4 };
      solids.pushOut(p.position, 1.2, field.heightAt(x, z), 2, 0.3);
      p.position.y = solids.floorAt(p.position.x, p.position.z, 200, 0) + 0.9;
      return p;
    });
    const s = new Sculptor(44);
    s.ball(0.27, { color: 0xfff3e6, glow: 1.85, mottle: 0.01 });
    for (const t of [0.3, -0.5]) s.add(new THREE.SphereGeometry(0.52, 14, 8, 0, TAU, 0, 1.1), { at: [0, t > 0 ? -0.42 : -0.5, 0], rot: [t > 0 ? Math.PI : Math.PI - 0.2, 0, 0], color: 0xf4a6a0, top: 0xffe8d8 });
    this.mesh = new THREE.InstancedMesh(s.build(), materials.cloth, this.spots.length);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  raiseRaceGates() {
    const s = new Sculptor(45);
    s.ring(4.2, 0.2, { color: 0xffc861, glow: 2.1, sides: 36 });
    for (let i = 0; i < 8; i++) s.within([Math.cos(i * 0.785) * 4.2, Math.sin(i * 0.785) * 4.2, 0], 0, () => s.ball(0.36, { color: i % 2 ? 0xe2503f : 0xfff0d2, glow: 1.4 }));
    const { world } = this.game;
    this.gates = RACE_GATES.map(([x, z], i) => {
      const mesh = s.mesh(world.materials.painted, { cast: false });
      const next = RACE_GATES[Math.min(i + 1, RACE_GATES.length - 1)];
      const from = RACE_GATES[Math.max(0, i - 1)];
      mesh.position.set(x, 0, z);
      mesh.rotation.y = Math.atan2(next[0] - from[0], next[1] - from[1]);
      mesh.visible = false;
      world.scene.add(mesh);
      return mesh;
    });
  }

  interactions() {
    const { world, riding } = this.game;
    const out = [];
    if (!this.race && riding) {
      const s = world.landmarks.saltstair.start;
      out.push({ at: new THREE.Vector3(s.x, world.field.heightAt(s.x, s.z), s.z), reach: 9, prompt: `Start the Millers' Race${this.bestRace ? ` (best ${this.bestRace.toFixed(1)} s)` : ''}`, act: () => this.startRace() });
    }
    return out;
  }

  startRace() {
    this.race = { time: -3, gate: 0 };
    this.gates.forEach((g) => { g.visible = true; });
    this.game.hud.banner("The Millers' Race", 'Eight rings to the Kelpwood road', `Beat ${RACE_PAR} seconds for five pearls. Shift trims the sail.`, 3.4);
  }

  update(dt) {
    const { world, hud, sound } = this.game;
    const rider = this.game.riderPosition();
    const time = world.time();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    this.spots.forEach((p, i) => {
      const gone = this.taken.has(i);
      const y = p.position.y + Math.sin(time * 1.6 + i) * 0.12;
      m.compose(new THREE.Vector3(p.position.x, y, p.position.z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), time * 0.9 + i), new THREE.Vector3().setScalar(gone ? 0 : 1.15));
      this.mesh.setMatrixAt(i, m);
      if (!gone && Math.hypot(p.position.x - rider.x, p.position.z - rider.z) < (this.game.riding ? 3 : 1.7) && Math.abs(p.position.y - rider.y - 0.7) < 2.4) {
        this.taken.add(i);
        this.pearls++;
        sound.pearl();
        hud.whisper(`Sea pearl. ${this.pearls} in the pouch, ${this.spots.length - this.taken.size} still out there.`);
        for (let k = 0; k < 14; k++) world.nature.dust.puff(p.position.x, y, p.position.z, { size: 0.09, grow: -0.05, life: 0.9, rise: 1.6, spread: 2, fall: 3, color: [1, 0.9, 0.7], alpha: 0.9, glow: true });
      }
    });
    this.mesh.instanceMatrix.needsUpdate = true;

    for (const [id, site] of Object.entries(ALL_SITES)) {
      if (this.found.has(id) || id === 'gate') continue;
      if (Math.hypot(site.x - rider.x, site.z - rider.z) < (site.radius ? site.radius * 0.95 : 27)) {
        this.found.add(id);
        if (this.game.playing) {
          hud.banner('Discovered', site.name, site.lore ?? GREETINGS[id], 6);
          sound.chime([0, 7, 12]);
          this.pearls += site.lore ? 1 : 0;
          this.game.save();
        }
      }
    }
    if (this.race) this.runRace(dt, rider);
  }

  runRace(dt, rider) {
    const { world, hud, sound } = this.game;
    const race = this.race;
    race.time += dt;
    this.gates.forEach((g, i) => {
      g.visible = i >= race.gate;
      g.position.y = Math.max(world.field.heightAt(g.position.x, g.position.z), world.tide.sea) + 3.4;
      g.scale.setScalar(i === race.gate ? 1.12 + Math.sin(world.time() * 5) * 0.05 : 0.82);
    });
    const [x, z] = RACE_GATES[race.gate];
    if (Math.hypot(rider.x - x, rider.z - z) < 6.2) {
      race.gate++;
      sound.chime([race.gate, race.gate + 4]);
    }
    hud.raceClock(race.time, race.gate, RACE_GATES.length);
    if (race.gate === RACE_GATES.length) {
      const first = !this.bestRace || this.bestRace > RACE_PAR;
      const won = race.time <= RACE_PAR;
      this.bestRace = Math.min(this.bestRace ?? Infinity, race.time);
      if (won && first) this.pearls += 5;
      hud.banner(won ? 'Race won' : 'Race finished', `${race.time.toFixed(1)} seconds`, won ? (first ? 'Five pearls from the millers.' : 'Faster than the millers again.') : `The millers do it in ${RACE_PAR}. Try with the wind behind you.`, 5);
      sound.chime([0, 4, 7, 12]);
      this.endRace();
    } else if (race.time > 120 || !this.game.riding) {
      hud.whisper('The race is over. The millers wave anyway.');
      this.endRace();
    }
  }

  endRace() {
    this.race = null;
    this.gates.forEach((g) => { g.visible = false; });
    this.game.hud.raceClock(null);
    this.game.save();
  }

  buyNext() {
    const next = UPGRADES.find((u) => !this.bought.has(u.id));
    if (!next) return 'She is as good as I can make her. Now go and wear her out.';
    if (this.pearls < next.cost) return `${next.name}: ${next.line} Bring me ${next.cost} pearls. You have ${this.pearls}.`;
    this.pearls -= next.cost;
    this.bought.add(next.id);
    this.fitUpgrades();
    this.game.sound.chime([0, 5, 9]);
    this.game.save();
    return `There. ${next.name}. ${next.line}`;
  }

  fitUpgrades() {
    const { skiff, walker } = this.game;
    skiff.upgrades.sail = this.bought.has('sail') ? 1 : 0;
    skiff.upgrades.keel = this.bought.has('keel') ? 1 : 0;
    walker.longCloth = this.bought.has('cloth');
    skiff.sail.scale.set(1, 1, this.bought.has('sail') ? 1.08 : 1);
  }

  remainingLine() {
    const places = Object.keys(ALL_SITES).length - 1 - [...this.found].filter((id) => id !== 'gate').length;
    const pearls = this.spots.length - this.taken.size;
    if (!places && !pearls) return 'Everything found. The sea is yours';
    return `Free roam: ${places} places and ${pearls} pearls unfound`;
  }

  restore(saved) {
    this.found = new Set(saved.found);
    this.taken = new Set(saved.taken);
    this.bought = new Set(saved.bought);
    this.pearls = saved.pearls ?? 0;
    this.bestRace = saved.bestRace ?? null;
    this.fitUpgrades();
  }

  toSave() {
    return { found: [...this.found], taken: [...this.taken], bought: [...this.bought], pearls: this.pearls, bestRace: this.bestRace };
  }
}

const GREETINGS = {
  tarrow: 'Home. Eighty-one chimneys and one clock that has never told the time.',
  choir: 'The reef sings whenever the wind is from the west. Nobody taught it to.',
  marrow: 'He came in on the highest tide ever known, and chose to stay.',
  candlewick: 'One lamp, one keeper, two hundred and eleven steps.',
  kelpwood: 'It stands up when the sea sits down.',
  heron: 'She carried gold, once. Now she carries washing lines, which weigh more.',
  saltstair: 'The sea climbs the hill by bucket and comes down as salt.',
};
