// The three instruments: a round minimap that turns with you, a compass strip with the landmarks
// on it, and the tide dial with its moon.
import { ChartOfTheTidelands, CHART_SIZE, drawPlaceIcon } from './chart-of-the-tidelands.js';
import { ALL_SITES, CURIOSITIES, PLACES } from '../world/atlas-of-places.js';
import { FIELD_SIZE } from '../world/seabed-heightfield.js';
import { clamp, TAU, wrapAngle } from '../core/noise-and-math.js';

const BRASS = '#e9b85c';
const CREAM = '#fff3dc';
const CORAL = '#ff7a5e';
const NIGHT = 'rgba(16,34,50,0.86)';

export function drawMinimap(canvas, game, chart) {
  const ctx = canvas.getContext('2d');
  const S = canvas.width;
  const R = S / 2 - 18;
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
    for (const [width, color] of [[13, '#fff3dc'], [8, '#ff6a48']]) {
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
  for (const id of Object.keys(CURIOSITIES)) if (game.discoveries.found.has(id)) mark(ALL_SITES[id].x, ALL_SITES[id].z, () => drawPlaceIcon(ctx, 'dot', 1.6, CREAM));
  for (const place of Object.values(PLACES)) mark(place.x, place.z, () => drawPlaceIcon(ctx, place.icon, 2.1, place.tint));
  if (!game.riding) mark(game.skiff.position.x, game.skiff.position.z, () => drawPlaceIcon(ctx, 'skiff', 1.8, '#6fe0d2'), true);
  const goal = game.quest.objective().target;
  if (goal) {
    const beat = 1 + Math.sin(performance.now() / 240) * 0.12;
    mark(goal.x, goal.z, () => { ctx.scale(beat, beat); ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(13, 0); ctx.lineTo(0, 17); ctx.lineTo(-13, 0); ctx.closePath(); ctx.fillStyle = CORAL; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = CREAM; ctx.stroke(); }, true);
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
  ctx.fillStyle = CREAM;
  ctx.strokeStyle = '#17303f';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(0, 0, R + 4, 0, TAU);
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#17303f';
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = BRASS;
  ctx.beginPath();
  ctx.arc(0, 0, R + 9, 0, TAU);
  ctx.stroke();
  ctx.font = '700 27px "Palatino Linotype", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [letter, a] of [['N', 0], ['E', Math.PI / 2], ['S', Math.PI], ['W', -Math.PI / 2]]) {
    const b = a + yaw;
    const [x, y] = [Math.sin(b) * (R + 1), -Math.cos(b) * (R + 1)];
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, TAU);
    ctx.fillStyle = letter === 'N' ? CORAL : '#17303f';
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.fillText(letter, x, y + 2);
  }
  ctx.restore();
}

export function drawCompass(canvas, game) {
  const ctx = canvas.getContext('2d');
  const { width: W, height: H } = canvas;
  const at = game.riderPosition();
  const view = game.view.yaw;
  const span = 1.5;
  ctx.clearRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, 'rgba(16,34,50,0)');
  g.addColorStop(0.16, 'rgba(16,34,50,0.72)');
  g.addColorStop(0.84, 'rgba(16,34,50,0.72)');
  g.addColorStop(1, 'rgba(16,34,50,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 12, W, 76);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const xOf = (bearing) => W / 2 + (wrapAngle(bearing + view) / span) * (W / 2);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const x = xOf(a);
    if (x < 50 || x > W - 50) continue;
    const major = i % 6 === 0;
    ctx.fillStyle = CREAM;
    if (major) {
      ctx.font = '700 36px "Palatino Linotype", Georgia, serif';
      ctx.globalAlpha = 0.95;
      ctx.fillText(['N', 'E', 'S', 'W'][i / 6], x, 52);
    } else {
      ctx.globalAlpha = 0.45;
      ctx.fillRect(x - 1.5, 40, 3, 20);
    }
  }
  ctx.globalAlpha = 1;
  const bearing = (t) => Math.atan2(t.x - at.x, -(t.z - at.z));
  for (const p of Object.values(PLACES)) {
    const d = Math.hypot(p.x - at.x, p.z - at.z);
    const x = xOf(bearing(p));
    if (d < 70 || x < 56 || x > W - 56) continue;
    ctx.save();
    ctx.translate(x, 50);
    drawPlaceIcon(ctx, p.icon, 1.9, p.tint);
    ctx.restore();
  }
  const { target } = game.quest.objective();
  if (target) {
    const x = clamp(xOf(bearing(target)), 60, W - 60);
    ctx.fillStyle = CORAL;
    ctx.beginPath();
    ctx.moveTo(x, 92);
    ctx.lineTo(x - 15, 114);
    ctx.lineTo(x + 15, 114);
    ctx.fill();
  }
  ctx.fillStyle = BRASS;
  ctx.fillRect(W / 2 - 2, 8, 4, 16);
}

/** Outer arc: how far the sea has fallen. Middle: the moon, rising as it falls. */
export function drawTideDial(canvas, tide) {
  const ctx = canvas.getContext('2d');
  const S = canvas.width;
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.beginPath();
  ctx.arc(0, 0, 180, 0, TAU);
  ctx.fillStyle = NIGHT;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = BRASS;
  ctx.stroke();

  // A round window on the sea: water low or high, moon the other way.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, -8, 108, 0, TAU);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, -116, 0, 100);
  sky.addColorStop(0, '#26487a');
  sky.addColorStop(1, '#e9a58a');
  ctx.fillStyle = sky;
  ctx.fillRect(-120, -120, 240, 240);
  const ebb = tide.ebb;
  const moonY = 28 - ebb * 82;
  ctx.fillStyle = '#fff0d0';
  ctx.beginPath();
  ctx.arc(0, moonY, 31, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.translate(0, moonY);
  ctx.rotate(0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, 54, 13, 0, 0, TAU);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffd98f';
  ctx.stroke();
  ctx.restore();
  const y = 14 + ebb * 58;
  const t = performance.now() / 700;
  ctx.beginPath();
  ctx.moveTo(-120, 120);
  for (let x = -120; x <= 120; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.06 + t) * 4);
  ctx.lineTo(120, 120);
  ctx.fillStyle = 'rgba(40,150,160,0.93)';
  ctx.fill();
  ctx.restore();

  ctx.lineCap = 'round';
  ctx.lineWidth = 15;
  ctx.strokeStyle = 'rgba(255,243,220,0.2)';
  const [a0, a1] = [Math.PI * 0.78, Math.PI * 2.22];
  ctx.beginPath();
  ctx.arc(0, 0, 150, a0, a1);
  ctx.stroke();
  ctx.strokeStyle = tide.flooding ? '#6fe0d2' : '#ffcb52';
  ctx.beginPath();
  ctx.arc(0, 0, 150, a0, a0 + (a1 - a0) * Math.max(0.01, ebb));
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = CREAM;
  ctx.font = '700 40px "Segoe UI", sans-serif';
  ctx.strokeStyle = '#12293a';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  const level = `${tide.sea > -0.05 ? '' : '\u2212'}${Math.abs(tide.sea).toFixed(1)} m`;
  ctx.strokeText(level, 0, 104);
  ctx.fillText(level, 0, 104);
  const seconds = Math.ceil(tide.secondsToTurn);
  const word = tide.turning ? (tide.sea > tide.target ? 'EBBING' : 'FLOODING') : tide.flooding ? `HIGH ${seconds}s` : `LOW ${seconds}s`;
  ctx.font = '700 27px "Segoe UI", sans-serif';
  ctx.fillStyle = tide.flooding ? '#8ff0e4' : '#ffd98f';
  ctx.fillText(word, 0, 146);
  ctx.restore();
}
