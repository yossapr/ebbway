// Words on the screen: the task card, prompts, banners, dialogue, and the travel panel that
// changes with how you are moving.
import { ChartOfTheTidelands } from './chart-of-the-tidelands.js';
import { drawBellRail, drawFlagline, drawMinimap, drawTideStaff } from './porthole-flagline-tidestaff.js';
import { dress } from './planks-rope-and-sailcloth.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor(game) {
    this.game = game;
    this.chart = new ChartOfTheTidelands(game.world);
    this.frame = 0;
    this.bannerTime = 0;
    this.whisperTime = 0;
    this.last = {};
    for (const [id, kind, seed] of [['task-card', 'hanging', 3], ['travel-panel', 'cloth', 5], ['prompt', 'tag', 9], ['banner', 'streamer', 1], ['dialogue', 'letter', 12]]) dress($(id), kind, seed);
    dress($('dialogue').children[0], 'nameboard', 14);
    $('dialogue').addEventListener('click', () => game.townsfolk.advance());
  }

  show(on) {
    $('hud').classList.toggle('hidden', !on);
  }

  set(id, html) {
    if (this.last[id] === html) return;
    this.last[id] = html;
    $(id).innerHTML = html;
  }

  banner(kicker, title, line, seconds = 5) {
    const b = $('banner');
    [b.children[0].textContent, b.children[1].textContent, b.children[2].textContent] = [kicker, title, line];
    b.classList.add('on');
    this.bannerTime = seconds;
  }

  whisper(line, seconds = 4.2) {
    $('whisper').textContent = line;
    $('whisper').classList.add('on');
    this.whisperTime = seconds;
  }

  dialogue(name, line, index, count) {
    const d = $('dialogue');
    d.classList.toggle('on', Boolean(name));
    $('travel-panel').classList.toggle('hidden', Boolean(name));
    if (!name) return;
    this.prompt(null);
    d.children[0].textContent = name;
    d.children[1].textContent = line;
    d.children[2].innerHTML = `${index} of ${count} <kbd>E</kbd>`;
  }

  prompt(item) {
    const p = $('prompt');
    p.classList.toggle('on', Boolean(item));
    if (!item) return;
    this.set('prompt', `<kbd>E</kbd>${item.prompt}${item.hold ? '<u></u>' : ''}`);
    if (item.hold && p.lastElementChild) p.lastElementChild.style.width = `${(item.progress?.() ?? 0) * 100}%`;
  }

  raceClock(time, gate, gates) {
    $('race-clock').textContent = time === null ? '' : time < 0 ? Math.ceil(-time) : `${time.toFixed(1)} s, ring ${Math.min(gate + 1, gates)}/${gates}`;
  }

  cinema(on) {
    $('cinema').classList.toggle('on', on);
    this.show(!on);
  }

  endingCard(stats) {
    this.game.menus.ending(stats);
  }

  update(dt) {
    const { game } = this;
    this.frame++;
    this.bannerTime -= dt;
    if (this.bannerTime < 0) $('banner').classList.remove('on');
    this.whisperTime -= dt;
    if (this.whisperTime < 0) $('whisper').classList.remove('on');
    this.chart.keepUp();
    if (game.map.open) game.map.draw();
    if (this.frame % 2 === 0) {
      drawMinimap($('minimap'), game, this.chart);
      drawFlagline($('compass'), game);
    } else {
      drawTideStaff($('tide-staff'), game.world.tide);
      drawBellRail($('bell-rail'), game.quest);
    }
    if (this.frame % 6) return;
    this.taskCard();
    this.travelPanel();
    this.set('pearl-count', String(game.discoveries.pearls));
  }

  taskCard() {
    const { quest } = this.game;
    const o = quest.objective();
    const at = this.game.riderPosition();
    const away = o.target ? Math.round(Math.hypot(o.target.x - at.x, o.target.z - at.z)) : null;
    this.set('task-title', o.place ?? o.title);
    this.set('task-line', `${o.line}${away !== null ? ` <b>${away} m</b>` : ''}`);
  }

  travelPanel() {
    const { game } = this;
    const { walker, skiff } = game;
    const hasHorn = game.quest.stage !== 'meet';
    const horn = game.world.tide.horn > 0 ? `${Math.ceil(game.world.tide.horn)}s` : 'Turn tide';
    const key = (k, words) => `<span><kbd>${k}</kbd>${words}</span>`;
    let html;
    if (game.riding) {
      const where = { road: 'on the causeway', sand: 'on open sand', water: 'afloat' }[skiff.surface];
      const help = skiff.windHelp();
      html = `<div class="mode"><span>Sand-skiff</span><em>${Math.round(skiff.speed * 3.6)}<small> km/h</small></em></div>
        <small>${where}, ${help > 1.08 ? 'wind behind' : help < 0.86 ? 'against the wind' : 'wind abeam'}</small>
        <div class="bar"><i style="width:${Math.round(skiff.gust * 100)}%"></i></div>
        <div class="keys">${key('Shift', 'Gust')}${key('T', horn)}${key('F', 'Step off')}${key('M', 'Map')}</div>`;
    } else {
      const doing = { ground: walker.speed > 5 ? 'Running' : walker.speed > 0.5 ? 'Walking' : 'On foot', air: 'In the air', glide: 'Gliding', swim: 'Swimming' }[walker.mode];
      html = `<div class="mode"><span>${doing}</span><em>${Math.round(walker.speed * 3.6)}<small> km/h</small></em></div>
        <div class="bar"><i style="width:${Math.round(walker.breath * 100)}%"></i></div>
        <div class="keys">${key('Shift', 'Run')}${key('Space', walker.mode === 'air' || walker.mode === 'glide' ? 'Glide' : 'Jump')}${hasHorn ? key('T', horn) : key('M', 'Map')}${key('R', 'Call skiff')}</div>`;
    }
    this.set('travel-panel', html);
  }
}
