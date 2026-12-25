// Five bells, five different questions: a song to repeat, a tongue to find, a stair to climb,
// knots to untie and capstans to haul. Each offers its next step and the places to press E.
import * as THREE from 'three';
import { CLAPPER_SPOT } from '../landmarks/old-marrow-whale.js';
import { PLACES } from '../world/atlas-of-places.js';

export function makeBellChallenges(game) {
  return {
    choir: choirSong(game),
    marrow: lostClapper(game),
    candlewick: longStair(game),
    kelpwood: threeKnots(game),
    heron: twoCapstans(game),
  };
}

const ringSpot = (game, id, prompt, reach = 8.5) => ({
  at: game.world.landmarks[id].bell.position,
  reach,
  prompt: prompt ?? `Ring the bell of ${PLACES[id].name.replace(/^The /, 'the ')}`,
  act: () => game.quest.wake(id),
});

/** Listen, then touch the shells in the order the Choir sang them. */
function choirSong(game) {
  const song = [1, 3, 0, 2];
  const state = { heard: false, played: [], solved: false, busyUntil: 0 };
  const choir = () => game.world.landmarks.choir;
  const now = () => game.world.time();
  const sing = (i) => {
    choir().sing(i);
    game.sound.shellTone(i);
  };
  const perform = () => {
    state.heard = true;
    state.played = [];
    state.busyUntil = now() + song.length * 0.75 + 0.3;
    song.forEach((note, k) => game.later(0.35 + k * 0.75, () => sing(note)));
    game.hud.whisper('The Choir sings four notes. Watch which shells light up.');
  };
  return {
    step() {
      const bell = choir().bell.position;
      if (state.solved) return { line: 'Ring the waking bell', target: bell };
      if (!state.heard) return { line: 'Ask the Choir for its song at the coral arch', target: bell };
      return { line: `Touch the shells in the order they sang (${state.played.length}/4)`, target: choir().shells[song[state.played.length]].position };
    },
    interactions() {
      if (state.solved) return [ringSpot(game, 'choir')];
      if (now() < state.busyUntil) return [];
      const list = [{ at: choir().bell.position, reach: 6.5, prompt: state.heard ? 'Hear the song again' : 'Listen to the Choir', act: perform }];
      if (!state.heard) return list;
      choir().shells.forEach((shell, i) => {
        list.push({
          at: shell.position, reach: 4.4, prompt: `Sound the ${shell.name} shell`,
          act: () => {
            sing(i);
            if (song[state.played.length] !== i) {
              state.played = [];
              game.hud.whisper('Not that one. The song starts again.');
              state.busyUntil = now() + 0.95;
              game.later(0.9, perform);
              return;
            }
            state.played.push(i);
            if (state.played.length === song.length) {
              state.solved = true;
              game.sound.chime([0, 4, 7, 12]);
              game.hud.whisper('The reef answers. The bell will ring now.');
              game.refreshRoute();
            }
          },
        });
      });
      return list;
    },
    finish() { state.solved = true; },
  };
}

/** The clapper lies in a pool that is only shallow enough once the tide is out. */
function lostClapper(game) {
  const state = { carrying: false, found: false };
  const site = () => game.world.landmarks.marrow;
  const spot = () => new THREE.Vector3(CLAPPER_SPOT.x, game.world.field.heightAt(CLAPPER_SPOT.x, CLAPPER_SPOT.z), CLAPPER_SPOT.z);
  const covered = () => game.world.tide.sea > spot().y + 1.0;
  return {
    step() {
      if (state.carrying) return { line: 'Hang the clapper and ring the bell', target: site().bell.position };
      if (covered()) return { line: 'The clapper pool is under water. Wait for the ebb, or press T', target: spot() };
      return { line: 'Find the whalebone clapper in the eastern pool', target: spot() };
    },
    interactions() {
      if (state.carrying) return [ringSpot(game, 'marrow', 'Hang the clapper and ring')];
      return [
        { at: spot(), reach: 4.6, prompt: 'Lift the clapper out of the pool', act: () => {
          state.carrying = true;
          site().clapper.visible = false;
          game.sound.chime([0, 7]);
          game.hud.whisper('Heavier than it looks, and warm. Old Marrow is waiting.');
          game.refreshRoute();
        } },
        { at: site().bell.position, reach: 7, prompt: 'Try the bell', act: () => game.hud.whisper('It swings and says nothing. The bell has no tongue.') },
      ];
    },
    finish() {
      state.carrying = true;
      site().clapper.visible = false;
    },
  };
}

function longStair(game) {
  return {
    step() {
      const bell = game.world.landmarks.candlewick.bell.position;
      const p = game.riderPosition();
      const near = Math.hypot(p.x - bell.x, p.z - bell.z) < 60;
      if (near && p.y < 50) return { line: 'Climb the stair to the lighthouse', target: bell };
      return { line: near ? 'Ring the bell, then leap: hold Space to glide' : 'Reach Candlewick and climb its stair', target: bell };
    },
    interactions: () => [ringSpot(game, 'candlewick', undefined, 7.5)],
    finish() {},
  };
}

function threeKnots(game) {
  const wood = () => game.world.landmarks.kelpwood;
  return {
    step() {
      const left = wood().knots.filter((k) => k.tied);
      if (!left.length) return { line: 'The bell is loose. Ring it', target: wood().bell.position };
      const p = game.riderPosition();
      left.sort((a, b) => a.position.y - b.position.y || a.position.distanceTo(p) - b.position.distanceTo(p));
      return { line: `Untie the knots on the kelp platforms (${3 - left.length}/3)`, target: left[0].position };
    },
    interactions() {
      const list = wood().knots.flatMap((k, i) => (k.tied ? [{
        at: k.position, reach: 4.4, prompt: 'Untie the glowing knot',
        act: () => {
          wood().untie(i);
          game.sound.chime([i * 2, i * 2 + 5]);
          game.hud.whisper(['The bell lifts a little.', 'One more and it will hang free.', 'The bell swings free of the mud.'][wood().freed - 1]);
          game.refreshRoute();
        },
      }] : []));
      if (!list.length) list.push(ringSpot(game, 'kelpwood', undefined, 11));
      return list;
    },
    finish() { [0, 1, 2].forEach((i) => wood().untie(i)); },
  };
}

function twoCapstans(game) {
  const ship = () => game.world.landmarks.heron;
  return {
    step() {
      const left = ship().capstans.filter((c) => !c.done);
      if (!left.length) return { line: 'Ring the bell on the main deck', target: ship().bell.position };
      const p = game.riderPosition();
      left.sort((a, b) => a.position.distanceTo(p) - b.position.distanceTo(p));
      return { line: `Climb aboard and turn the capstans (${2 - left.length}/2)`, target: left[0].position };
    },
    interactions() {
      const list = ship().capstans.flatMap((c, i) => (c.done ? [] : [{
        at: c.position, reach: 3.6, prompt: 'Hold to turn the capstan', hold: 2.4,
        progress: () => c.turned,
        work: (dt) => {
          if (Math.random() < dt * 9) game.sound.creak();
          if (ship().turnCapstan(i, dt / 2.4)) {
            game.sound.chime([0, 5]);
            game.hud.whisper(ship().capstans.every((k) => k.done) ? 'The bell is up. Ring it.' : 'The bell rises halfway out of the hold.');
            game.refreshRoute();
          }
        },
      }]));
      if (!list.length) list.push(ringSpot(game, 'heron', undefined, 9));
      return list;
    },
    finish() { ship().capstans.forEach((c) => { c.turned = 1; c.done = true; }); },
  };
}
