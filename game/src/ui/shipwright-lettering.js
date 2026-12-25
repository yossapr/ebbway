// The coast's own lettering. Every sign, board and flag is painted in one hand, so the alphabet is
// drawn here as brush strokes and turned into a real font when the game starts.

export const LETTERS = '"Ebbway Shipwright", "Gill Sans MT", "Trebuchet MS", sans-serif';
export const PLAIN = '"Gill Sans MT", "Gill Sans", "Trebuchet MS", "Segoe UI", sans-serif';

const CAP = 700;
const TOP = 645;
const LOW = 55;
const THICK = 138;
const THIN = 104;

const arc = (cx, cy, rx, ry, from, to) => ({ cx, cy, rx, ry, from, to });

/** Each glyph is [advance, stroke, stroke, ...]; a stroke is a run of points and arcs. */
const STROKES = {
  A: [590, [[62, 0], [282, 700]], [[308, 700], [528, 0]], [[140, 215], [450, 215]]],
  B: [545, [[110, 0], [110, 700]], [[110, TOP], [270, TOP], arc(270, 505, 150, 140, 90, -90), [110, 365]], [[110, 365], [290, 365], arc(290, 210, 175, 155, 90, -90), [110, LOW]]],
  C: [560, [arc(320, 350, 235, 295, 48, 312)]],
  D: [590, [[110, 0], [110, 700]], [[110, TOP], [250, TOP], arc(250, 350, 260, 295, 90, -90), [110, LOW]]],
  E: [490, [[110, 0], [110, 700]], [[110, TOP], [440, TOP]], [[110, 360], [390, 360]], [[110, LOW], [450, LOW]]],
  F: [465, [[110, 0], [110, 700]], [[110, TOP], [435, TOP]], [[110, 345], [385, 345]]],
  G: [600, [arc(320, 350, 235, 295, 48, 318), [500, 100]], [[500, 40], [500, 335]], [[340, 320], [560, 320]]],
  H: [620, [[110, 0], [110, 700]], [[510, 0], [510, 700]], [[110, 360], [510, 360]]],
  I: [240, [[120, 0], [120, 700]]],
  J: [430, [[320, 700], [320, 230], arc(180, 230, 140, 180, 0, -150)]],
  K: [570, [[110, 0], [110, 700]], [[500, 700], [130, 290]], [[240, 400], [530, 0]]],
  L: [460, [[110, 0], [110, 700]], [[110, LOW], [435, LOW]]],
  M: [750, [[100, 0], [130, 700]], [[130, 690], [375, 170]], [[375, 170], [620, 690]], [[620, 700], [650, 0]]],
  N: [630, [[105, 0], [105, 700]], [[115, 690], [515, 10]], [[525, 0], [525, 700]]],
  O: [650, [arc(325, 350, 245, 295, 90, 280)], [arc(325, 350, 245, 295, 270, 460)]],
  P: [520, [[110, 0], [110, 700]], [[110, TOP], [280, TOP], arc(280, 475, 175, 170, 90, -90), [110, 305]]],
  Q: [650, [arc(325, 350, 245, 295, 90, 280)], [arc(325, 350, 245, 295, 270, 460)], [[360, 210], [580, -60]]],
  R: [555, [[110, 0], [110, 700]], [[110, TOP], [280, TOP], arc(280, 485, 170, 160, 90, -90), [110, 325]], [[280, 330], [505, 0]]],
  S: [510, [arc(258, 505, 165, 140, 30, 250), [262, 356], arc(255, 205, 180, 150, 72, -155)]],
  T: [530, [[265, 0], [265, 700]], [[20, TOP], [510, TOP]]],
  U: [610, [[108, 700], [108, 270], arc(305, 270, 197, 215, 180, 360), [502, 700]]],
  V: [580, [[60, 700], [280, 0]], [[300, 0], [520, 700]]],
  W: [830, [[50, 700], [225, 0]], [[232, 0], [415, 620]], [[415, 620], [598, 0]], [[605, 0], [780, 700]]],
  X: [570, [[65, 700], [505, 0]], [[505, 700], [65, 0]]],
  Y: [560, [[45, 700], [280, 310]], [[515, 700], [280, 310]], [[280, 340], [280, 0]]],
  Z: [530, [[55, TOP], [480, TOP]], [[465, 640], [70, 60]], [[50, LOW], [485, LOW]]],
  0: [560, [arc(280, 350, 200, 295, 90, 280)], [arc(280, 350, 200, 295, 270, 460)]],
  1: [360, [[215, 0], [215, 700]], [[215, 680], [70, 560]]],
  2: [520, [arc(255, 480, 170, 165, 165, -30), [85, 70]], [[60, LOW], [465, LOW]]],
  3: [520, [arc(240, 500, 165, 145, 145, -80), [215, 362]], [[215, 362], arc(240, 205, 185, 150, 80, -145)]],
  4: [560, [[360, 700], [60, 215]], [[45, 200], [525, 200]], [[385, 0], [385, 470]]],
  5: [520, [[130, TOP], [440, TOP]], [[135, 690], [115, 370]], [[115, 390], arc(245, 225, 185, 180, 112, -140)]],
  6: [540, [[400, 690], arc(330, 230, 245, 380, 125, 180)], [arc(280, 220, 185, 172, 90, 280)], [arc(280, 220, 185, 172, 270, 460)]],
  7: [500, [[50, TOP], [460, TOP]], [[445, 640], [190, 0]]],
  8: [540, [arc(270, 515, 150, 133, 90, 280)], [arc(270, 515, 150, 133, 270, 460)], [arc(270, 210, 185, 160, 90, 280)], [arc(270, 210, 185, 160, 270, 460)]],
  9: [540, [[140, 10], arc(210, 470, 245, 380, -55, 0)], [arc(260, 480, 185, 172, 90, 280)], [arc(260, 480, 185, 172, 270, 460)]],
  '.': [220, [[110, 0], [110, 130]]], ',': [220, [[125, 125], [75, -110]]], "'": [200, [[110, 700], [90, 500]]],
  ':': [220, [[110, 60], [110, 190]], [[110, 370], [110, 500]]], '!': [240, [[120, 700], [120, 230]], [[120, 0], [120, 130]]],
  '?': [470, [arc(230, 505, 160, 140, 160, -60), [235, 340], [235, 220]], [[235, 0], [235, 130]]],
  '-': [380, [[60, 300], [320, 300]]], '\u2212': [420, [[60, 300], [360, 300]]], '/': [420, [[60, -40], [360, 740]]],
  '+': [480, [[60, 300], [420, 300]], [[240, 120], [240, 480]]], '(': [280, [arc(300, 330, 190, 430, 130, 230)]], ')': [280, [arc(-20, 330, 190, 430, 50, -50)]],
  '%': [700, [arc(170, 545, 95, 100, 0, 370)], [arc(530, 155, 95, 100, 0, 370)], [[540, 700], [160, 0]]],
  '&': [640, [[590, 0], [200, 480], arc(290, 560, 115, 95, 190, -40), [150, 290], arc(255, 185, 175, 140, 140, 330), [540, 330]]],
};

/** Walks a stroke's points and arcs into one line of points. */
function trace(stroke) {
  const line = [];
  for (const part of stroke) {
    if (Array.isArray(part)) {
      line.push(part);
      continue;
    }
    const steps = Math.max(6, Math.round(Math.abs(part.to - part.from) / 11));
    for (let i = 0; i <= steps; i++) {
      const a = ((part.from + ((part.to - part.from) * i) / steps) * Math.PI) / 180;
      line.push([part.cx + Math.cos(a) * part.rx, part.cy + Math.sin(a) * part.ry]);
    }
  }
  return line;
}

/** A flat brush: thick going down, thinner going across, pressed a little harder at both ends. */
function brush(stroke) {
  const line = trace(stroke);
  let total = 0;
  const along = line.map((p, i) => (i ? (total += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1])) : 0));
  const round = stroke.some((part) => !Array.isArray(part)) && stroke.length === 1;
  const left = [];
  const right = [];
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [dx, dy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const fromEnd = Math.min(along[i], total - along[i]);
    const press = round ? 0 : Math.max(0, 1 - fromEnd / 120) * 0.2;
    const half = ((THIN + (THICK - THIN) * Math.abs(dy)) * (1 + press)) / 2;
    left.push([p[0] - dy * half, p[1] + dx * half]);
    right.unshift([p[0] + dy * half, p[1] - dx * half]);
  });
  // Long straight strokes get a waist, which is what makes them look painted.
  if (line.length === 2 && total > 300) {
    const mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2];
    const centre = mid(line[0], line[1]);
    const waist = (u, v) => mid(u, v).map((c, k) => centre[k] + (c - centre[k]) * 0.82);
    left.splice(1, 0, waist(left[0], left[1]));
    right.splice(1, 0, waist(right[0], right[1]));
  }
  const outline = [...left, ...right].map(([x, y]) => [Math.round(x), Math.round(y)]);
  let area = 0;
  outline.forEach(([x, y], i) => {
    const [u, v] = outline[(i + 1) % outline.length];
    area += x * v - u * y;
  });
  return area > 0 ? outline.reverse() : outline;
}

/** Collects big-endian numbers for one font table. */
class Ledger {
  constructor() { this.bytes = []; }
  u8(...v) { this.bytes.push(...v.map((n) => n & 255)); return this; }
  u16(...v) { for (const n of v) this.bytes.push((n >> 8) & 255, n & 255); return this; }
  u32(...v) { for (const n of v) this.bytes.push((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255); return this; }
  text(s) { for (const c of s) this.bytes.push(c.charCodeAt(0)); return this; }
  pad() { while (this.bytes.length % 4) this.bytes.push(0); return this; }
}

function glyphTable(contours) {
  const t = new Ledger();
  if (!contours.length) return t.bytes;
  const all = contours.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  t.u16(contours.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
  let last = -1;
  for (const c of contours) t.u16((last += c.length));
  t.u16(0);
  all.forEach(() => t.u8(1));
  for (const axis of [0, 1]) {
    let before = 0;
    for (const p of all) {
      t.u16(p[axis] - before);
      before = p[axis];
    }
  }
  return t.pad().bytes;
}

/** Packs the drawn alphabet into a TrueType file. Small letters are the capitals, a size down. */
export function forgeFont() {
  const glyphs = [{ code: 0, advance: 500, contours: [] }, { code: 32, advance: 250, contours: [] }];
  for (const [char, [advance, ...strokes]] of Object.entries(STROKES)) {
    const contours = strokes.map(brush);
    glyphs.push({ code: char.charCodeAt(0), advance, contours });
    if (char >= 'A' && char <= 'Z') {
      const small = 0.79;
      glyphs.push({ code: char.toLowerCase().charCodeAt(0), advance: Math.round(advance * small), contours: contours.map((c) => c.map((p) => p.map((v) => Math.round(v * small)))) });
    }
  }
  glyphs.sort((a, b) => a.code - b.code);
  const n = glyphs.length;
  const glyf = new Ledger();
  const loca = new Ledger();
  const hmtx = new Ledger();
  for (const g of glyphs) {
    loca.u32(glyf.bytes.length);
    for (const b of glyphTable(g.contours)) glyf.bytes.push(b);
    hmtx.u16(g.advance, g.contours.length ? Math.min(...g.contours.flat().map((p) => p[0])) : 0);
  }
  loca.u32(glyf.bytes.length);

  const segments = glyphs.map((g, i) => [g.code, i]).filter(([code]) => code > 0);
  segments.push([0xffff, 0]);
  const count = segments.length;
  const power = 2 ** Math.floor(Math.log2(count));
  const cmap = new Ledger().u16(0, 1, 3, 1).u32(12).u16(4, 16 + count * 8, 0, count * 2, power * 2, Math.log2(power), (count - power) * 2);
  cmap.u16(...segments.map(([c]) => c), 0, ...segments.map(([c]) => c), ...segments.map(([c, i]) => (c === 0xffff ? 1 : i - c)), ...segments.map(() => 0));

  const names = [[1, 'Ebbway Shipwright'], [2, 'Regular'], [4, 'Ebbway Shipwright'], [6, 'EbbwayShipwright']];
  const name = new Ledger().u16(0, names.length, 6 + names.length * 12);
  let at = 0;
  for (const [id, s] of names) {
    name.u16(3, 1, 0x409, id, s.length * 2, at);
    at += s.length * 2;
  }
  for (const [, s] of names) for (const c of s) name.u16(c.charCodeAt(0));

  const tables = {
    'OS/2': new Ledger().u16(3, 520, 700, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0).u8(...new Array(10).fill(0)).u32(1, 0, 0, 0).text('EBBW').u16(0x40, 32, 0x2212, 820, -180, 60, 860, 200).u32(1, 0).u16(553, CAP, 0, 32, 1),
    cmap, glyf,
    head: new Ledger().u32(0x10000, 0x10000, 0, 0x5f0f3cf5).u16(3, 1000).u32(0, 0, 0, 0).u16(-50, -180, 900, 800, 0, 8, 2, 1, 0),
    hhea: new Ledger().u32(0x10000).u16(820, -180, 60, 900, -50, -50, 900, 1, 0, 0, 0, 0, 0, 0, 0, n),
    hmtx, loca,
    maxp: new Ledger().u32(0x10000).u16(n, 400, 8, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0),
    name,
    post: new Ledger().u32(0x30000, 0).u16(-100, 50).u32(0, 0, 0, 0, 0),
  };
  const tags = Object.keys(tables).sort();
  const steps = 2 ** Math.floor(Math.log2(tags.length));
  const file = new Ledger().u32(0x10000).u16(tags.length, steps * 16, Math.log2(steps), (tags.length - steps) * 16);
  let offset = 12 + tags.length * 16;
  const body = [];
  for (const tag of tags) {
    const size = tables[tag].bytes.length;
    const { bytes } = tables[tag].pad();
    let sum = 0;
    for (let i = 0; i < bytes.length; i += 4) sum = (sum + ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3])) >>> 0;
    file.text(tag.padEnd(4)).u32(sum, offset, size);
    offset += bytes.length;
    body.push(bytes);
  }
  const out = new Uint8Array(offset);
  out.set(file.bytes, 0);
  let p = file.bytes.length;
  for (const bytes of body) {
    out.set(bytes, p);
    p += bytes.length;
  }
  return out.buffer;
}

/** Makes the font usable by name in styles and on canvases. A failure only means plainer letters. */
export async function hangLettering() {
  try {
    const face = new FontFace('Ebbway Shipwright', forgeFont());
    document.fonts.add(await face.load());
    return true;
  } catch {
    return false;
  }
}
