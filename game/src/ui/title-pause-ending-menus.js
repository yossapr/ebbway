// Title screen, pause card with settings, and the card shown when the great tide has come home.
import { journeyFile, settingsFile } from '../core/journey-save-file.js';
import { dress } from './planks-rope-and-sailcloth.js';

const KEYS = [['W A S D', 'Walk, sail and steer'], ['Mouse', 'Look (click to capture)'], ['Shift', 'Run, or catch a gust'], ['Space', 'Jump; hold in the air to glide'], ['E', 'Use, talk, board'], ['F', 'Step on or off the skiff'], ['T', 'Moon horn: turn the tide'], ['R', 'Whistle for the skiff'], ['M', 'Map'], ['Q / C', 'Turn the camera'], ['Esc', 'Pause']];

export class TitlePauseEndingMenus {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('menu');
  }

  get open() {
    return this.root.classList.contains('on');
  }

  close() {
    this.root.className = '';
    this.root.innerHTML = '';
  }

  draw(html, shade, actions) {
    this.root.className = shade ? 'on shade' : 'on';
    this.root.innerHTML = html;
    for (const [id, act] of Object.entries(actions)) this.root.querySelector(`[data-act="${id}"]`)?.addEventListener('click', act);
    const card = this.root.querySelector('.card');
    this.root.querySelectorAll('button').forEach((button, i) => dress(button, !button.classList.contains('quiet') ? 'arrow' : card ? 'arrowWood' : 'arrowBlue', 30 + i));
    if (card) dress(card, 'notice', 60);
    this.root.querySelector('button')?.focus({ preventScroll: true });
  }

  title() {
    const saved = journeyFile.load();
    const progress = saved?.quest?.stage === 'free' ? 'the tide is home' : `${saved?.quest?.woken?.length ?? 0} of 5 bells`;
    this.draw(`<div class="title"><h1>EBBWAY</h1><p>The roads beneath the tide</p><div class="post">
      ${saved ? `<button data-act="resume">Continue, ${progress}</button>` : ''}
      <button data-act="begin" class="${saved ? 'quiet' : ''}">${saved ? 'Begin again' : 'Begin'}</button>
      <button data-act="keys" class="quiet">Controls and settings</button></div></div>`, false, {
      resume: () => this.game.start(saved),
      begin: () => {
        journeyFile.clear();
        this.game.start(null);
      },
      keys: () => this.pause(true),
    });
  }

  pause(fromTitle = false) {
    const s = this.game.settings;
    this.draw(`<div class="card"><h1>${fromTitle ? 'Controls and settings' : 'Slack water'}</h1>
      <div class="keys">${KEYS.map(([k, w]) => `<span><kbd>${k}</kbd>${w}</span>`).join('')}</div>
      <label>Picture <select name="quality">${['low', 'medium', 'high'].map((q) => `<option ${q === s.quality ? 'selected' : ''}>${q}</option>`).join('')}</select></label>
      <label>Mouse speed <input name="sensitivity" type="range" min="0.3" max="2.5" step="0.1" value="${s.sensitivity}"></label>
      <label>Invert look <input name="invert" type="checkbox" ${s.invert ? 'checked' : ''}></label>
      <label>Sound <input name="volume" type="range" min="0" max="1" step="0.05" value="${s.volume}"></label>
      <label>Music <input name="music" type="range" min="0" max="1" step="0.05" value="${s.music}"></label>
      <button data-act="back">${fromTitle ? 'Back' : 'Return to the shore'}</button>
      ${fromTitle ? '' : `<button data-act="road" class="quiet">Stuck? Go back to the nearest road</button>
      <button data-act="quit" class="quiet">Save and go to the title</button>`}</div>`, true, {
      back: () => (fromTitle ? this.title() : this.game.resume()),
      road: () => {
        this.game.travel.returnToRoad();
        this.game.resume();
      },
      quit: () => {
        this.game.save();
        location.reload();
      },
    });
    for (const input of this.root.querySelectorAll('select, input')) {
      input.addEventListener('input', () => {
        s[input.name] = input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
        if (input.name === 'quality') s.chosen = true;
        settingsFile.save(s);
        this.game.applySettings();
      });
    }
  }

  ending(stats) {
    this.game.pauseWorld(true);
    this.game.hud.bannerTime = 0;
    this.draw(`<div class="card"><h1>The tide keeps time again</h1>
      <p>The sea came home through the Moon Gate, and went out again, and came home. The bells of the Ebbway ring for it twice a day. Somebody has to walk the roads between.</p>
      <div class="stats">${stats.map(([value, name]) => `<div><b>${value}</b>${name}</div>`).join('')}</div>
      <p>Thank you for playing. The coast stays open: every road, pearl and place you have not found is still out there.</p>
      <button data-act="roam">Keep roaming</button></div>`, true, { roam: () => this.game.resume() });
  }
}
