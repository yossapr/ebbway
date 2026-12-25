// What the interface is made of: the same planks, rope, sailcloth and brass as the harbour. Each
// panel is painted to its own size, so every board has its own grain, chips and crooked ends.
import { seededRandom, TAU } from '../core/noise-and-math.js';

export const PAINT = {
  hull: '#1d6a70', hullLight: '#2f8a8b', wood: '#a87a4c', woodDark: '#5d3c25', bark: '#2b1a10', red: '#cf3a22', white: '#f4efe2',
  yellow: '#ffc53a', canvas: '#e6decb', brass: '#d9a441', brassLight: '#ffe19a', verdigris: '#4f8478', slate: '#263235', chalk: '#e8efe9', ink: '#1c2a2d',
};

/** One plank with crooked ends, grain, worn edges and a nail or two. */
export function paintPlank(ctx, x, y, w, h, { color = PAINT.wood, seed = 1, nails = true, wear = 0.6, arrow = 0, plain = false } = {}) {
  const rnd = seededRandom(seed * 7919 + 13);
  const j = (k) => (rnd() - 0.5) * k;
  const painted = !plain && color !== PAINT.wood && color !== PAINT.woodDark;
  const edge = Math.min(5, h * 0.12);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + 2 + j(edge), y + 1 + j(1.5));
  for (let i = 1; i < 5; i++) ctx.lineTo(x + (w - arrow) * (i / 5), y + 1 + j(1.8));
  ctx.lineTo(x + w - arrow - 2 + j(edge), y + 1 + j(1.5));
  if (arrow) ctx.lineTo(x + w - 2, y + h / 2 + j(2));
  else ctx.lineTo(x + w - 3 + j(edge), y + h * 0.55);
  ctx.lineTo(x + w - arrow - 2 + j(edge), y + h - 2 + j(1.5));
  for (let i = 4; i > 0; i--) ctx.lineTo(x + (w - arrow) * (i / 5), y + h - 2 + j(1.8));
  ctx.lineTo(x + 2 + j(edge), y + h - 2 + j(1.5));
  ctx.lineTo(x + 3 + j(edge), y + h * 0.45);
  ctx.closePath();
  ctx.shadowColor = 'rgba(10,14,16,0.45)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.clip();
  const light = ctx.createLinearGradient(0, y, 0, y + h);
  light.addColorStop(0, 'rgba(255,246,220,0.22)');
  light.addColorStop(0.2, 'rgba(255,246,220,0.05)');
  light.addColorStop(0.75, 'rgba(20,12,6,0.04)');
  light.addColorStop(1, 'rgba(20,12,6,0.36)');
  ctx.fillStyle = light;
  ctx.fillRect(x, y, w, h);
  // Grain, bending round a knot.
  const knot = [x + w * (0.2 + rnd() * 0.6), y + h * (0.3 + rnd() * 0.4)];
  for (let i = 0; i < (plain ? 3 : h / 3.2); i++) {
    const gy = y + (i + rnd()) * 3.2;
    ctx.beginPath();
    for (let gx = x; gx <= x + w; gx += 14) {
      const near = Math.exp(-(((gx - knot[0]) / 26) ** 2)) * Math.sign(gy - knot[1]) * 4;
      ctx.lineTo(gx, gy + near + Math.sin(gx * 0.021 + i * 1.7) * 1.3);
    }
    ctx.lineWidth = 0.6 + rnd() * 0.9;
    ctx.strokeStyle = rnd() > 0.3 ? `rgba(26,14,6,${painted ? 0.13 : 0.24})` : 'rgba(255,236,200,0.14)';
    ctx.stroke();
  }
  if (plain) {
    // Pale and clean, because something is lettered on it.
  } else if (!painted) {
    ctx.beginPath();
    ctx.ellipse(knot[0], knot[1], 5, 2.6, 0, 0, TAU);
    ctx.fillStyle = 'rgba(50,26,12,0.55)';
    ctx.fill();
  } else {
    // Paint rubs off where hands, ropes and weather touch it: along the edges.
    for (let i = 0; i < (w + h) * 0.09 * wear; i++) {
      const side = rnd();
      const px = side < 0.4 ? x + (rnd() < 0.5 ? rnd() * 9 : w - rnd() * 9) : x + rnd() * w;
      const py = side < 0.4 ? y + rnd() * h : rnd() < 0.5 ? y + rnd() * 3 : y + h - rnd() * 4;
      ctx.beginPath();
      ctx.ellipse(px, py, 1 + rnd() * 6, 0.6 + rnd() * 1.5, j(0.3), 0, TAU);
      ctx.fillStyle = rnd() > 0.35 ? '#b98f63' : '#7d5636';
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(36,20,10,0.9)';
  ctx.stroke();
  if (nails) for (const nx of [x + 11, x + w - arrow - 11]) paintStud(ctx, nx, y + h / 2 + j(3), 2.5, '#3b3a38');
  ctx.restore();
}

export function paintStud(ctx, x, y, r, color = PAINT.brass) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(0.8, r * 0.25);
  ctx.strokeStyle = 'rgba(26,14,6,0.8)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.32, 0, TAU);
  ctx.fillStyle = 'rgba(255,250,230,0.8)';
  ctx.fill();
}

/** Laid rope along a line of points. */
export function paintRope(ctx, points, width = 8) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  const run = () => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  ctx.strokeStyle = '#3f2a18';
  ctx.lineWidth = width + 2;
  run();
  ctx.strokeStyle = '#cfa873';
  ctx.lineWidth = width;
  run();
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const length = Math.hypot(bx - ax, by - ay);
    const [ux, uy] = [(bx - ax) / length, (by - ay) / length];
    for (let d = carry; d < length; d += width * 0.72) {
      const [px, py] = [ax + ux * d, ay + uy * d];
      const s = width * 0.42;
      ctx.beginPath();
      ctx.moveTo(px - ux * s - uy * s, py - uy * s + ux * s);
      ctx.lineTo(px + ux * s + uy * s, py + uy * s - ux * s);
      ctx.lineWidth = width * 0.2;
      ctx.strokeStyle = 'rgba(84,54,28,0.85)';
      ctx.stroke();
      carry = d + width * 0.72 - length;
    }
  }
  ctx.restore();
}

/** Canvas with a stitched hem and brass eyelets; `stripe` adds a band of sail red. */
export function paintSailcloth(ctx, x, y, w, h, { color = PAINT.canvas, seed = 1, stripe = false, eyelets = true, thread = '#8c5a3a' } = {}) {
  const rnd = seededRandom(seed * 104729 + 7);
  const sag = Math.min(7, h * 0.06);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 2);
  ctx.quadraticCurveTo(x + w / 2, y + sag + 2, x + w - 2, y + 2);
  ctx.quadraticCurveTo(x + w - sag, y + h / 2, x + w - 2, y + h - 3);
  ctx.quadraticCurveTo(x + w / 2, y + h - sag - 1, x + 2, y + h - 3);
  ctx.quadraticCurveTo(x + sag, y + h / 2, x + 2, y + 2);
  ctx.closePath();
  ctx.shadowColor = 'rgba(8,14,16,0.45)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.clip();
  if (stripe) {
    ctx.fillStyle = PAINT.red;
    ctx.fillRect(x, y, Math.min(20, w * 0.09), h);
  }
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#4a3320';
  for (let i = x; i < x + w; i += 3) ctx.fillRect(i, y, 1, h);
  for (let i = y; i < y + h; i += 3) ctx.fillRect(x, i, w, 1);
  ctx.globalAlpha = 1;
  // Soft creases where it was folded.
  for (let i = 0; i < 3; i++) {
    const cx = x + w * ((i + 0.6 + rnd() * 0.5) / 3.4);
    const g = ctx.createLinearGradient(cx - 26, 0, cx + 20, 0);
    g.addColorStop(0, 'rgba(70,48,28,0)');
    g.addColorStop(0.5, 'rgba(70,48,28,0.13)');
    g.addColorStop(0.56, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 26, y, 46, h);
  }
  ctx.restore();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(70,46,26,0.75)';
  ctx.stroke();
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = thread;
  ctx.strokeRect(x + 8, y + 8 + sag * 0.4, w - 16, h - 17 - sag * 0.8);
  ctx.setLineDash([]);
  if (eyelets) for (const [ex, ey] of [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 10], [x + w - 9, y + h - 10]]) {
    paintStud(ctx, ex, ey, 4.4);
    ctx.beginPath();
    ctx.arc(ex, ey, 1.9, 0, TAU);
    ctx.fillStyle = '#22292b';
    ctx.fill();
  }
  ctx.restore();
}

/** A long red signal streamer with forked tails, for news. */
export function paintStreamer(ctx, w, h) {
  const tail = Math.min(46, w * 0.09);
  const cloth = (points, color) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(46,12,6,0.7)';
    ctx.stroke();
  };
  for (const s of [0, 1]) {
    const f = (x) => (s ? w - x : x);
    cloth([[f(2), 16], [f(tail + 16), 16], [f(tail + 16), h - 3], [f(2), h - 3], [f(tail * 0.45), h / 2 + 7]], '#9d2817');
    cloth([[f(tail), h - 12], [f(tail + 16), h - 12], [f(tail + 16), h - 3]], '#5f150b');
  }
  ctx.shadowColor = 'rgba(8,10,12,0.5)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  cloth([[tail, 4], [w - tail, 4], [w - tail, h - 12], [tail, h - 12]], PAINT.red);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = PAINT.white;
  ctx.fillRect(tail + 1, 9, w - tail * 2 - 2, 3);
  ctx.fillRect(tail + 1, h - 20, w - tail * 2 - 2, 3);
  for (let i = 0; i < 5; i++) {
    const x = tail + (w - tail * 2) * ((i + 0.5) / 5);
    const g = ctx.createLinearGradient(x - 40, 0, x + 40, 0);
    g.addColorStop(0, 'rgba(40,6,2,0)');
    g.addColorStop(0.5, i % 2 ? 'rgba(40,6,2,0.16)' : 'rgba(255,220,190,0.12)');
    g.addColorStop(1, 'rgba(40,6,2,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 40, 4, 80, h - 16);
  }
}

/** A tide bell as the boards and the map show it. */
export function paintBell(ctx, x, y, size, { awake = false, swing = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing);
  ctx.scale(size, size);
  ctx.lineWidth = 0.09;
  ctx.strokeStyle = '#2b1a10';
  ctx.beginPath();
  ctx.arc(0, 1.86, 0.2, 0, TAU);
  ctx.fillStyle = awake ? '#8a5a1e' : '#2e4640';
  ctx.fill();
  ctx.stroke();
  const g = ctx.createLinearGradient(-0.9, 0, 0.9, 0);
  const [dark, mid, bright] = awake ? ['#a96a18', '#eab03c', '#fff0b0'] : ['#2f4c46', '#4f746a', '#7fa394'];
  g.addColorStop(0, dark);
  g.addColorStop(0.3, bright);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-0.16, 0);
  ctx.bezierCurveTo(-0.78, 0.12, -0.5, 1.1, -0.96, 1.6);
  ctx.lineTo(0.96, 1.6);
  ctx.bezierCurveTo(0.5, 1.1, 0.78, 0.12, 0.16, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-1.02, 1.5, 2.04, 0.26);
  ctx.strokeRect(-1.02, 1.5, 2.04, 0.26);
  ctx.beginPath();
  ctx.arc(0, -0.08, 0.17, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

const PANELS = {
  /** Painted planks hung from two ropes, with a bare name board across the top. */
  hanging(ctx, w, h, seed) {
    for (const x of [30, w - 34]) paintRope(ctx, [[x, -4], [x, 50]], 6);
    const rows = Math.max(2, Math.round((h - 46) / 33));
    const step = (h - 46) / rows;
    for (let i = 0; i < rows; i++) paintPlank(ctx, 3 + (i % 2) * 2, 42 + i * step, w - 7 - ((i * 5) % 4), step + 1, { color: i % 2 ? '#1f6d72' : PAINT.hull, seed: seed + i });
    paintPlank(ctx, 14, 20, 112, 30, { color: '#d9ad72', seed: seed + 40, plain: true });
    for (const x of [30, w - 34]) paintStud(ctx, x, 56, 5);
  },
  tag(ctx, w, h, seed) {
    paintPlank(ctx, 2, 2, w - 4, h - 5, { color: PAINT.hull, seed });
  },
  cloth(ctx, w, h, seed) {
    paintSailcloth(ctx, 2, 2, w - 4, h - 4, { seed, stripe: true });
  },
  letter(ctx, w, h, seed) {
    paintSailcloth(ctx, 2, 18, w - 4, h - 20, { seed });
  },
  nameboard(ctx, w, h, seed) {
    paintPlank(ctx, 1, 1, w - 2, h - 4, { color: PAINT.hull, seed });
  },
  streamer(ctx, w, h) {
    paintStreamer(ctx, w, h);
  },
  arrow(ctx, w, h, seed) {
    paintPlank(ctx, 2, 3, w - 4, h - 8, { color: PAINT.canvas, seed, arrow: 26, wear: 1 });
  },
  arrowBlue(ctx, w, h, seed) {
    paintPlank(ctx, 2, 3, w - 4, h - 8, { color: PAINT.hull, seed, arrow: 26, wear: 1 });
  },
  arrowWood(ctx, w, h, seed) {
    paintPlank(ctx, 2, 3, w - 4, h - 8, { color: '#c99a62', seed, arrow: 26, plain: true });
  },
  peg(ctx, w, h, seed) {
    paintPlank(ctx, 1, 1, w - 2, h - 2, { color: '#e3bd85', seed, nails: false, plain: true });
  },
  /** A whole notice board for settings and the ending. */
  notice(ctx, w, h, seed) {
    const rows = Math.max(4, Math.round((h - 20) / 74));
    const step = (h - 20) / rows;
    for (const x of [12, w - 34]) paintPlank(ctx, x, 0, 22, h - 2, { color: PAINT.woodDark, seed: seed + 90 + x, nails: false });
    for (let i = 0; i < rows; i++) paintPlank(ctx, 2 + ((i * 7) % 5), 10 + i * step, w - 6 - ((i * 3) % 6), step + 1, { color: i % 2 ? '#1c6469' : PAINT.hull, seed: seed + i, wear: 0.7 });
  },
};

const painted = new Map();
const SCALE = 1.5;

/** Paints `el` as one of the panels above, and again whenever its size changes. */
export function dress(el, kind, seed = 1) {
  const paint = () => {
    const w = Math.ceil(el.offsetWidth / 4) * 4;
    const h = Math.ceil(el.offsetHeight / 2) * 2;
    if (!w || !h) return;
    const key = `${kind} ${w} ${h} ${seed}`;
    if (el.dataset.dressed === key) return;
    el.dataset.dressed = key;
    if (!painted.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = w * SCALE;
      canvas.height = h * SCALE;
      const ctx = canvas.getContext('2d');
      ctx.scale(SCALE, SCALE);
      PANELS[kind](ctx, w, h, seed);
      if (painted.size > 90) painted.clear();
      painted.set(key, `url(${canvas.toDataURL()})`);
    }
    el.style.backgroundImage = painted.get(key);
    el.style.backgroundSize = '100% 100%';
  };
  if (!el.dresser) {
    el.dresser = new ResizeObserver(paint);
    el.dresser.observe(el, { box: 'border-box' });
  }
  paint();
}

/** Shares the small wooden key pegs and the rope with the stylesheet. */
export function hangSharedTextures() {
  const share = (name, w, h, draw) => {
    const canvas = document.createElement('canvas');
    canvas.width = w * 2;
    canvas.height = h * 2;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    draw(ctx, w, h);
    document.documentElement.style.setProperty(name, `url(${canvas.toDataURL()})`);
  };
  share('--peg', 40, 24, (ctx, w, h) => PANELS.peg(ctx, w, h, 5));
  share('--rope', 58, 12, (ctx, w) => paintRope(ctx, [[-12, 6], [w + 12, 6]], 8.05));
}
