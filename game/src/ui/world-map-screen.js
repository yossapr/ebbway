// The full map: the live chart let into the harbour's chart table, every road drawn dry or drowned
// for this minute's sea, and beside it the slate where the tide table and the task are chalked up.
// Click a bell to make it the goal, and pick the low road or the high one to reach it.
import { ChartOfTheTidelands, CHART_SIZE, drawPlaceIcon } from './chart-of-the-tidelands.js';
import { BELL_PLACES, CURIOSITIES, PLACES } from '../world/atlas-of-places.js';
import { ROADS } from '../world/ebb-routes.js';
import { EBB_LEVELS } from '../world/tide-clock.js';
import { seededRandom, TAU } from '../core/noise-and-math.js';
import { PAINT, paintBell, paintPlank, paintRope, paintStud } from './planks-rope-and-sailcloth.js';
import { LETTERS, PLAIN } from './shipwright-lettering.js';

const INK = PAINT.ink;
const { chalk: CHALK, yellow: YELLOW } = PAINT;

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
      const row = this.wayRows?.find((r) => e.clientX > r.x && e.clientX < r.x + r.w && e.clientY > r.y && e.clientY < r.y + r.h);
      if (row) this.game.chooseWay(row.way);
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
    const side = Math.min(h - 56, w * 0.6);
    const slateW = Math.min(430, w - side - 100);
    const gap = Math.min(44, (w - side - slateW) / 3);
    const mapX = (w - side - slateW - gap) / 2;
    const mapY = (h - side) / 2;
    return { w, h, side, mapX, mapY, slateX: mapX + side + gap, slateY: mapY - 6, slateW, slateH: side + 12 };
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
    ctx.drawImage(this.tableFor(L, dpr), 0, 0, L.w, L.h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(L.mapX, L.mapY, L.side, L.side);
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
    this.drawSlate(L.slateX + 26, L.slateY + 20, L.slateW - 52, L.slateH - 40);
  }

  /** The table itself, painted once for each window size: planks, and a framed slate. */
  tableFor(L, dpr) {
    const key = `${L.w} ${L.h} ${dpr}`;
    if (this.tableKey === key) return this.table;
    this.tableKey = key;
    this.table = document.createElement('canvas');
    this.table.width = Math.round(L.w * dpr);
    this.table.height = Math.round(L.h * dpr);
    const ctx = this.table.getContext('2d');
    ctx.scale(dpr, dpr);
    const rows = Math.ceil(L.h / 88);
    for (let i = 0; i < rows; i++) paintPlank(ctx, -30 - (i % 3) * 20, (i * L.h) / rows - 1, L.w + 90, L.h / rows + 3, { color: i % 2 ? '#6b4629' : '#75502f', seed: 70 + i, nails: false });
    const shade = ctx.createRadialGradient(L.w / 2, L.h / 2, L.h * 0.35, L.w / 2, L.h / 2, L.w * 0.65);
    shade.addColorStop(0, 'rgba(14,8,4,0)');
    shade.addColorStop(1, 'rgba(14,8,4,0.62)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, L.w, L.h);
    const { slateX: x, slateY: y, slateW: w, slateH: h } = L;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = PAINT.slate;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    // Old chalk, never quite wiped away.
    const rnd = seededRandom(31);
    for (let i = 0; i < 26; i++) {
      const [cx, cy, r] = [x + rnd() * w, y + rnd() * h, 40 + rnd() * 90];
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(210,226,220,${0.02 + rnd() * 0.05})`);
      g.addColorStop(1, 'rgba(210,226,220,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    }
    paintPlank(ctx, x - 6, y - 9, w + 12, 21, { color: PAINT.hull, seed: 81, nails: false });
    paintPlank(ctx, x - 6, y + h - 13, w + 12, 21, { color: PAINT.hull, seed: 82, nails: false });
    for (const px of [x + 1, x + w - 1]) {
      ctx.save();
      ctx.translate(px, y + h / 2);
      ctx.rotate(Math.PI / 2);
      paintPlank(ctx, -h / 2 + 8, -10, h - 16, 20, { color: PAINT.hull, seed: 83 + px, nails: false });
      ctx.restore();
    }
    for (const [px, py] of [[x + 2, y + 1], [x + w - 2, y + 1], [x + 2, y + h - 3], [x + w - 2, y + h - 3]]) paintStud(ctx, px, py, 6);
    this.layRopeEdge(ctx, L);
    return this.table;
  }

  /** The chart is held down by a rope and four brass studs. */
  layRopeEdge(ctx, L) {
    const [x0, y0, x1, y1] = [L.mapX - 7, L.mapY - 7, L.mapX + L.side + 7, L.mapY + L.side + 7];
    paintRope(ctx, [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], 11);
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) paintStud(ctx, x, y, 12);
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
    const { ways } = game;
    const other = ways && (route === ways.high.points ? ways.low : ways.high).points;
    ctx.lineCap = ctx.lineJoin = 'round';
    const strokes = [[12, '#4a140a', [], route], [8, '#e8401f', [], route], [2.6, '#fff6e6', [1, 13], route]];
    // The road not taken: yellow, for a change of mind.
    if (other) strokes.unshift([9, '#4a3208', [], other], [5.5, YELLOW, [], other]);
    for (const [width, color, dash, points] of strokes) {
      ctx.beginPath();
      points.forEach((p, i) => {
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

  label(text, x, y, size, color = INK, font = LETTERS) {
    const { ctx } = this;
    ctx.font = `${size}px ${font}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = size * 0.34;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(244,239,226,0.95)';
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
      if (known) this.label(site.name, x, y + 22, 14.5);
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
        ctx.strokeStyle = id === goal ? '#e8401f' : '#fff';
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
      this.label(p.name, x, y + 41, 19.5);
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
      ctx.fillStyle = i === 0 ? '#e8401f' : i % 2 ? '#d9a441' : '#f4efe2';
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    this.label('N', x, y - 38, 18);
  }

  /** The fork in the journey: a short road the tide can take, or a long one it cannot. */
  drawWays(x, py, w, k, say) {
    const { ctx, game } = this;
    const { tide } = game.world;
    this.wayRows = [];
    if (!game.ways) return py;
    say('Choose your way', x, py, 24 * k);
    py += 9 * k;
    const chosen = game.route === game.ways.high.points ? 'high' : 'low';
    const turn = tide.flooding || tide.turning ? 'wait for the ebb' : `floods in ${Math.ceil(tide.secondsToTurn)} s`;
    for (const [way, key, name, note] of [
      ['low', '1', 'Low road', game.ways.low.seabed > 60 ? turn : 'dry for now'],
      ['high', '2', 'High road', game.ways.high.seabed > 260 ? turn : 'only fords flood'],
    ]) {
      const on = way === chosen;
      const color = on ? '#e8401f' : YELLOW;
      this.wayRows.push({ way, x: x - 6, y: py, w: w + 12, h: 33 * k });
      if (on) {
        ctx.beginPath();
        ctx.roundRect(x - 7, py + 1, w + 14, 31 * k, 5);
        ctx.fillStyle = 'rgba(232,64,31,0.24)';
        ctx.fill();
      }
      paintStud(ctx, x + 12 * k, py + 16.500 * k, 11 * k, color);
      ctx.font = `${17 * k}px ${LETTERS}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = on ? '#fff6e6' : '#2b1608';
      ctx.fillText(key, x + 12 * k, py + 22 * k);
      const wide = say(name, x + 32 * k, py + 23 * k, 20 * k);
      const far = say(`${Math.round(game.ways[way].length / 10) * 10} m`, x + 32 * k + wide + 10 * k, py + 23 * k, 20 * k, YELLOW);
      say(note, x + 32 * k + wide + far + 22 * k, py + 22 * k, 15 * k, CHALK, PLAIN);
      py += 34 * k;
    }
    return py + 23 * k;
  }

  /** Chalked beside the chart: the task, the tide table, a key and the tally. */
  drawSlate(x, y, w, h) {
    const { ctx, game } = this;
    const { tide } = game.world;
    const { quest, discoveries } = game;
    const k = Math.min(h / 690, w / 330);
    const say = (words, px, py, size, color = CHALK, font = LETTERS) => {
      ctx.font = font === PLAIN ? `700 ${size}px ${PLAIN}` : `${size}px ${font}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = color;
      ctx.fillText(words, px, py);
      return ctx.measureText(words).width;
    };
    const wrap = (words, px, py, size) => {
      ctx.font = `700 ${size}px ${PLAIN}`;
      let line = '';
      for (const word of words.split(' ')) {
        const longer = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(longer).width > w) {
          say(line, px, py, size, CHALK, PLAIN);
          py += size * 1.3;
          line = word;
        } else line = longer;
      }
      say(line, px, py, size, CHALK, PLAIN);
      return py + size * 1.3;
    };
    const chalkLine = (ax, ay, bx, by, width = 2, color = 'rgba(232,239,233,0.75)') => {
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      for (let i = 1; i <= 8; i++) ctx.lineTo(ax + ((bx - ax) * i) / 8, ay + ((by - ay) * i) / 8 + Math.sin(i * 2.3 + ay) * 0.9);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    let py = y + 40 * k;
    say('Ebbway', x, py, 50 * k);
    py += 26 * k;
    say('Chart of the Tidelands', x, py, 19 * k, YELLOW);
    py += 15 * k;
    chalkLine(x, py, x + w, py);

    py += 34 * k;
    const task = quest.objective();
    const tab = say('Task: ', x, py, 24 * k, '#ff8a6b');
    say(task.title, x + tab, py, 24 * k);
    py += 26 * k;
    py = wrap(task.place ? `${task.place}. ${task.line}.` : `${task.line}.`, x, py, 17 * k);
    BELL_PLACES.forEach((id, i) => {
      const bx = x + w * ((i + 0.5) / 5);
      const goal = quest.stage === 'bells' && id === quest.goal;
      if (goal) {
        ctx.beginPath();
        ctx.ellipse(bx, py + 25 * k, 27 * k, 29 * k, 0.1, 0.3, TAU + 0.1);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ff8a6b';
        ctx.stroke();
      }
      paintBell(ctx, bx, py + 5 * k, 19 * k, { awake: quest.woken.includes(id) });
    });
    py += 66 * k;
    chalkLine(x, py, x + w, py);

    // The tide table: a staff in the middle of the slate's width, one step for each bell.
    py += 32 * k;
    say('Tide table', x, py, 24 * k);
    py += 16 * k;
    const metre = 6.1 * k;
    const step = w / 6;
    const deep = py + 18 * metre;
    const seaY = py - Math.min(0, tide.sea) * metre;
    ctx.fillStyle = 'rgba(70,178,178,0.5)';
    ctx.beginPath();
    ctx.moveTo(x, deep + 10 * k);
    for (let i = 0; i <= 40; i++) ctx.lineTo(x + (w * i) / 40, seaY + Math.sin(i * 0.9 + performance.now() / 500) * 2);
    ctx.lineTo(x + w, deep + 10 * k);
    ctx.fill();
    EBB_LEVELS.forEach((level, i) => {
      const [ax, ay] = [x + i * step, py - level * metre];
      const reached = i <= tide.bells;
      chalkLine(ax + 3, ay, ax + step - 3, ay, reached ? 5 : 2, reached ? YELLOW : 'rgba(232,239,233,0.6)');
      if (i) chalkLine(ax, py - EBB_LEVELS[i - 1] * metre, ax, ay, 2, 'rgba(232,239,233,0.45)');
      say(Math.abs(level).toFixed(1), ax + 6, ay - 7 * k, 18 * k, reached ? YELLOW : 'rgba(232,239,233,0.75)');
    });
    py = wrap(`Sea at \u2212${Math.abs(tide.sea).toFixed(1)} metres. Every bell lets it fall further.`, x, deep + 32 * k, 16 * k);
    chalkLine(x, py, x + w, py);

    py += 29 * k;
    py = this.drawWays(x, py, w, k, say);
    for (const [color, dash, words] of [...(game.ways ? [] : [['#e8401f', [], 'Your marked route']]), ['#fff2cf', [], 'Road, dry now'], ['#8fe6e0', [3, 9], 'Road, under water']]) {
      ctx.beginPath();
      ctx.moveTo(x + 4, py - 6 * k);
      ctx.lineTo(x + 46 * k, py - 6 * k);
      ctx.setLineDash(dash);
      ctx.lineWidth = 7 * k;
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.setLineDash([]);
      say(words, x + 62 * k, py, 18 * k);
      py += 25 * k;
    }
    const foot = y + h - 4 * k;
    say(`${discoveries.found.size}/20 places   ${discoveries.taken.size}/${discoveries.spots.length} pearls`, x, foot - 23 * k, 21 * k, YELLOW);
    say('Click a bell for the goal, 1 or 2 for the way.', x, foot, 15.5 * k, CHALK, PLAIN);
  }
}
