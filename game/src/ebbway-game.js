// The game itself: ties the world, the traveller, the quest and the screens together each frame.
import * as THREE from 'three';
import { KeyboardMouseInput } from './core/keyboard-mouse-input.js';
import { journeyFile, settingsFile } from './core/journey-save-file.js';
import { SHARED } from './core/painted-materials.js';
import { PicturePipeline } from './core/picture-pipeline.js';
import { damp, smoothstep } from './core/noise-and-math.js';
import { TidekeeperTravel } from './travel/tidekeeper-travel.js';
import { FollowCamera } from './travel/follow-camera.js';
import { WindLampsAndWildlife } from './world/wind-lamps-and-wildlife.js';
import { findDryRoute, nearestRoadNode, routePolyline, surveyWay } from './world/ebb-routes.js';
import { FiveBellsQuest } from './quest/five-bells-quest.js';
import { DiscoveriesAndPearls } from './quest/discoveries-and-pearls.js';
import { Townsfolk } from './quest/townsfolk-dialogue.js';
import { GreatTideEnding } from './quest/great-tide-ending.js';
import { TideMusicAndSounds } from './audio/tide-music-and-sounds.js';
import { Hud } from './ui/hud-task-prompts-dialogue.js';
import { WorldMapScreen } from './ui/world-map-screen.js';
import { TitlePauseEndingMenus } from './ui/title-pause-ending-menus.js';

const QUALITY = {
  low: { scale: 0.7, shadow: 1024, reach: 90, contact: false, shafts: false, mirror: 0, detail: 0.6, life: 0.45, samples: 0 },
  medium: { scale: 0.9, shadow: 2048, reach: 130, contact: true, shafts: true, mirror: 0.35, detail: 0.85, life: 0.75, samples: 2 },
  high: { scale: 1, shadow: 4096, reach: 165, contact: true, shafts: true, mirror: 0.5, detail: 1, life: 1, samples: 4 },
};

export class EbbwayGame {
  constructor(renderer, scene, world) {
    this.renderer = renderer;
    this.scene = scene;
    this.world = world;
    this.settings = settingsFile.load();
    this.way = 'low';
    this.sound = new TideMusicAndSounds();
    this.input = new KeyboardMouseInput(renderer.domElement);
    this.view = new FollowCamera(world, innerWidth / innerHeight);
    this.picture = new PicturePipeline(renderer);
    this.playing = false;
    this.frozen = false;
    this.route = null;
    this.routeClock = 0;
    this.titleTime = 0;
    this.ringWave = -1;
    this.errands = [];
    world.time = () => SHARED.uTime.value;
    world.updraft = (p) => this.updraftAt(p);
    world.startRingWave = (at) => {
      SHARED.uRing.value.set(at.x, at.z, 0, 1);
      this.ringWave = 0;
    };
    world.nature = new WindLampsAndWildlife(world);
    this.travel = new TidekeeperTravel(this);
    this.townsfolk = new Townsfolk(this);
    this.discoveries = new DiscoveriesAndPearls(this);
    this.quest = new FiveBellsQuest(this);
    this.ending = new GreatTideEnding(this);
    this.menus = new TitlePauseEndingMenus(this);
    this.hud = new Hud(this);
    this.map = new WorldMapScreen(this, this.hud.chart);
    this.applySettings();
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.playing) this.save(); });
    addEventListener('pagehide', () => { if (this.playing) this.save(); });
  }

  get walker() { return this.travel.walker; }
  get skiff() { return this.travel.skiff; }
  get riding() { return this.travel.riding; }
  riderPosition() { return this.travel.position; }
  riderYaw() { return this.travel.yaw; }
  boardSkiffAt(x, z, yaw) { this.travel.boardAt(x, z, yaw); }

  // ---- starting, saving, settings ----

  start(saved) {
    this.sound.wake();
    this.applySettings();
    this.menus.close();
    if (saved) this.restore(saved);
    this.playing = true;
    this.input.enabled = true;
    this.hud.show(true);
    this.view.scene = null;
    this.view.yaw = this.travel.yaw;
    this.view.snapTo(this.travel.position);
    this.refreshRoute();
    this.discoveries.found.add('tarrow');
    if (!saved) this.hud.banner('Tarrow Quay, low water', 'The sea has forgotten how to leave', 'Find Oda the harbourmaster by the harbour gate.', 6);
    this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
  }

  save() {
    const { sky, tide } = this.world;
    journeyFile.save({
      version: 1, way: this.way, hour: sky.hour, sea: tide.sea, flooding: tide.flooding,
      travel: this.travel.toSave(), quest: this.quest.toSave(), discoveries: this.discoveries.toSave(),
    });
  }

  restore(saved) {
    this.way = saved.way ?? 'low';
    this.world.sky.hour = saved.hour ?? 7.4;
    this.discoveries.restore(saved.discoveries ?? {});
    this.quest.restore(saved.quest);
    this.world.tide.flooding = Boolean(saved.flooding);
    this.world.tide.sea = saved.sea ?? this.world.tide.sea;
    this.travel.restore(saved.travel);
  }

  resume() {
    this.menus.close();
    this.pauseWorld(false);
    this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
  }

  pauseWorld(paused) {
    this.frozen = paused;
    this.input.enabled = !paused;
    if (paused) this.input.release();
  }

  applySettings() {
    const q = QUALITY[this.settings.quality] ?? QUALITY.high;
    this.quality = q;
    this.picture.samples = q.samples;
    this.picture.contact = q.contact;
    this.picture.shafts = q.shafts;
    this.world.mirror.enabled = q.mirror > 0;
    this.world.sea.material.uniforms.uMirrorOn.value = q.mirror > 0 ? 1 : 0;
    this.world.life.density = q.life;
    if (this.shadowSize !== q.shadow) {
      this.world.sky.setShadowQuality(q.shadow, q.reach);
      this.shadowSize = q.shadow;
      // The new shadow map is drawn next frame; the mirror must not borrow it before then.
      this.world.mirror.warm = false;
    }
    this.view.sensitivity = this.settings.sensitivity;
    this.view.invert = this.settings.invert;
    this.sound.setVolume(this.settings.volume, this.settings.music);
    this.resize();
  }

  resize() {
    const ratio = Math.min(devicePixelRatio || 1, 1.5) * this.quality.scale;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(innerWidth, innerHeight, false);
    const [w, h] = [Math.max(1, Math.floor(innerWidth * ratio)), Math.max(1, Math.floor(innerHeight * ratio))];
    this.picture.resize(w, h);
    const m = this.quality.mirror || 0.1;
    this.world.mirror.resize(Math.ceil(w * m), Math.ceil(h * m));
    this.view.camera.aspect = innerWidth / innerHeight;
    this.view.camera.updateProjectionMatrix();
  }

  // ---- the route ----

  /** Finds the way that is passable at this minute's tide and lays the ribbon along it. */
  refreshRoute() {
    const o = this.quest.objective();
    if (!o.target) {
      this.route = null;
      this.ways = null;
      this.world.lanterns.showRoute(null);
      return;
    }
    const at = this.riderPosition();
    const { field, tide } = this.world;
    const goal = o.target;
    this.ways = null;
    if (Math.hypot(goal.x - at.x, goal.z - at.z) < 34) {
      this.route = Math.hypot(goal.x - at.x, goal.z - at.z) > 7 ? routePolyline(at, [], goal, (x, z) => field.heightAt(x, z)) : null;
    } else {
      const from = nearestRoadNode(at.x, at.z);
      const survey = (keepHigh) => {
        const legs = o.node && from !== o.node ? findDryRoute(from, o.node, tide.sea, this.riding, keepHigh) : [];
        return surveyWay(routePolyline(at, legs, goal, (x, z) => field.heightAt(x, z)), legs);
      };
      const [low, high] = [survey(false), survey(true)];
      // Only a real fork is worth offering.
      if (Math.abs(low.length - high.length) > 40) this.ways = { low, high };
      this.route = (this.ways && this.way === 'high' ? high : low).points;
    }
    this.world.lanterns.showRoute(this.route);
    this.routeClock = 0;
  }

  /** The low road is short and drowns; the high road is long and patient. */
  chooseWay(way) {
    if (!this.ways || this.way === way) return;
    this.way = way;
    this.sound.chime(way === 'high' ? [0, 4] : [4, 0]);
    this.refreshRoute();
  }

  /** Rising air over the salt pans, the coral pipes and the sun-warmed stack. */
  updraftAt(p) {
    let lift = 0;
    for (const [x, z, r, power] of [[350, 425, 70, 4.4], [-525, 120, 75, 3.6], [40, -570, 44, 3.2], [0, 0, 80, 5]]) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < r) lift = Math.max(lift, smoothstep(r, r * 0.4, d) * power * smoothstep(95, 70, p.y));
    }
    return lift;
  }

  /** Runs something after some seconds of play, so a pause pauses it too. */
  later(seconds, act) {
    this.errands.push({ due: seconds, act });
  }

  runErrands(dt) {
    for (const errand of this.errands) errand.due -= dt;
    const ready = this.errands.filter((errand) => errand.due <= 0);
    this.errands = this.errands.filter((errand) => errand.due > 0);
    ready.forEach((errand) => errand.act());
  }

  /** If the machine stays slow for two spells running, steps the picture down and says so. */
  watchPace(seconds) {
    const { settings } = this;
    if (settings.chosen || settings.quality === 'low' || document.hidden) return;
    // The first seconds are spent compiling shaders, so they do not count.
    this.pace = this.pace ?? { time: -4, frames: 0, slow: 0 };
    this.pace.time += seconds;
    if (this.pace.time > 0) this.pace.frames++;
    if (this.pace.time < 3) return;
    const rate = this.pace.frames / this.pace.time;
    const slow = rate < 32 ? this.pace.slow + 1 : 0;
    this.pace = { time: slow > 1 ? -2 : 0, frames: 0, slow: slow % 2 };
    if (slow < 2) return;
    settings.quality = settings.quality === 'high' ? 'medium' : 'low';
    this.applySettings();
    this.hud.whisper(`Picture set to ${settings.quality} for a smoother ride. Change it under Esc.`, 6);
  }

  // ---- every frame ----

  frame(dt) {
    const { input } = this;
    if (this.playing) this.readScreenKeys();
    const step = this.frozen ? 0 : dt;
    SHARED.uTime.value += step;
    if (this.playing && !this.frozen) this.play(step);
    else if (!this.playing) this.titleShot(dt);
    this.world.tide.advance(step);
    this.drawWorld(step);
    if (this.playing) {
      this.hud.update(dt);
      if (!this.frozen) this.watchPace((performance.now() - (this.lastFrame ?? performance.now())) / 1000);
    }
    this.lastFrame = performance.now();
    input.endFrame();
  }

  readScreenKeys() {
    const { input } = this;
    if (this.ending.running) return;
    if (this.map.open && input.pressed('Digit1')) this.chooseWay('low');
    if (this.map.open && input.pressed('Digit2')) this.chooseWay('high');
    if (input.pressed('KeyM', 'Tab') && !this.menus.open) {
      this.map.toggle();
      this.pauseWorld(this.map.open);
      if (!this.map.open) this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
    }
    if (input.pressed('Escape')) {
      if (this.map.open) {
        this.map.toggle(false);
        this.pauseWorld(false);
      } else if (!this.menus.open) {
        this.pauseWorld(true);
        this.save();
        this.menus.pause();
      }
    }
  }

  play(dt) {
    const { input, world, view } = this;
    this.runErrands(dt);
    const busy = this.townsfolk.talking || view.scene || this.ending.running;
    if (this.townsfolk.talking && input.pressed('KeyE', 'Space', 'Enter')) this.townsfolk.advance();
    else if (!busy) this.travel.act(dt, input);
    this.travel.move(dt, busy ? null : input);
    if (!busy && input.pressed('KeyT') && this.quest.stage !== 'meet') this.blowHorn();
    this.townsfolk.update(dt);
    this.discoveries.update(dt);
    this.ending.update(dt);
    world.sky.advance(dt);
    view.follow(dt, input, this.travel);

    this.routeClock += dt;
    if (this.routeClock > 1.1) this.refreshRoute();
    this.autosave = (this.autosave ?? 0) + dt;
    if (this.autosave > 20 && !busy) {
      this.autosave = 0;
      this.save();
    }
    const p = this.travel.position;
    const shore = 1 - smoothstep(0, 9, Math.abs(world.tide.sea - world.field.heightAt(p.x, p.z)));
    this.sound.listen({ shore: Math.max(0.14, shore), wind: world.windStrength(), speed: this.travel.speed, riding: this.riding, afloat: this.skiff.afloat, gliding: this.travel.gliding, night: world.night() });
  }

  blowHorn() {
    if (!this.world.tide.blowMoonHorn()) {
      this.hud.whisper('The horn is still warm. Give the moon a moment.');
      return;
    }
    this.sound.moonHorn();
    const p = this.riderPosition();
    this.world.startRingWave(p);
    this.hud.whisper(this.world.tide.flooding ? 'The moon dips. The sea is coming in.' : 'The moon climbs. The sea is going out.');
    this.routeClock = 99;
  }

  titleShot(dt) {
    this.titleTime += dt;
    const a = Math.sin(this.titleTime * 0.03) * 0.1;
    const { camera } = this.view;
    camera.position.set(30 + a * 60, 10.5, 442 + a * 20);
    camera.lookAt(-30 + a * 90, 27, 0);
    if (camera.fov !== 50) {
      camera.fov = 50;
      camera.updateProjectionMatrix();
    }
    this.travel.idle(dt);
    this.townsfolk.update(dt);
  }

  drawWorld(dt) {
    const { world, renderer, scene } = this;
    const { camera } = this.view;
    const time = SHARED.uTime.value;
    if (this.ringWave >= 0) {
      this.ringWave += dt;
      SHARED.uRing.value.z = this.ringWave * 62;
      SHARED.uRing.value.w = Math.max(0, 1 - this.ringWave / 9);
      if (this.ringWave > 9) this.ringWave = -1;
    }
    SHARED.uSea.value = world.tide.sea;
    const p = this.travel.position;
    SHARED.uFocus.value.set(p.x, p.y + 1.1, p.z, this.playing && !this.riding && !this.view.scene ? 1 : 0);
    SHARED.uWetline.value = world.tide.wetline;
    for (const thing of world.animated) thing.animate(dt, time);
    world.nature.update(dt, camera.position, this.travel);
    camera.updateMatrixWorld();
    const ahead = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    world.sky.update(camera.position.clone().addScaledVector(ahead, this.quality.reach * 0.55), world.tide.ebb, this.ending.moonHeight);
    world.terrain.chooseDetail(camera.position, this.quality.detail);
    world.life.showNear(camera.position);
    world.sea.follow(camera.position, world.tide.sea);
    this.picture.finalPass.uniforms.uUnder.value = damp(this.picture.finalPass.uniforms.uUnder.value, 0, 5, dt);
    renderer.info.reset();
    world.mirror.render(renderer, scene, camera, world.tide.sea, [world.sea.mesh]);
    this.picture.render(scene, camera);
  }

  journeySummary() {
    const t = this.travel;
    const minutes = Math.round(t.log.seconds / 60);
    return [
      [`${(t.log.walked / 1000).toFixed(1)} km`, 'on foot'], [`${(t.log.sailed / 1000).toFixed(1)} km`, 'by skiff'], [`${(t.log.glided / 1000).toFixed(1)} km`, 'under the kite'],
      [`${this.discoveries.found.size}/20`, 'places found'], [`${this.discoveries.taken.size}/${this.discoveries.spots.length}`, 'pearls'], [`${minutes} min`, 'on the road'],
    ];
  }
}
