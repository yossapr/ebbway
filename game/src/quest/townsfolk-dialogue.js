// The people of the coast: who they are, where they stand, and what they say as things change.
import * as THREE from 'three';
import { WalkingFigure } from '../travel/tidekeeper-character.js';
import { dampAngle } from '../core/noise-and-math.js';

const PEOPLE = [
  {
    id: 'oda', name: 'Oda, Harbourmaster', x: 4.5, z: 420, yaw: 2.4,
    look: { coat: 0x26416b, trim: 0xf2c14e, trousers: 0x2b2f3f, boots: 0x2b2430, skin: 0xb97a56, hair: 0xd8d2cc, scarf: null, hat: 'cap', hatColor: 0x26416b, bun: true },
    say: ({ quest }) => {
      if (quest.stage === 'meet') return [
        'There you are, Tidekeeper. Look at that sea. Three metres of ebb, and then it loses heart and comes back.',
        'It used to go all the way out. Five Tide Bells called it, one for each road, and they have all fallen asleep.',
        'Wake one and the sea falls further. Every bell opens roads that nobody living has walked.',
        'Take the skiff: she rolls on sand and floats when it floods. And take this moon horn. Press T and the tide will turn for you.',
        'The Coral Choir is closest. But you are the Tidekeeper. Any road you like.',
      ];
      if (quest.stage === 'gate') return ['Listen. No waves. In sixty years I have never heard no waves.', 'The Gate is dry to its feet. Go on. Ring it before the sea remembers itself.'];
      if (quest.stage === 'free') return ['High water, low water, and you in between. That is how it should be.', 'I still have your place at the table, you know. When you are done finding things.'];
      return [`${quest.bellCount} of five. The clock on the hill has started to swing further than its own numbers.`, 'If a road is drowned, blow the horn or sail over it. Water is only another kind of road.'];
    },
  },
  {
    id: 'marrec', name: 'Marrec, Shipwright', x: 41, z: 436, yaw: 1.2,
    look: { coat: 0xb5743a, trim: 0xf6ead4, trousers: 0x3b4a58, boots: 0x3a2a22, skin: 0xe2aa80, hair: null, beard: 0x8a4a2a, scarf: null, hat: 'wool', hatColor: 0x2b8f92 },
    say: ({ discoveries }) => ['Pearls make the best varnish, the best glue and the best reason to get up early.', discoveries.buyNext()],
  },
  {
    id: 'pell', name: 'Pell, aged nine', x: -309, z: 409, yaw: 0.6, scale: 0.68,
    look: { coat: 0xf0b03c, trim: 0xe2503f, trousers: 0x2f6f78, boots: 0xe2503f, skin: 0xd99a72, hair: 0x3a2a26, scarf: null, long: true },
    say: () => ['I painted that one. And that one. That one is a whale, but upside down.', 'If you jump from somewhere really high and hold Space, the kite-cloth catches. I am not allowed. You are.'],
  },
  {
    id: 'sef', name: 'Sef, who listens', x: -489, z: 141, yaw: -1.6,
    look: { coat: 0x9a5fb0, trim: 0xffe0c8, trousers: 0x4a3a5a, boots: 0x4a2f28, skin: 0x8a5a40, hair: 0x2b2430, scarf: null, long: true },
    say: ({ quest }) => (quest.woken.includes('choir') ? ['It has not stopped humming since. I have not slept. It is wonderful.'] : ['Stand under the arch and ask. The reef will sing you four notes.', 'Then give them back, in the same order. It only wants to know that somebody was paying attention.']),
  },
  {
    id: 'ysolde', name: 'Ysolde, Lightkeeper', x: 45, z: -533, yaw: 2.9,
    look: { coat: 0x3f7f7a, trim: 0xfdf3df, trousers: 0x2b2f3f, boots: 0x3a2a22, skin: 0xf0c4a0, hair: 0xb5532e, scarf: null, bun: true },
    say: () => ['Two hundred and eleven steps. I counted them once, going up. Going down I use the kite.', 'From the top you can see every road at once. Look before you choose one.'],
  },
  {
    id: 'nima', name: 'Nima, Kelp-cutter', x: 379, z: -300, yaw: 1.1,
    look: { coat: 0x6f8f3f, trim: 0xe8d692, trousers: 0x4a4a2a, boots: 0x3a2a22, skin: 0xa86f4c, hair: 0x2b2430, scarf: null, hat: 'straw', hatColor: 0x2b8f92 },
    say: ({ quest }) => (quest.woken.includes('kelpwood') ? ['You untied my good knots. All right. It does sound pretty.'] : ['We tied the bell down in the year of the big storm. Three knots, three platforms.', 'The first bridge starts on the west side. Mind your head on the kelp.']),
  },
  {
    id: 'bram', name: 'Bram, innkeeper of the Heron', x: 531, z: 119, yaw: -1.4,
    look: { coat: 0xc9483f, trim: 0xffd98a, trousers: 0x4a3a34, boots: 0x2b2430, skin: 0xe9b48c, hair: 0x5b3a29, beard: 0x5b3a29, scarf: null },
    say: () => ['Up the gangway, stranger. The deck slopes, so drink from the uphill side of the cup.', 'The bell is down in the hold. Turn both capstans, one on the bow and one by the stern stair, and up she comes.'],
  },
  {
    id: 'dov', name: 'Dov, Miller', x: 306, z: 358, yaw: 2.6,
    look: { coat: 0xf0e2d2, trim: 0xe8614f, trousers: 0x8a7a6a, boots: 0x4a2f28, skin: 0xe2aa80, hair: 0xf6f0e8, beard: 0xf6f0e8, scarf: null, hat: 'straw', hatColor: 0xe8614f },
    say: ({ discoveries }) => [discoveries.bestRace ? `Best so far, ${discoveries.bestRace.toFixed(1)} seconds. My aunt was faster, but she had goats.` : 'See the red banner? Drive the skiff under it and we will race you round to the Kelpwood road.', 'The air goes straight up over these pans. A kite-cloth hangs here half the morning.'],
  },
];

export class Townsfolk {
  constructor(game) {
    this.game = game;
    const { world } = game;
    this.people = PEOPLE.map((person, i) => {
      const figure = new WalkingFigure(world.materials, person.look);
      const y = world.solids.floorAt(person.x, person.z, 200, 0);
      figure.root.position.set(person.x, y, person.z);
      figure.root.rotation.y = person.yaw;
      figure.root.scale.setScalar(person.scale ?? 1);
      figure.enter(world.scene);
      return { ...person, figure, offset: i * 1.9, position: new THREE.Vector3(person.x, y, person.z), met: false };
    });
    this.talking = null;
  }

  find(id) {
    return this.people.find((p) => p.id === id);
  }

  interactions() {
    return this.people.map((p) => ({ at: p.position, reach: 4.4, prompt: `Talk to ${p.name.split(',')[0]}`, act: () => this.talk(p) }));
  }

  talk(person) {
    this.talking = { person, lines: person.say(this.game), index: 0 };
    person.met = true;
    this.game.sound.murmur(person.offset);
    this.show();
  }

  show() {
    const { person, lines, index } = this.talking;
    this.game.hud.dialogue(person.name, lines[index], index + 1, lines.length);
  }

  /** Moves the talk on; true while it still holds the player's attention. */
  advance() {
    const t = this.talking;
    if (!t) return false;
    t.index++;
    if (t.index < t.lines.length) {
      this.game.sound.murmur(t.person.offset + t.index);
      this.show();
      return true;
    }
    this.talking = null;
    this.game.hud.dialogue(null);
    if (t.person.id === 'oda') this.game.quest.meetHarbourmaster();
    return false;
  }

  update(dt) {
    const at = this.game.riderPosition();
    for (const p of this.people) {
      const d = Math.hypot(at.x - p.position.x, at.z - p.position.z);
      p.figure.root.visible = d < 170;
      if (d > 170) continue;
      const facing = d < 7 ? Math.atan2(p.position.x - at.x, p.position.z - at.z) : p.yaw;
      p.figure.root.rotation.y = dampAngle(p.figure.root.rotation.y, facing, 4, dt);
      p.figure.pose(dt, { speed: 0, offset: p.offset, reaching: this.talking?.person === p });
    }
  }
}
