// Puts the world together in order: ground, sea, sky, the great landmarks, the curiosities, then
// the small life between them. Everything later code needs hangs on the object it returns.
import * as THREE from 'three';
import { brineMaterial, paintedMaterial, scatterMaterial, SHARED } from '../core/painted-materials.js';
import { makeCloudNoise, makeSandRipples, makeSeaWaves } from '../core/tileable-textures.js';
import { SeabedHeightfield } from './seabed-heightfield.js';
import { SeabedTerrainMesh } from './seabed-terrain-mesh.js';
import { SeaMirror, TidalSea } from './tidal-sea.js';
import { SkyAndLight } from './sky-sun-and-tide-moon.js';
import { SolidShapes } from './solid-shapes.js';
import { TideClock } from './tide-clock.js';
import { SeabedLife } from './seabed-life.js';
import { RouteLanterns } from './route-lanterns.js';
import { MoonGate } from '../landmarks/moon-gate.js';
import { TarrowQuay } from '../landmarks/tarrow-quay-town.js';
import { CoralChoir } from '../landmarks/coral-choir.js';
import { OldMarrow } from '../landmarks/old-marrow-whale.js';
import { CandlewickLighthouse } from '../landmarks/candlewick-lighthouse.js';
import { KelpwoodVillage } from '../landmarks/kelpwood-village.js';
import { GildedHeron } from '../landmarks/gilded-heron-wreck.js';
import { SaltstairMills } from '../landmarks/saltstair-windmills.js';
import { RoadsideCuriosities } from '../landmarks/roadside-curiosities.js';

const LANDMARK_STEPS = [
  ['gate', 'Raising the Moon Gate', MoonGate],
  ['tarrow', 'Lighting the lamps of Tarrow Quay', TarrowQuay],
  ['choir', 'Tuning the Coral Choir', CoralChoir],
  ['marrow', 'Laying Old Marrow to rest', OldMarrow],
  ['candlewick', 'Winding the Candlewick stair', CandlewickLighthouse],
  ['kelpwood', 'Growing the Kelpwood', KelpwoodVillage],
  ['heron', 'Wrecking the Gilded Heron', GildedHeron],
  ['saltstair', 'Filling the salt pans', SaltstairMills],
  ['curiosities', 'Mislaying curiosities', RoadsideCuriosities],
];

export async function buildWorld(renderer, scene, report) {
  const breathe = (share, line) => {
    report(share, line);
    return new Promise((done) => setTimeout(done, 0));
  };
  await breathe(0.02, 'Letting the sea out');
  const ripples = makeSandRipples(renderer);
  const waves = makeSeaWaves(renderer);
  await breathe(0.08, 'Combing the sand');
  const noise = makeCloudNoise(renderer);
  const field = new SeabedHeightfield();
  await field.build((share) => breathe(0.1 + share * 0.45, 'Shaping the seabed'));

  const size = renderer.getSize(new THREE.Vector2());
  const mirror = new SeaMirror(size.x / 2, size.y / 2);
  const world = {
    scene, field, mirror, noise,
    solids: new SolidShapes(field),
    tide: new TideClock(),
    lamps: [], chimneys: [], brine: [], animated: [],
    materials: {
      painted: paintedMaterial(),
      metal: paintedMaterial({ rough: 0.38, metal: 0.45, wet: 0.4 }),
      cloth: paintedMaterial({ rough: 0.95, side: THREE.DoubleSide }),
      leaf: paintedMaterial({ rough: 0.7, side: THREE.DoubleSide, wet: 0.5 }),
      scatter: scatterMaterial(),
      scatterLeaf: scatterMaterial({ side: THREE.DoubleSide, leaf: true }),
    },
    night: () => SHARED.uNight.value,
    windStrength: () => SHARED.uWind.value.length(),
  };
  const heights = field.makeHeightTexture();
  world.terrain = new SeabedTerrainMesh(field, { paint: field.makeColorTexture(), ripples, waves, noise, mirror: mirror.texture, mirrorMatrix: mirror.matrix });
  scene.add(world.terrain.group);
  world.sea = new TidalSea({ heights, waves, noise, mirror });
  scene.add(world.sea.mesh);
  world.sky = new SkyAndLight(scene, noise);

  world.landmarks = {};
  for (let i = 0; i < LANDMARK_STEPS.length; i++) {
    const [id, line, Landmark] = LANDMARK_STEPS[i];
    await breathe(0.56 + i * 0.035, line);
    world.landmarks[id] = new Landmark(world);
  }
  await breathe(0.88, 'Setting out the route lanterns');
  world.lanterns = new RouteLanterns(world);
  weldBrine(world);
  await breathe(0.9, 'Scattering shells');
  world.life = new SeabedLife(world);
  await breathe(0.97, 'Waiting for the moon');
  return world;
}

function weldBrine(world) {
  const pos = [];
  const color = [];
  const index = [];
  for (const { geometry, color: tint } of world.brine) {
    const base = pos.length / 3;
    const p = geometry.attributes.position;
    const c = new THREE.Color(tint);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      color.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < geometry.index.count; i++) index.push(base + geometry.index.getX(i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  world.scene.add(new THREE.Mesh(g, brineMaterial()));
}
