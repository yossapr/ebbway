// Draws the land as a chart: hill shading, true ground colours, and the sea at the level it has
// this minute. The minimap and the full map both cut their picture from this one sheet.
import { FIELD_RES, FIELD_SIZE } from '../world/seabed-heightfield.js';
import { clamp, lerp, smoothstep } from '../core/noise-and-math.js';

export const CHART_SIZE = 640;

export class ChartOfTheTidelands {
  constructor(world) {
    this.world = world;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = CHART_SIZE;
    this.ctx = this.canvas.getContext('2d');
    this.image = this.ctx.createImageData(CHART_SIZE, CHART_SIZE);
    this.land = new Uint8ClampedArray(CHART_SIZE * CHART_SIZE * 3);
    this.height = new Float32Array(CHART_SIZE * CHART_SIZE);
    this.row = 0;
    this.sea = null;
    this.engrave();
    this.redraw(world.tide.sea, CHART_SIZE);
  }

  /** The part that never changes: relief and paint. */
  engrave() {
    const { heights, colors } = this.world.field;
    const step = (FIELD_RES - 1) / CHART_SIZE;
    for (let j = 0; j < CHART_SIZE; j++) {
      for (let i = 0; i < CHART_SIZE; i++) {
        const a = Math.floor(i * step);
        const b = Math.floor(j * step);
        const k = b * FIELD_RES + a;
        const o = j * CHART_SIZE + i;
        const h = heights[k];
        this.height[o] = h;
        const slope = heights[Math.min(k + 2, heights.length - 1)] - heights[Math.max(0, k - 2)] + heights[Math.min(k + 2 * FIELD_RES, heights.length - 1)] - heights[Math.max(0, k - 2 * FIELD_RES)];
        const light = clamp(1.03 - slope * 0.085, 0.66, 1.32);
        const road = colors[k * 4 + 3] / 255;
        for (let c = 0; c < 3; c++) this.land[o * 3 + c] = clamp(lerp(colors[k * 4 + c], [255, 240, 205][c], road * 0.55) * light, 0, 255);
      }
    }
  }

  /** Repaints a band of rows a frame, so a turning tide never costs a hitch. */
  keepUp() {
    const sea = this.world.tide.sea;
    if (this.row === 0) {
      if (this.sea !== null && Math.abs(sea - this.sea) < 0.12) return;
      this.pending = sea;
    }
    this.redraw(this.pending, 64);
  }

  redraw(sea, rows) {
    const { data } = this.image;
    const from = this.row;
    const to = Math.min(CHART_SIZE, from + rows);
    for (let j = from; j < to; j++) {
      for (let i = 0; i < CHART_SIZE; i++) {
        const o = j * CHART_SIZE + i;
        const depth = sea - this.height[o];
        let r = this.land[o * 3];
        let g = this.land[o * 3 + 1];
        let b = this.land[o * 3 + 2];
        if (depth > 0) {
          const k = 0.5 + 0.44 * smoothstep(0, 4.5, depth);
          const deep = smoothstep(1.5, 13, depth);
          r = lerp(r, lerp(86, 16, deep), k);
          g = lerp(g, lerp(190, 70, deep), k);
          b = lerp(b, lerp(190, 106, deep), k);
          if (depth < 0.32) [r, g, b] = [246, 252, 246];
        }
        const e = o * 4;
        data[e] = r;
        data[e + 1] = g;
        data[e + 2] = b;
        data[e + 3] = 255;
      }
    }
    this.ctx.putImageData(this.image, 0, 0, 0, from, CHART_SIZE, to - from);
    this.row = to >= CHART_SIZE ? 0 : to;
    if (this.row === 0) this.sea = sea;
  }

  /** World metres to chart pixels. */
  static toChart(v) {
    return ((v + FIELD_SIZE / 2) / FIELD_SIZE) * CHART_SIZE;
  }
}

/** Little engraved emblems for the great places, drawn around (0, 0) at size 1 = 16 px. */
export function drawPlaceIcon(ctx, icon, size, fill, line = '#17303f') {
  ctx.save();
  ctx.scale(size, size);
  ctx.lineWidth = 1.7;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.fillStyle = fill;
  ctx.strokeStyle = line;
  const path = (d) => { const p = new Path2D(d); ctx.fill(p); ctx.stroke(p); };
  const stroke = (d) => ctx.stroke(new Path2D(d));
  switch (icon) {
    case 'gate': ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.arc(0, 0, 5.4, 0, 7, true); ctx.fill('evenodd'); ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 5.4, 0, 7); ctx.stroke(); break;
    case 'town': path('M-9 8V0l5-5 5 5v8z'); path('M1 8V-4l2.500-6L6-4V8z'); stroke('M-5 8V4h2v4'); break;
    case 'coral': path('M-1 9V2l-6-5v-4M-1 4l5-4v-7M-1 0v-9'); break;
    case 'whale': path('M-10 2C-9-5 0-7 5-1l5-4-1 7C6 8-7 9-10 2z'); stroke('M-6 1h.1M-3 5c2 .7 4 .5 6-.500'); break;
    case 'light': path('M-3 9l1.200-13h3.600L3 9z'); path('M-3-4h6v-4L0-10.500-3-8z'); stroke('M5-7l4-1.500M-5-7l-4-1.500'); break;
    case 'kelp': path('M0 9C-3 4 3 1 0-3s1-6 0-7c4 3 4 6 2 8 4 0 5 3 4 5-2-1-4-1-4 1 0 2 0 3-2 5z'); stroke('M-1 2c-3-3-6-2-7 0 3 0 5 1 7 3'); break;
    case 'wreck': path('M-10 2h19l-3 6H-6z'); path('M-1 0v-10l8 8z'); stroke('M-1 2v-12'); break;
    case 'mill': path('M-3 9L-1.500-2h3L3 9z'); stroke('M0-3L-7-9M0-3l7-6M0-3l-7 5M0-3l7 5'); break;
    case 'skiff': path('M-8 3H8L5 7H-5z'); path('M0 1v-11l7 9z'); break;
    default: ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
