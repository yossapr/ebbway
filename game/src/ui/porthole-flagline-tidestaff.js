// The instruments: a brass porthole onto the chart, a line of signal flags for a compass, the
// striped tide staff with its moon, and the five bells under the task board.
import { ChartOfTheTidelands, CHART_SIZE, drawPlaceIcon } from './chart-of-the-tidelands.js';
import { ALL_SITES, BELL_PLACES, CURIOSITIES, PLACES } from '../world/atlas-of-places.js';
import { FIELD_SIZE } from '../world/seabed-heightfield.js';
import { EBB_LEVELS } from '../world/tide-clock.js';
import { clamp, lerp, TAU, wrapAngle } from '../core/noise-and-math.js';
import { PAINT, paintBell, paintPlank, paintRope, paintStud } from './planks-rope-and-sailcloth.js';
import { LETTERS } from './shipwright-lettering.js';

const WHITE = PAINT.white;
const DARK = '#1c2a2d';

export function drawMinimap(canvas, game, chart) {
  const ctx = canvas.getContext('2d');
  const S = canvas.width;
  const R = S / 2 - 40;
  const at = game.riderPosition();
  const yaw = game.view.yaw;
  const metres = game.riding ? 205 : 140;
  const scale = R / metres;
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fillStyle = '#123';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.rotate(yaw);
  const px = FIELD_SIZE / CHART_SIZE;
  ctx.save();
  ctx.scale(scale * px, scale * px);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(chart.canvas, -ChartOfTheTidelands.toChart(at.x), -ChartOfTheTidelands.toChart(at.z));
  ctx.restore();

  const route = game.route;
  if (route?.length > 1) {
    for (const [width, color] of [[13, WHITE], [8, '#e8401f']]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let i = 0; i < route.length; i += 2) ctx.lineTo((route[i][0] - at.x) * scale, (route[i][2] - at.z) * scale);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
  const mark = (x, z, draw, cling) => {
    let mx = (x - at.x) * scale;
    let mz = (z - at.z) * scale;
    const d = Math.hypot(mx, mz);
    if (d > R - 26) {
      if (!cling) return;
      mx *= (R - 26) / d;
      mz *= (R - 26) / d;
    }
    ctx.save();
    ctx.translate(mx, mz);
    ctx.rotate(-yaw);
    draw();
    ctx.restore();
  };
  game.discoveries.spots.forEach((p, i) => {
    if (!game.discoveries.taken.has(i)) mark(p.position.x, p.position.z, () => { ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#d0707c'; ctx.stroke(); });
  });
  for (const id of Object.keys(CURIOSITIES)) if (game.discoveries.found.has(id)) mark(ALL_SITES[id].x, ALL_SITES[id].z, () => drawPlaceIcon(ctx, 'dot', 1.6, WHITE));
  for (const place of Object.values(PLACES)) mark(place.x, place.z, () => drawPlaceIcon(ctx, place.icon, 2.1, place.tint));
  if (!game.riding) mark(game.skiff.position.x, game.skiff.position.z, () => drawPlaceIcon(ctx, 'skiff', 1.8, '#57c4b8'), true);
  const goal = game.quest.objective().target;
  if (goal) {
    const beat = 1 + Math.sin(performance.now() / 240) * 0.12;
    mark(goal.x, goal.z, () => { ctx.scale(beat, beat); ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(13, 0); ctx.lineTo(0, 17); ctx.lineTo(-13, 0); ctx.closePath(); ctx.fillStyle = '#e8401f'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = WHITE; ctx.stroke(); }, true);
  }
  ctx.restore();

  // The traveller, always in the middle, facing where they face.
  ctx.save();
  ctx.rotate(yaw - game.riderYaw());
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(13, 14);
  ctx.lineTo(0, 7);
  ctx.lineTo(-13, 14);
  ctx.closePath();
  ctx.fillStyle = WHITE;
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fill();
  ctx.restore();

  paintPortholeRim(ctx, R, yaw);
  ctx.restore();
}

/** Cast brass with eight bolts, and a pennant that always flies north. */
function paintPortholeRim(ctx, R, yaw) {
  const rim = ctx.createLinearGradient(-R, -R, R, R);
  for (const [at, color] of [[0, '#fff0b8'], [0.22, '#e0ab48'], [0.5, '#a36f22'], [0.72, '#d9a441'], [1, '#6b4414']]) rim.addColorStop(at, color);
  ctx.lineWidth = 26;
  ctx.strokeStyle = '#2b1a10';
  ctx.beginPath();
  ctx.arc(0, 0, R + 11, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 21;
  ctx.strokeStyle = rim;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(58,32,10,0.6)';
  ctx.beginPath();
  ctx.arc(0, 0, R + 3, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 8; i++) paintStud(ctx, Math.cos((i + 0.5) * 0.7854) * (R + 12), Math.sin((i + 0.5) * 0.7854) * (R + 12), 6.500, '#8d5c1c');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [letter, a] of [['E', Math.PI / 2], ['S', Math.PI], ['W', -Math.PI / 2], ['N', 0]]) {
    const north = letter === 'N';
    ctx.save();
    ctx.translate(Math.sin(a + yaw) * (R + 9), -Math.cos(a + yaw) * (R + 9));
    if (north) {
      ctx.beginPath();
      ctx.moveTo(-17, -21);
      ctx.lineTo(17, -21);
      ctx.lineTo(17, 24);
      ctx.lineTo(0, 13);
      ctx.lineTo(-17, 24);
      ctx.closePath();
      ctx.fillStyle = PAINT.red;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#3a0f07';
      ctx.stroke();
    }
    ctx.font = `${north ? 32 : 25}px ${LETTERS}`;
    ctx.fillStyle = north ? WHITE : '#2b1a10';
    ctx.fillText(letter, 0, north ? -1 : 2);
    ctx.restore();
  }
}

/** Signal flags on a line strung across the sky: they slide along it as you turn. */
export function drawFlagline(canvas, game) {
  const ctx = canvas.getContext('2d');
  const { width: W, height: H } = canvas;
  const at = game.riderPosition();
  const time = performance.now() / 1000;
  const span = 1.45;
  ctx.clearRect(0, 0, W, H);
  const lineY = (x) => 58 - 62 * ((x - W / 2) / (W / 2)) ** 2;
  const line = [];
  for (let x = 6; x <= W - 6; x += 22) line.push([x, lineY(x)]);
  paintRope(ctx, line, 8);
  const xOf = (bearing) => W / 2 + (wrapAngle(bearing + game.view.yaw) / span) * (W / 2);
  const inside = (x) => x > 84 && x < W - 84;
  /** Hangs a piece of cloth from the line at x and lets the wind have it. */
  const flag = (x, wide, long, color, cut, draw) => {
    ctx.save();
    ctx.translate(x, lineY(x) + 3);
    ctx.transform(1, 0, Math.sin(time * 2.1 + x * 0.013) * 0.09, 1, 0, 0);
    ctx.beginPath();
    ctx.moveTo(-wide / 2, 0);
    ctx.lineTo(wide / 2, 0);
    if (cut === 'point') ctx.lineTo(0, long);
    else {
      ctx.lineTo(wide / 2, long);
      if (cut === 'fork') ctx.lineTo(0, long - 17);
      ctx.lineTo(-wide / 2, long);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(32,22,16,0.85)';
    ctx.stroke();
    draw?.();
    ctx.restore();
  };
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 16; i++) {
    const x = xOf((i / 16) * TAU);
    if (!inside(x)) continue;
    if (i % 4) flag(x, 20, 25, i % 2 ? WHITE : PAINT.red, 'point');
    else {
      const letter = ['N', 'E', 'S', 'W'][i / 4];
      flag(x, 50, 54, letter === 'N' ? PAINT.red : WHITE, 'square', () => {
        ctx.font = `40px ${LETTERS}`;
        ctx.fillStyle = letter === 'N' ? WHITE : DARK;
        ctx.fillText(letter, 0, 30);
      });
    }
  }
  const bearing = (t) => Math.atan2(t.x - at.x, -(t.z - at.z));
  const { target, node } = game.quest.objective();
  for (const [id, p] of Object.entries(PLACES)) {
    const x = xOf(bearing(p));
    if ((target && id === node) || Math.hypot(p.x - at.x, p.z - at.z) < 70 || !inside(x)) continue;
    flag(x, 58, 74, p.tint, 'fork', () => {
      ctx.translate(0, 29);
      drawPlaceIcon(ctx, p.icon, 1.9, WHITE);
    });
  }
  if (target) {
    const x = clamp(xOf(bearing(target)), 90, W - 90);
    flag(x, 70, 118, '#e8401f', 'fork', () => {
      ctx.fillStyle = WHITE;
      ctx.fillRect(-33, 74, 66, 9);
      ctx.translate(0, 40);
      drawPlaceIcon(ctx, PLACES[node]?.icon ?? 'dot', 2.7, WHITE);
    });
  }
  paintStud(ctx, W / 2, lineY(W / 2) - 1, 9);
}

/** A striped staff standing in the sea, one band a metre. The sign rides on the water. */
export function drawTideStaff(canvas, tide) {
  const ctx = canvas.getContext('2d');
  const { width: W, height: H } = canvas;
  const time = performance.now() / 1000;
  const METRE = 27;
  const zero = 66;
  const poleX = 214;
  const depthY = (level) => zero - level * METRE;
  const foot = depthY(-18);
  ctx.clearRect(0, 0, W, H);

  // The moon goes up as the water goes down.
  const moonY = lerp(300, 66, tide.ebb);
  ctx.save();
  ctx.translate(92, moonY);
  const face = ctx.createRadialGradient(-12, -14, 4, 0, 0, 40);
  face.addColorStop(0, '#fffaf0');
  face.addColorStop(1, '#c9c2c6');
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, TAU);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(28,42,45,0.8)';
  ctx.stroke();
  ctx.fillStyle = 'rgba(120,118,136,0.4)';
  for (const [x, y, r] of [[-10, 8, 9], [13, -8, 6], [6, 16, 5], [-14, -12, 4]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.rotate(0.32);
  for (const [width, color] of [[10, 'rgba(28,42,45,0.8)'], [5, '#ffe2a0']]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 62, 15, 0, -0.55, Math.PI + 0.55);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(28,16,8,0.9)';
  ctx.fillRect(poleX - 21, zero - 34, 42, foot - zero + 52);
  for (let i = -1; i < 18; i++) {
    ctx.fillStyle = i % 2 ? PAINT.white : PAINT.red;
    ctx.fillRect(poleX - 18, zero + i * METRE , 36, METRE);
  }
  const round = ctx.createLinearGradient(poleX - 18, 0, poleX + 18, 0);
  round.addColorStop(0, 'rgba(20,10,4,0.42)');
  round.addColorStop(0.35, 'rgba(255,255,255,0.2)');
  round.addColorStop(1, 'rgba(20,10,4,0.5)');
  ctx.fillStyle = round;
  ctx.fillRect(poleX - 18, zero - METRE, 36, foot - zero + METRE);
  paintStud(ctx, poleX, zero - 36, 13);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.font = `28px ${LETTERS}`;
  for (let d = 0; d <= 18; d += 3) {
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(20,30,32,0.85)';
    ctx.strokeText(String(d), poleX + 30, depthY(-d) + 1);
    ctx.fillStyle = WHITE;
    ctx.fillText(String(d), poleX + 30, depthY(-d) + 1);
  }

  const y = depthY(tide.sea);
  const water = ctx.createLinearGradient(0, y, 0, foot + 20);
  water.addColorStop(0, 'rgba(64,196,190,0.55)');
  water.addColorStop(1, 'rgba(14,84,104,0.62)');
  ctx.beginPath();
  ctx.moveTo(poleX - 60, foot + 18);
  for (let x = poleX - 60; x <= poleX + 60; x += 6) ctx.lineTo(x, y + Math.sin(x * 0.09 + time * 2.4) * 4);
  ctx.lineTo(poleX + 60, foot + 18);
  ctx.closePath();
  ctx.fillStyle = water;
  ctx.fill();
  ctx.beginPath();
  for (let x = poleX - 60; x <= poleX + 60; x += 6) ctx.lineTo(x, y + Math.sin(x * 0.09 + time * 2.4) * 4);
  ctx.lineWidth = 4;
  ctx.strokeStyle = WHITE;
  ctx.stroke();

  // How far each bell lets the sea fall.
  EBB_LEVELS.forEach((level, i) => {
    if (i) paintBell(ctx, poleX - 38, depthY(level) - 14, 10, { awake: i <= tide.bells });
  });

  paintPlank(ctx, 4, y - 25, 152, 50, { color: tide.flooding ? PAINT.hull : PAINT.wood, seed: 21 });
  ctx.textAlign = 'center';
  ctx.font = `35px ${LETTERS}`;
  ctx.fillStyle = tide.flooding ? WHITE : '#2b1608';
  ctx.fillText(`${tide.sea > -0.05 ? '' : '−'}${Math.abs(tide.sea).toFixed(1)} m`, 80, y + 2);

  const seconds = Math.ceil(tide.secondsToTurn);
  const word = tide.turning ? (tide.sea > tide.target ? 'Ebbing' : 'Flooding') : `${tide.flooding ? 'High' : 'Low'} ${seconds} s`;
  ctx.font = `34px ${LETTERS}`;
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(20,30,32,0.85)';
  ctx.strokeText(word, 196, H - 26);
  ctx.fillStyle = tide.flooding ? '#8ff0e4' : PAINT.yellow;
  ctx.fillText(word, 196, H - 26);
}

/** The five bells hang under the task board. A woken one is bright and swings. */
export function drawBellRail(canvas, quest) {
  const ctx = canvas.getContext('2d');
  const { width: W, height: H } = canvas;
  ctx.clearRect(0, 0, W, H);
  if (quest.stage === 'meet') return;
  const time = performance.now() / 1000;
  BELL_PLACES.forEach((id, i) => {
    const x = W * ((i + 0.62) / 5.24);
    const awake = quest.woken.includes(id);
    const goal = quest.stage === 'bells' && quest.goal === id;
    paintRope(ctx, [[x, -6], [x, 26]], 6);
    if (goal) {
      ctx.beginPath();
      for (const [dx, dy] of [[4, 14], [58, 22], [44, 36], [58, 50], [4, 42]]) ctx.lineTo(x + dx, dy);
      ctx.closePath();
      ctx.fillStyle = '#e8401f';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#3a0f07';
      ctx.stroke();
    }
    paintBell(ctx, x, 30, 31, { awake, swing: awake ? Math.sin(time * 2.2 + i * 1.3) * 0.16 : 0 });
  });
}
