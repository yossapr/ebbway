// Starts the renderer, builds the world behind the loading card, then hands over to the game.
import * as THREE from 'three';
import { buildWorld } from './world/build-world.js';
import { EbbwayGame } from './ebbway-game.js';
import { hangLettering } from './ui/shipwright-lettering.js';
import { hangSharedTextures } from './ui/planks-rope-and-sailcloth.js';

const loading = document.getElementById('loading');

function makeRenderer() {
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('world-view'), antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  renderer.setSize(innerWidth, innerHeight, false);
  return renderer;
}

async function openTheGates() {
  hangSharedTextures();
  await hangLettering();
  const renderer = makeRenderer();
  const scene = new THREE.Scene();
  const world = await buildWorld(renderer, scene, (share, line) => {
    document.getElementById('loading-bar').style.width = `${Math.round(share * 100)}%`;
    if (line) document.getElementById('loading-line').textContent = line;
  });
  const game = new EbbwayGame(renderer, scene, world);
  game.menus.title();
  let last = performance.now();
  let frames = 0;
  const turn = (now) => {
    requestAnimationFrame(turn);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    game.frame(dt);
    frames++;
    if (frames === 3) loading.classList.add('done');
    window.ebbway = { game, frames };
  };
  requestAnimationFrame(turn);
}

openTheGates().catch((error) => {
  console.error(error);
  loading.classList.remove('done');
  document.getElementById('loading-line').textContent = `This browser could not open the world: ${error.message}. EBBWAY needs WebGL 2.`;
});
