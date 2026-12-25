// The full map: the live chart on a paper sheet, every road drawn dry or drowned for this minute's
// sea, the marked route, the tide table and the task. Click a bell to make it the goal.
import { ChartOfTheTidelands, CHART_SIZE, drawPlaceIcon } from './chart-of-the-tidelands.js';
import { BELL_PLACES, CURIOSITIES, PLACES } from '../world/atlas-of-places.js';
import { ROADS } from '../world/ebb-routes.js';
import { EBB_LEVELS } from '../world/tide-clock.js';
import { TAU } from '../core/noise-and-math.js';

const SERIF = '"Palatino Linotype", "Book Antiqua", Georgia, serif';
const SANS = '"Segoe UI", "Trebuchet MS", sans-serif';
const INK = '#20323f';

export class WorldMapScreen {
  constructor(game, chart) {
    this.game = game;
    this.chart = chart;
    this.root = document.getElementById('world-map');
    this.canvas = document.getElementById('map-sheet');
    this.ctx = this.canvas.getContext('2d');
    this.hover = null;
    this.canvas.addEventListener('mousemove', (e) => { this.hover = this.placeUnder(e); });
    this.canvas.addEventListener('click', (e) => {
      const id = this.placeUnder(e);
      if (id && this.game.quest.chooseGoal(id)) this.game.sound.chime([0, 7]);
    });
  }

  get open() {
    return !this.root.classList.contains('hidden');
  }

  toggle(show = !this.open) {
    this.root.classList.toggle('hidden', !show);
    if (show) this.game.sound.paper();
  }

  layout() {
    const [w, h] = [innerWidth, innerHeight];
    const sheetH = h * 0.94;
    const sheetW = Math.min(w * 0.96, sheetH * 1.56);
    const x = (w - sheetW) / 2;
    const y = (h - sheetH) / 2;
    const pad = sheetH * 0.035;
    const side = sheetH - pad * 2;
    return { w, h, x, y, sheetW, sheetH, pad, side, mapX: x + pad, mapY: y + pad };
  }

  project(x, z) {
    const { mapX, mapY, side } = this.layout();
    const crop = 0.055;
    const f = (v) => (ChartOfTheTidelands.toChart(v) / CHART_SIZE - crop) / (1 - crop * 2);
    return [mapX + f(x) * side, mapY + f(z) * side];
  }

  placeUnder(e) {
    for (const [id, p] of Object.entries(PLACES)) {
      const [x, y] = this.project(p.x, p.z);
      if (Math.hypot(e.clientX - x, e.clientY - y) < 34) return id;
    }
    return null;
  }

  draw() {
    const { ctx, canvas, game } = this;
    const L = this.layout();
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(L.w * dpr) || canvas.height !== Math.round(L.h * dpr)) {
      canvas.width = Math.round(L.w * dpr);
      canvas.height = Math.round(L.h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, L.w, L.h);
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 40;
    ctx.fillStyle = '#f6e7c6';
    ctx.beginPath();
    ctx.roundRect(L.x, L.y, L.sheetW, L.sheetH, 14);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#b98a42';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(L.x + 7, L.y + 7, L.sheetW - 14, L.sheetH - 14, 9);
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(L.mapX, L.mapY, L.side, L.side, 8);
    ctx.clip();
    const crop = CHART_SIZE * 0.055;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.chart.canvas, crop, crop, CHART_SIZE - crop * 2, CHART_SIZE - crop * 2, L.mapX, L.mapY, L.side, L.side);
    this.drawRoads();
    this.drawRoute();
    this.drawPlaces();
    this.drawTraveller();
    this.drawRose(L.mapX + L.side - 62, L.mapY + 66);
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(L.mapX, L.mapY, L.side, L.side, 8);
    ctx.stroke();
    this.drawLedger(L.mapX + L.side + L.pad * 1.1, L.mapY, L.x + L.sheetW - L.mapX - L.side - L.pad * 2.1, L.side);
  }

  drawRoads() {
    const { ctx, game } = this;
    const { sea } = game.world.tide;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const road of ROADS) {
      const [n] = [road.samples.length];
      // Dry stretches are solid paving; drowned ones a dashed line of soundings.
      for (const wet of [true, false]) {
        ctx.beginPath();
        let pen = false;
        for (let i = 0; i < n; i++) {
          const under = sea - road.samples[i][1] > 0.4;
          if (under !== wet) {
            pen = false;
            continue;
          }
          const [x, y] = this.project(road.samples[i][0], road.samples[i][2]);
          if (pen) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
          pen = true;
        }
        if (wet) {
          ctx.setLineDash([3, 8]);
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(214,250,246,0.85)';
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.lineWidth = 7;
          ctx.strokeStyle = 'rgba(60,44,34,0.75)';
          ctx.stroke();
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#fff2cf';
          ctx.stroke();
        }
      }
    }
  }

  drawRoute() {
    const { ctx, game } = this;
    const route = game.route;
    if (!route?.length) return;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [width, color, dash] of [[11, '#5a2417', []], [7, '#ff6a48', []], [2.4, '#fff3dc', [1, 13]]]) {
      ctx.beginPath();
      route.forEach((p, i) => {
        const [x, y] = this.project(p[0], p[2]);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.setLineDash(dash);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  label(text, x, y, size, color = INK, font = SERIF) {
    const { ctx } = this;
    ctx.font = `700 ${size}px ${font}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = size * 0.28;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,246,226,0.94)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  drawPlaces() {
    const { ctx, game } = this;
    game.discoveries.spots.forEach((p, i) => {
      if (game.discoveries.taken.has(i) || p.position.y < game.world.tide.sea) return;
      const [x, y] = this.project(p.position.x, p.position.z);
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, TAU);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#c4566a';
      ctx.stroke();
    });
    for (const [id, site] of Object.entries(CURIOSITIES)) {
      const [x, y] = this.project(site.x, site.z);
      const known = game.discoveries.found.has(id);
      ctx.save();
      ctx.translate(x, y);
      drawPlaceIcon(ctx, 'dot', known ? 1.35 : 1.1, known ? '#ffd27a' : 'rgba(255,246,226,0.75)');
      ctx.restore();
      if (known) this.label(site.name, x, y + 20, 13.5);
      else this.label('?', x, y + 4.500, 11);
    }
    const goal = game.quest.stage === 'bells' ? game.quest.goal : game.quest.stage === 'gate' ? 'gate' : null;
    for (const [id, p] of Object.entries(PLACES)) {
      const [x, y] = this.project(p.x, p.z);
      const awake = game.quest.woken.includes(id);
      ctx.save();
      ctx.translate(x, y);
      if (id === goal || id === this.hover) {
        ctx.beginPath();
        ctx.arc(0, 0, 27 + Math.sin(performance.now() / 260) * 2.5, 0, TAU);
        ctx.lineWidth = 4;
        ctx.strokeStyle = id === goal ? '#ff5a3c' : '#fff';
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, TAU);
      ctx.fillStyle = awake ? '#ffd27a' : '#fff5de';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      drawPlaceIcon(ctx, p.icon, 1.35, p.tint);
      ctx.restore();
      this.label(p.name, x, y + 40, 18);
    }
  }

  drawTraveller() {
    const { ctx, game } = this;
    if (!game.riding) {
      const [sx, sy] = this.project(game.skiff.position.x, game.skiff.position.z);
      ctx.save();
      ctx.translate(sx, sy);
      drawPlaceIcon(ctx, 'skiff', 1.2, '#6fe0d2');
      ctx.restore();
    }
    const at = game.riderPosition();
    const [x, y] = this.project(at.x, at.z);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-game.riderYaw());
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(12, 13);
    ctx.lineTo(0, 7);
    ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.fillStyle = '#e2503f';
    ctx.strokeStyle = '#fff6e2';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  drawRose(x, y) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i / 8) * TAU);
      const long = i % 2 ? 20 : 34;
      ctx.beginPath();
      ctx.moveTo(0, -long);
      ctx.lineTo(6, 0);
      ctx.lineTo(-6, 0);
      ctx.fillStyle = i === 0 ? '#ff5a3c' : i % 2 ? '#dcb979' : '#fff5de';
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    this.label('N', x, y - 38, 18);
  }

  /** The right-hand page: task, tide table, legend, tally. */
  drawLedger(x, y, w, h) {
    const { ctx, game } = this;
    const { tide } = game.world;
    const text = (s, px, py, size, color = INK, font = SERIF, weight = 700) => {
      ctx.font = `${weight} ${size}px ${font}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = color;
      ctx.fillText(s, px, py);
    };
    const wrap = (s, px, py, size, maxWidth, step) => {
      ctx.font = `600 ${size}px ${SANS}`;
      let line = '';
      for (const word of s.split(' ')) {
        if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) {
          text(line, px, py, size, INK, SANS, 600);
          line = word;
          py += step;
        } else line = line ? `${line} ${word}` : word;
      }
      text(line, px, py, size, INK, SANS, 600);
      return py + step;
    };
    const rule = (py) => {
      ctx.fillStyle = '#b98a42';
      ctx.fillRect(x, py, w, 2);
    };
    const k = h / 700;
    let py = y + 34 * k;
    text('EBBWAY', x, py, 40 * k);
    py += 25 * k;
    text('Chart of the Tidelands', x, py, 18 * k, '#7a5a30');
    py += 14 * k;
    rule(py);
    py += 30 * k;
    const task = game.quest.objective();
    text('TASK', x, py, 14 * k, '#d8452b', SANS);
    py += 26 * k;
    text(task.title, x, py, 24 * k);
    py += 26 * k;
    py = wrap(task.place ? `${task.place}. ${task.line}.` : `${task.line}.`, x, py, 16.5 * k, w, 22 * k);
    py += 4 * k;
    BELL_PLACES.forEach((id, i) => {
      ctx.save();
      ctx.translate(x + 15 * k + i * 40 * k, py + 12 * k);
      ctx.beginPath();
      ctx.arc(0, 0, 15 * k, 0, TAU);
      ctx.fillStyle = game.quest.woken.includes(id) ? '#ffcb52' : '#e8d6b0';
      ctx.fill();
      ctx.lineWidth = id === game.quest.goal && game.quest.stage === 'bells' ? 3.5 : 1.5;
      ctx.strokeStyle = id === game.quest.goal && game.quest.stage === 'bells' ? '#ff5a3c' : INK;
      ctx.stroke();
      drawPlaceIcon(ctx, PLACES[id].icon, 0.95 * k, PLACES[id].tint);
      ctx.restore();
    });
    py += 48 * k;
    rule(py);
    py += 29 * k;
    text('TIDE TABLE', x, py, 14 * k, '#d8452b', SANS);
    py += 14 * k;
    // Depth bars: one for each bell, the current sea drawn across them.
    const barH = 116 * k;
    const deepest = 18;
    EBB_LEVELS.forEach((level, i) => {
      const bx = x + (i * w) / 6;
      const bw = w / 6 - 6;
      const open = i <= tide.bells;
      ctx.fillStyle = open ? '#e9c98d' : '#e6d9bb';
      ctx.fillRect(bx, py, bw, (Math.abs(level) / deepest) * barH);
      ctx.strokeStyle = i === tide.bells ? '#ff5a3c' : '#a88b5c';
      ctx.lineWidth = i === tide.bells ? 3 : 1;
      ctx.strokeRect(bx, py, bw, (Math.abs(level) / deepest) * barH);
      text(Math.abs(level).toFixed(1), bx + 2, py + (Math.abs(level) / deepest) * barH + 15 * k, 13 * k, open ? INK : '#a08a66', SANS);
    });
    const seaY = py + (Math.abs(Math.min(0, tide.sea)) / deepest) * barH;
    ctx.fillStyle = 'rgba(45,160,170,0.42)';
    ctx.fillRect(x, seaY, w, barH - (seaY - py) + 2);
    ctx.fillStyle = '#1d7f86';
    ctx.fillRect(x, seaY - 1.5, w, 3);
    py += barH + 27 * k;
    py = wrap(`Sea at \u2212${Math.abs(tide.sea).toFixed(1)} m. Each bell lets it fall further and dries new roads.`, x, py, 15 * k, w, 20 * k);
    rule(py - 4 * k);
    py += 24 * k;
    const legend = [
      [() => { ctx.fillStyle = '#5a2417'; ctx.fillRect(x, py - 9 * k, 34, 9); ctx.fillStyle = '#ff6a48'; ctx.fillRect(x + 2, py - 7 * k, 30, 5); }, 'Your marked route'],
      [() => { ctx.fillStyle = INK; ctx.fillRect(x, py - 9 * k, 34, 8); ctx.fillStyle = '#fff2cf'; ctx.fillRect(x + 1, py - 7.500 * k, 32, 4.500); }, 'Road, dry now'],
      [() => { ctx.fillStyle = '#4bb0b0'; ctx.fillRect(x, py - 11 * k, 34, 12); ctx.fillStyle = '#e6fffb'; for (let i = 0; i < 4; i++) ctx.fillRect(x + 2 + i * 9, py - 6 * k, 4, 3); }, 'Road, under water'],
    ];
    for (const [draw, words] of legend) {
      draw();
      text(words, x + 44, py, 15 * k, INK, SANS, 600);
      py += 23 * k;
    }
    const foot = y + h - 6 * k;
    text(`${game.discoveries.found.size}/20 places   ${game.discoveries.taken.size}/${game.discoveries.spots.length} pearls`, x, foot - 24 * k, 16 * k, '#7a5a30', SANS);
    text('Click a bell to set the route.  M closes', x, foot, 14 * k, '#7a5a30', SANS, 600);
  }
}
