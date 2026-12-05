// @ts-nocheck
/* Zen garden scene painter. Every piece of scenery is drawn from code in the manner of a shin-hanga
   woodblock print: flat colour, soft gradations, a dark key line, paper grain. The garden borrows
   Mount Rainier as its distant view. Used by zen-garden.js; all geometry is in garden units (1600 × 900). */
export const ZenScene = (() => {

// ---------- small maths ----------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash2(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, oct = 4) { let a = 0, amp = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { a += amp * vnoise(x * f, y * f, s + i * 17); n += amp; amp *= 0.5; f *= 2; } return a / n; }

// ---------- colour ----------
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgba = (h, a = 1) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };
const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const lum = (h) => { const [r, g, b] = hex(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// ---------- curves ----------
function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}
// sample a Catmull-Rom curve through pts, roughly one point every `step` units
function resample(pts, step, closed = false) {
  const n = pts.length, out = [], P = (i) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p1 = P(i), p2 = P(i + 1), k = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let s = 0; s < k; s++) out.push(cr(P(i - 1), p1, p2, P(i + 2), s / k));
  }
  if (!closed) out.push(pts[n - 1].slice(0, 2));
  return out;
}
// smooth path through pts (Catmull-Rom as béziers)
function spline(path, pts, closed = false, move = true) {
  const n = pts.length, P = (i) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  if (move) path.moveTo(pts[0][0], pts[0][1]); else path.lineTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    path.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) path.closePath();
}
const poly = (path, pts, close = true) => { pts.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1]))); if (close) path.closePath(); };
// a band of varying width along a centre line: branches, ribs, trunks
function ribbonPts(pts, w0, w1, wob = 0, seed = 1, pow = 1) {
  const L = [], Rt = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.min(i + 1, n - 1)], b = pts[Math.max(i - 1, 0)], ang = Math.atan2(a[1] - b[1], a[0] - b[0]), t = (i / (n - 1)) ** pow;
    const w = lerp(w0, w1, t) / 2 * (1 + wob * (vnoise(i * 0.6, seed, 9) - 0.5));
    L.push([pts[i][0] + Math.sin(ang) * w, pts[i][1] - Math.cos(ang) * w]); Rt.push([pts[i][0] - Math.sin(ang) * w, pts[i][1] + Math.cos(ang) * w]);
  }
  return [...L, ...Rt.reverse()];
}
// a lumpy closed shape: used for rocks, moss, foliage masses
function blobPts(cx, cy, rx, ry, n, jit, r, flatBottom = 0) {
  const pts = [], ph = r() * TAU;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, k = 1 + (r() - 0.5) * jit + Math.sin(a * 2 + ph) * jit * 0.35;
    let y = Math.sin(a) * ry * k; if (y > 0) y *= 1 - flatBottom;
    pts.push([cx + Math.cos(a) * rx * k, cy + y]);
  }
  return pts;
}

// convex hull (monotone chain) and area centroid, so a stone's outline is exactly what the physics collides with
function hullOf(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  // (a point all but on the line between its neighbours goes too: the physics would call the shape dented and complain)
  for (const q of p) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-6) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], q) <= 1e-6) up.pop(); up.push(q); }
  lo.pop(); up.pop(); return lo.concat(up);
}
function centroidOf(pts) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, n = pts.length; i < n; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n], f = x0 * y1 - x1 * y0; a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f; }
  return [cx / (3 * a), cy / (3 * a)];
}

// ---------- looks: the same blocks, inked twice ----------
// Every key exists in both, with the same shape, so the garden can pass smoothly from one to the other.
const dawn = {
  sky: [[0, '#0c1e27'], [0.3, '#183d4a'], [0.52, '#386974'], [0.7, '#84a9a2'], [0.84, '#d5c7a8'], [0.93, '#f0c7a2'], [1, '#f2b99a']],
  skyGlow: { x: 1500, y: 560, r: 900, c: '#f6b08c', a: 0.5 },
  night: 0,                      // how far into the night this light is: decides where the stars begin and how names are cut
  stars: 0.45, crescent: 1, fullMoon: 0, moonC: '#f3ead2', sun: 0, sunC: '#ffb27a',
  relief: [0.76, -0.36, 0.54],   // where the light on the mountain comes from (east, a little north, fairly low)
  cloudLit: '#f6c5a5', cloudShade: '#86a7a4', cloudA: 0.9,
  snow: ['#3f6880', '#6c93a8', '#bdb3c4', '#f6cbb4', '#ffe9d6'], snowTop: ['#59698f', '#8f8cb0', '#e6a8a8', '#ffb596', '#ffe2c8'],
  rock: '#22394a', rockLit: '#5f5b70', flankTop: '#1f4450', flankBot: '#8fb0aa', crev: '#56809a',
  hills: ['#78a3a5', '#4a767c', '#2a5059'], mist: '#ecdcc0', mistA: 0.64,
  trees: ['#1d4049', '#11292f'],
  pagoda: '#213e47', pagodaRoof: '#0e2229', pagodaLit: '#f2ab8c',
  wallA: '#b3b8a9', wallB: '#86948f', wallStain: '#2f4a50', coping: '#1b3138', copingLit: '#55797b', baseStone: '#586c6e',
  ground: ['#9eada5', '#84968f', '#566c72'], rakeLight: '#e9eee0', rakeDark: '#1a3038',
  moss: ['#1b3d30', '#295a41', '#3c7850', '#6ea86a'],
  water: ['#d3cfb1', '#7ba59d', '#205059', '#102e37'], waterLine: '#f3ead0',
  red: '#b3442f', redLit: '#e07550', redDark: '#73291f', fitting: '#13232a', bronze: '#d6b067',
  stone: '#7f8d90', stoneLit: '#b0bcb6', stoneDark: '#46565c',
  glow: '#ffc97f', glowCore: '#fff1cf', glowA: 1,
  wood: '#2b211e', woodLit: '#62493c', plaster: '#bcc0b4', plasterShade: '#85928e', shoji: '#ffd38c', shojiCore: '#fff3d3',
  roof: '#27393d', roofLit: '#5a726f', roofEdge: '#a48e70', roofMoss: '#3f6e4f',
  trunk: '#2c2224', trunkLit: '#8a6351', needles: ['#0b2320', '#14382c', '#22553a', '#4a8f5d'],
  culm: ['#1f4b40', '#2f6a57', '#69a688'], culmNode: '#11292a', leaf: ['#15382f', '#205245', '#377a5f'],
  rockFace: ['#2e4148', '#50656a', '#8a9d9c'], rockRim: '#f4bc9c',
  koi: ['#f2e9d8', '#e9843f'],
  key: '#0a1c23', keyA: 0.55,
  light: [0.62, -0.78],          // unit vector pointing at the light (right, above)
  ambient: '#d4dfe0',            // multiplied over the visitors' stones
  stoneRim: '#ffd9bf',
  vignette: '#061014', vignetteA: 0.5, grain: 0.4, fireflies: 0, birds: 1,
};
const night = {
  sky: [[0, '#050b12'], [0.3, '#081622'], [0.52, '#0d2432'], [0.7, '#133341'], [0.84, '#1a414f'], [0.93, '#224c58'], [1, '#2a5560']],
  skyGlow: { x: 1150, y: 170, r: 520, c: '#cfe0e2', a: 0.24 },
  night: 1,
  stars: 1, crescent: 0, fullMoon: 1, moonC: '#f1eedd', sun: 0, sunC: '#ffb27a',
  relief: [0.76, -0.36, 0.54],
  cloudLit: '#a6bec4', cloudShade: '#2c4856', cloudA: 0.5,
  snow: ['#1c3246', '#31506a', '#8aa5b6', '#b9ccd5', '#eaf1ef'], snowTop: ['#1c3246', '#31506a', '#93adbd', '#c5d6db', '#f4f8f3'],
  rock: '#0e1c27', rockLit: '#3f5769', flankTop: '#0e222b', flankBot: '#31525c', crev: '#27445a',
  hills: ['#274650', '#18333c', '#0f252c'], mist: '#86a8ae', mistA: 0.34,
  trees: ['#0b1e24', '#061318'],
  pagoda: '#0d2027', pagodaRoof: '#050f14', pagodaLit: '#a9c0c6',
  wallA: '#5b6d6f', wallB: '#3d4f54', wallStain: '#0d1d22', coping: '#08141a', copingLit: '#2c4750', baseStone: '#30444a',
  ground: ['#617578', '#4c6065', '#31444a'], rakeLight: '#c6d4d1', rakeDark: '#08181e',
  moss: ['#0f251c', '#193828', '#265137', '#447856'],
  water: ['#5d7f88', '#274853', '#0f2630', '#07151c'], waterLine: '#d9e6e4',
  red: '#8c3626', redLit: '#bd553c', redDark: '#4c1c17', fitting: '#070f13', bronze: '#ad9054',
  stone: '#56666c', stoneLit: '#90a3a5', stoneDark: '#25353c',
  glow: '#ffb85c', glowCore: '#fff0c4', glowA: 1.4,
  wood: '#17110f', woodLit: '#40312a', plaster: '#6f7d7d', plasterShade: '#445457', shoji: '#ffc56e', shojiCore: '#fff2cc',
  roof: '#101f25', roofLit: '#314c55', roofEdge: '#615644', roofMoss: '#204030',
  trunk: '#120e10', trunkLit: '#4a3d3d', needles: ['#050f0e', '#0a1f1a', '#123226', '#2c5d43'],
  culm: ['#122e24', '#204636', '#427458'], culmNode: '#07140f', leaf: ['#0c231c', '#16382b', '#285840'],
  rockFace: ['#15252c', '#2b3f47', '#58737a'], rockRim: '#c9dbde',
  koi: ['#b9c4c2', '#a8643a'],
  key: '#03090d', keyA: 0.6,
  light: [0.5, -0.87], ambient: '#748692', stoneRim: '#e2eef0',
  vignette: '#02070a', vignetteA: 0.6, grain: 0.38, fireflies: 1, birds: 0,
};
// Mid-morning: the sun is up and out of the picture, the snow is white, the lamps are out.
const day = {
  ...dawn,
  sky: [[0, '#2a5f7c'], [0.3, '#3f7d99'], [0.52, '#6aa3b6'], [0.7, '#9cc4c8'], [0.84, '#c9ddd2'], [0.93, '#e2e8d4'], [1, '#efe9d0']],
  skyGlow: { x: 1500, y: -60, r: 1000, c: '#fff3d0', a: 0.3 },
  stars: 0, crescent: 0, fullMoon: 0, moonC: '#f3ead2', sun: 0, sunC: '#fff0c8',
  relief: [0.63, -0.36, 0.69],
  cloudLit: '#fbf7ea', cloudShade: '#9dbac6', cloudA: 0.95,
  snow: ['#3b6d93', '#6f9fc0', '#b9d2e2', '#eef3f1', '#ffffff'], snowTop: ['#4a78a4', '#80aacb', '#c6dcea', '#f4f7f4', '#ffffff'],
  rock: '#27425a', rockLit: '#6b7f92', flankTop: '#1f4e63', flankBot: '#8fb6bb', crev: '#5c8fb3',
  hills: ['#7fb0b8', '#4f8590', '#2c5b66'], mist: '#eef1e2', mistA: 0.5,
  trees: ['#1f4a50', '#123036'],
  pagoda: '#234650', pagodaRoof: '#102930', pagodaLit: '#f3ead2',
  wallA: '#cfd3c2', wallB: '#a3b0a6', wallStain: '#3a5a5c', coping: '#22404a', copingLit: '#6f9597', baseStone: '#6f8384',
  ground: ['#c3cbbd', '#a9b5a8', '#74898a'], rakeLight: '#f4f6ea', rakeDark: '#233f47',
  moss: ['#1f4a33', '#2f6b45', '#469058', '#84c176'],
  water: ['#e6efe2', '#8fc2c4', '#2f7786', '#16465a'], waterLine: '#ffffff',
  red: '#c44a30', redLit: '#f08258', redDark: '#84301f', fitting: '#182a31', bronze: '#e2bd72',
  stone: '#93a1a1', stoneLit: '#c7d2c9', stoneDark: '#54666b',
  glow: '#ffc97f', glowCore: '#f3ecd9', glowA: 0,
  wood: '#33271f', woodLit: '#74573f', plaster: '#d9dccb', plasterShade: '#a3ada3', shoji: '#efe6cf', shojiCore: '#f7f1df',
  roof: '#2d4347', roofLit: '#6a8582', roofEdge: '#bca27c', roofMoss: '#4a8259',
  trunk: '#33282a', trunkLit: '#9a705a', needles: ['#0e2b26', '#1a4634', '#2b6a46', '#5aa66a'],
  culm: ['#245a49', '#377e63', '#7bbf98'], culmNode: '#143232', leaf: ['#1a443a', '#276350', '#44906c'],
  rockFace: ['#34494f', '#5c7377', '#9db0ac'], rockRim: '#fff4dd',
  koi: ['#f7efdf', '#f08a3c'],
  key: '#0d222a', keyA: 0.5,
  light: [0.5, -0.87], ambient: '#eef2ee', stoneRim: '#fff3dc',
  vignette: '#061014', vignetteA: 0.36, grain: 0.4, fireflies: 0, birds: 1,
};
// Last light: the sun going down in the west (the left), the summit lit from that side, the lamps just lit.
const dusk = {
  ...dawn,
  sky: [[0, '#161d3c'], [0.3, '#2c2f5c'], [0.52, '#564672'], [0.7, '#9c5d78'], [0.84, '#dd866a'], [0.93, '#f3ab70'], [1, '#f7c487']],
  skyGlow: { x: 300, y: 560, r: 900, c: '#ff9a5c', a: 0.6 },
  stars: 0.3, crescent: 0, fullMoon: 0, moonC: '#f3ead2', sun: 1, sunC: '#ffa868',
  relief: [-0.76, -0.36, 0.54],
  cloudLit: '#ffb48a', cloudShade: '#6a5a86', cloudA: 0.95,
  snow: ['#3a4673', '#6a6a9e', '#b98fb0', '#f3a98a', '#ffd9b0'], snowTop: ['#454a80', '#7f6fa5', '#d08a9c', '#ff9d74', '#ffd8a8'],
  rock: '#231f3c', rockLit: '#6a4f6e', flankTop: '#262c4f', flankBot: '#93809a', crev: '#5a5f93',
  hills: ['#7d7896', '#4f4f76', '#2c3254'], mist: '#f2c4a0', mistA: 0.55,
  trees: ['#1c2740', '#0f172b'],
  pagoda: '#1e2742', pagodaRoof: '#0d1226', pagodaLit: '#ffb07a',
  wallA: '#a79aa3', wallB: '#7b7488', wallStain: '#2f3050', coping: '#191d36', copingLit: '#6a6088', baseStone: '#585672',
  ground: ['#9590a0', '#7c7a90', '#535776'], rakeLight: '#f1d8c4', rakeDark: '#191c36',
  moss: ['#1b3334', '#285047', '#3c6e57', '#75a070'],
  water: ['#f1b58c', '#a8748c', '#3b3f72', '#171b3e'], waterLine: '#ffe2c4',
  red: '#b2402f', redLit: '#f0764a', redDark: '#6a2423', fitting: '#11142a', bronze: '#e0aa62',
  stone: '#7d7a90', stoneLit: '#c2a9a6', stoneDark: '#434361',
  glow: '#ffc06a', glowCore: '#fff0c8', glowA: 1.1,
  wood: '#261c22', woodLit: '#6c4a3e', plaster: '#b3a7ac', plasterShade: '#7f7a8c', shoji: '#ffcc80', shojiCore: '#fff1cc',
  roof: '#252a44', roofLit: '#6a5f80', roofEdge: '#b08a70', roofMoss: '#3c5e55',
  trunk: '#261d28', trunkLit: '#9a6450', needles: ['#0b1a22', '#143031', '#225042', '#55905e'],
  culm: ['#1d4340', '#2c6055', '#74a488'], culmNode: '#10222c', leaf: ['#14303a', '#1f4a48', '#3a7260'],
  rockFace: ['#2a2e48', '#4e5270', '#8f8aa0'], rockRim: '#ffc49c',
  koi: ['#f3dfd0', '#ef7f3c'],
  key: '#0a1024', keyA: 0.55,
  light: [-0.62, -0.78], ambient: '#d6cdd6', stoneRim: '#ffcfa8',
  vignette: '#070a18', vignetteA: 0.52, grain: 0.4, fireflies: 0.35, birds: 1,
};
const LOOKS = { dawn, day, dusk, night };
function mixVal(x, y, k) {
  if (typeof x === 'number') return x + (y - x) * k;
  if (typeof x === 'string') return x[0] === '#' && x.length === 7 ? mixc(x, y, k) : k < 0.5 ? x : y;
  if (Array.isArray(x)) return x.map((v, i) => mixVal(v, y[i], k));
  if (x && typeof x === 'object') { const o = {}; for (const kk in x) o[kk] = mixVal(x[kk], y[kk], k); return o; }
  return k < 0.5 ? x : y;
}

// visitors' stones: twenty-two kinds of rock and mineral, each with its own colour, grain and markings, and the shapes that rock
// tends to take. Pale rocks carry a dark name and dark rocks a pale one, so a carved name always reads: keep every
// pale rock light enough for dark lettering (and every dark one dark enough) when adding to this list.
//   share: how common · a, b: lit and shaded colour · fleck: how grainy · forms: the shapes it comes in, by weight
//   vein / pock / lichen: which of the weathering marks it can also carry (see marksOf)
const STONES = [
  { n: 'granite',      share: 9, a: '#d2c6bf', b: '#a39a95', fleck: 0.6,  lichen: 1, forms: { pebble: 4, loaf: 3, egg: 2, cobble: 2, wedge: 2 } },            // salt and pepper, pink feldspar
  { n: 'sandstone',    share: 8, a: '#d2b48a', b: '#a98a62', fleck: 1,    lichen: 1, forms: { slab: 4, loaf: 2, wedge: 2, tablet: 2 } },                      // fine beds, one set laid at a slant
  { n: 'basalt',       share: 8, a: '#48494a', b: '#27292a', fleck: 0.6,  dark: 1, vein: 1, lichen: 1, forms: { block: 5, broken: 2, pebble: 1 } },           // a length of column, gas holes, olivine
  { n: 'redrock',      share: 7, a: '#d39a73', b: '#b0734e', fleck: 0.7,  forms: { slab: 3, wedge: 3, loaf: 2, tablet: 2 } },                                // desert sandstone in sweeping stripes
  { n: 'slate',        share: 7, a: '#4f5e6c', b: '#323f4b', fleck: 0.4,  dark: 1, vein: 1, forms: { tablet: 5, slab: 2, shard: 2 } },                        // splits in sheets; a little fool's gold
  { n: 'gneiss',       share: 7, a: '#c4c4c2', b: '#94969a', fleck: 0.5,  lichen: 1, forms: { loaf: 3, wedge: 2, pebble: 2, slab: 1 } },                      // folded dark and light bands
  { n: 'limestone',    share: 6, a: '#e2ddd0', b: '#b9b4a6', fleck: 0.5,  pock: 1, lichen: 1, forms: { slab: 2, loaf: 3, pebble: 2, broken: 1 } },            // with a fossil or two
  { n: 'serpentinite', share: 6, a: '#9db79f', b: '#6f8f76', fleck: 0.4,  forms: { pebble: 3, skipper: 3, egg: 2, wedge: 1 } },                              // waxy green, mottled, white veins
  { n: 'schist',       share: 6, a: '#676069', b: '#423c47', fleck: 0.7,  dark: 1, forms: { skipper: 3, tablet: 2, wedge: 2, loaf: 2 } },                     // glinting mica, set with garnets
  { n: 'marble',       share: 5, a: '#ece9e0', b: '#bfbfba', fleck: 0.2,  forms: { pebble: 3, egg: 3, loaf: 2, skipper: 1 } },                               // white, with grey veins that wander
  { n: 'conglomerate', share: 5, a: '#c2ae92', b: '#96846c', fleck: 1,    forms: { lump: 3, cobble: 3, loaf: 2 } },                                          // puddingstone: pebbles set in sand
  { n: 'pumice',       share: 5, a: '#ddd3bd', b: '#b3a88f', fleck: 1,    forms: { lump: 5, cobble: 2 } },                                                   // pale froth, full of holes
  { n: 'ironstone',    share: 5, a: '#7a3328', b: '#4c1f1a', fleck: 0.4,  dark: 1, forms: { slab: 3, block: 2, pebble: 2, wedge: 2 } },                       // banded iron: red, steel and ochre
  { n: 'obsidian',     share: 5, a: '#2a2c33', b: '#121318', fleck: 0.1,  dark: 1, forms: { broken: 3, shard: 4, skipper: 1 } },                             // volcanic glass; sometimes snowflaked
  { n: 'scoria',       share: 4, a: '#6b3a33', b: '#40221f', fleck: 0.9,  dark: 1, forms: { lump: 5, shard: 2 } },                                           // cinder, maroon and holed
  { n: 'petwood',      share: 4, a: '#6e4a36', b: '#45301f', fleck: 0.4,  dark: 1, forms: { block: 3, loaf: 2 } },                                           // petrified wood: rings turned to stone
  // the rarer finds: minerals more than rocks, and the strongest colours in the garden
  { n: 'malachite',    share: 2, a: '#2f8a66', b: '#17523d', fleck: 0.1,  dark: 1, forms: { ball: 2, egg: 3, pebble: 3 } },                                   // banded greens, with an eye
  { n: 'lapis',        share: 2, a: '#2b4fa8', b: '#16296a', fleck: 0.5,  dark: 1, forms: { pebble: 3, egg: 2, loaf: 2 } },                                   // deep blue, flecked with fool's gold
  { n: 'rhodonite',    share: 2, a: '#e39bb0', b: '#b86f86', fleck: 0.3,  forms: { pebble: 3, loaf: 2, slab: 2 } },                                          // rose pink, veined in black
  { n: 'tigereye',     share: 2, a: '#9a6a22', b: '#5e3d12', fleck: 0.15, dark: 1, forms: { pebble: 3, skipper: 2, egg: 2 } },                                // silky gold and brown, with a moving sheen
  { n: 'dalmatian',    share: 2, a: '#e9e2d2', b: '#bfb8a6', fleck: 0.3,  forms: { pebble: 3, egg: 2, ball: 1 } },                                           // cream, spotted black
  { n: 'turquoise',    share: 2, a: '#6fcac6', b: '#3f9a98', fleck: 0.3,  forms: { lump: 3, pebble: 2, cobble: 2 } },                                        // sky blue, webbed with its matrix
];
// ...in thirteen forms, after the ways pebbles are sorted (disc, blade, roller, ball; freshly broken to well rounded) and
// the stones a garden is set with (flat, reclining, arching, low upright). Every one keeps a base it can sit on.
//   r: height ÷ width · ex: how blunt the ends (2 is an ellipse; exBig: the thick end)
//   ey: how flat the top · foot: how flat the base · tap: one end thicker · lean: the top pushed to one side · lump: unevenness
const FORMS = [
  { n: 'pebble',  r: [0.40, 0.48], ex: [2.6, 3.2], ey: [2.7, 3.2], foot: [3.0, 3.6], tap: 0.06, lean: 0.06, lump: 0.02 },    // well-rounded cobble
  { n: 'skipper', r: [0.28, 0.35], ex: [1.5, 1.9], ey: [2.3, 2.9], foot: [2.6, 3.2], tap: 0.05, lean: 0.04, lump: 0.012 },   // thin, ends drawn out: the one you skim
  { n: 'loaf',    r: [0.44, 0.55], ex: [2.4, 3.0], ey: [1.8, 2.1], foot: [3.8, 4.6], tap: 0.08, lean: 0.24, lump: 0.02 },    // level base, rounded back: the reclining stone
  { n: 'slab',    r: [0.34, 0.45], ex: [4.5, 7.0], ey: [4.2, 6.0], foot: [4.5, 6.0], tap: 0.05, lean: 0.02, lump: 0.008, splay: 0.1 }, // squared block with worn corners: the flat stone
  { n: 'wedge',   r: [0.40, 0.52], ex: [2.1, 2.5], exBig: [3.0, 4.0], ey: [2.8, 3.6], foot: [3.4, 4.2], tap: 0.36, lean: 0.08, lump: 0.016 }, // thick at one end: the arching stone
  { n: 'egg',     r: [0.50, 0.60], ex: [1.6, 1.85], exBig: [2.4, 2.9], ey: [1.9, 2.3], foot: [2.4, 2.9], tap: 0.22, lean: 0.12, lump: 0.012 }, // ovoid
  { n: 'cobble',  r: [0.62, 0.74], ex: [2.3, 2.9], ey: [2.2, 2.8], foot: [3.0, 3.8], tap: 0.08, lean: 0.1, lump: 0.03 },     // nearly as tall as wide: the low upright stone
  { n: 'broken',  r: [0.42, 0.54], facets: [6, 8] },                                                                         // not long off the cliff: flats and corners
  { n: 'shard',   r: [0.46, 0.6], facets: [5, 5] },                                                                           // sharper still: glass and split slate
  { n: 'block',   r: [0.52, 0.64], ex: [7.0, 10], ey: [6.0, 9.0], foot: [7.0, 10], tap: 0.03, lean: 0.05, lump: 0.006, splay: 0.06 }, // square-shouldered: a length of column, a sawn log
  { n: 'tablet',  r: [0.22, 0.28], ex: [3.5, 5.0], ey: [5.0, 7.0], foot: [5.0, 7.0], tap: 0.12, lean: 0.02, lump: 0.006 },   // a thin plate, split along its grain
  { n: 'lump',    r: [0.50, 0.64], ex: [2.2, 2.8], ey: [2.0, 2.6], foot: [3.2, 4.0], tap: 0.14, lean: 0.14, lump: 0.055 },   // knobbly and uneven: cinder, froth, puddingstone
  { n: 'ball',    r: [0.74, 0.86], ex: [2.0, 2.2], ey: [2.0, 2.2], foot: [2.6, 3.0], tap: 0.04, lean: 0.03, lump: 0.01 },    // a nodule, close to round
];
const KIND_SUM = STONES.reduce((a, k) => a + k.share, 0);
function kindOf(seed) { let v = rng(seed * 2971 + 3)() * KIND_SUM; for (const k of STONES) if ((v -= k.share) < 0) return k; return STONES[0]; }
// the form follows from the rock: slate comes in plates, basalt in blocks, pumice in lumps
function formOf(seed) {
  const forms = Object.entries(kindOf(seed).forms); let v = rng(seed * 7919 + 13)() * forms.reduce((a, [, s]) => a + s, 0);
  for (const [n, s] of forms) if ((v -= s) < 0) return FORMS.find((f) => f.n === n);
  return FORMS[0];
}

// ---------- what each rock looks like inside ----------
// make(r, w, h): work the pattern out once from the stone's own random numbers (x across ±w/2, y down ±h/2).
// draw(c, d, st, P): paint it; the caller has clipped to the stone's outline and lights and shades it afterwards.
const flow = (p) => (x) => p.a * Math.sin(x * p.k + p.ph) + p.b * Math.sin(x * p.k * 2.3 + p.ph * 1.7) + p.s * x;   // how the layers of a rock rise and fall across it
const mkFlow = (r, amp, k, slope) => ({ a: amp * (0.6 + r() * 0.8), b: amp * 0.3 * r(), k: k * (0.7 + r() * 0.6), ph: r() * TAU, s: (r() - 0.5) * slope });
function ribbon(c, f, y0, t0, t1, w) {                         // one layer, from y0 down, t0 thick at one end and t1 at the other
  const n = 14, X = (i) => -w * 0.6 + (i / n) * w * 1.2;
  c.beginPath(); for (let i = 0; i <= n; i++) c[i ? 'lineTo' : 'moveTo'](X(i), y0 + f(X(i)));
  for (let i = n; i >= 0; i--) c.lineTo(X(i), y0 + f(X(i)) + t0 + (t1 - t0) * (i / n));
  c.closePath(); c.fill();
}
function seam(c, f, y0, w) { const n = 14; c.beginPath(); for (let i = 0; i <= n; i++) { const x = -w * 0.6 + (i / n) * w * 1.2; c[i ? 'lineTo' : 'moveTo'](x, y0 + f(x)); } c.stroke(); }
const scatter = (r, n, w, h, more) => Array.from({ length: n }, () => [(r() - 0.5) * w, (r() - 0.5) * h, ...more()]);
const holesOf = (r, w, h, per, lo, hi) => scatter(r, Math.round((w * h) / per), w, h, () => { const q = lo + r() * r() * (hi - lo); return [q, q * (0.55 + r() * 0.4), r() * Math.PI]; });
function holes(c, list, P, deep, rim) {                        // gas holes: a dark hollow with light caught on its lower lip
  c.fillStyle = `rgba(255,255,255,${rim})`; c.beginPath(); list.forEach(([x, y, a, b, t]) => { c.moveTo(x + a, y + 0.6); c.ellipse(x, y + 0.6, a, b, t, 0, TAU); }); c.fill();
  c.fillStyle = rgba(P.key, deep); c.beginPath(); list.forEach(([x, y, a, b, t]) => { c.moveTo(x + a, y); c.ellipse(x, y, a, b, t, 0, TAU); }); c.fill();
}
const bz = (v, t) => { const u = 1 - t; return [u * u * u * v[0] + 3 * u * u * t * v[2] + 3 * u * t * t * v[4] + t * t * t * v[6], u * u * u * v[1] + 3 * u * u * t * v[3] + 3 * u * t * t * v[5] + t * t * t * v[7]]; };
const across = (r, w, h, wander) => { const y = (r() - 0.5) * h, s = (r() - 0.5) * 1.1; return [-w, y - s * w, -w * 0.3, y + (r() - 0.5) * wander, w * 0.3, y + (r() - 0.5) * wander, w, y + s * w]; };   // a vein from one side of the stone to the other
const curve = (c, v) => { c.beginPath(); c.moveTo(v[0], v[1]); c.bezierCurveTo(v[2], v[3], v[4], v[5], v[6], v[7]); c.stroke(); };
const ROCKS = {
  granite: {
    make: (r, w, h) => ({
      spar: scatter(r, 10 + Math.round((w * h) / 380), w, h, () => [2.2 + r() * 4, r() * Math.PI, r() < 0.7 ? '#e8b4a2' : '#f0eadc']),
      mica: scatter(r, 26 + Math.round((w * h) / 110), w, h, () => [0.5 + r() * 1.3, r() * Math.PI]),
      quartz: scatter(r, 8 + Math.round((w * h) / 500), w, h, () => [0.5 + r() * 0.9]),
    }),
    draw(c, d) {
      d.spar.forEach(([x, y, q, a, col]) => { c.fillStyle = rgba(col, 0.5); c.beginPath(); c.ellipse(x, y, q, q * 0.62, a, 0, TAU); c.fill(); });
      c.fillStyle = 'rgba(28,30,34,0.56)'; c.beginPath(); d.mica.forEach(([x, y, q, a]) => { c.moveTo(x + q, y); c.ellipse(x, y, q, q * 0.42, a, 0, TAU); }); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); d.quartz.forEach(([x, y, q]) => { c.moveTo(x + q, y); c.arc(x, y, q, 0, TAU); }); c.fill();
    },
  },
  sandstone: {
    make(r, w, h) {
      const f = mkFlow(r, 2.2, 0.045, 0.14), beds = [], n = Math.round(h / 3), yc = (r() - 0.5) * h * 0.4, ht = h * (0.2 + r() * 0.1), tilt = (r() < 0.5 ? -1 : 1) * (0.28 + r() * 0.2);
      for (let i = 0; i < n; i++) beds.push([-h / 2 + (i + r() * 0.6) * (h / n), r() < 0.5, 0.5 + r() * 0.7]);
      return { f, beds, yc, ht, tilt, rust: [(r() - 0.5) * h * 0.6, 1.6 + r() * 2.4] };
    },
    draw(c, d, st) {
      const f = flow(d.f), { w, h } = st;
      c.fillStyle = 'rgba(150,72,38,0.26)'; ribbon(c, f, d.rust[0], d.rust[1], d.rust[1] * 1.4, w);
      d.beds.forEach(([y, pale, wd]) => { if (y > d.yc && y < d.yc + d.ht) return; c.strokeStyle = pale ? 'rgba(255,244,222,0.3)' : 'rgba(92,60,34,0.24)'; c.lineWidth = wd; seam(c, f, y, w); });
      c.save(); c.beginPath(); for (let i = 0; i <= 14; i++) { const x = -w * 0.6 + (i / 14) * w * 1.2; c[i ? 'lineTo' : 'moveTo'](x, d.yc + f(x)); } for (let i = 14; i >= 0; i--) { const x = -w * 0.6 + (i / 14) * w * 1.2; c.lineTo(x, d.yc + d.ht + f(x)); } c.clip();   // the cross-bedded set: laid down at a slant by wind or current
      c.strokeStyle = 'rgba(92,60,34,0.26)'; c.lineWidth = 0.7; c.beginPath(); for (let x = -w; x < w; x += 4.5) { c.moveTo(x, d.yc + d.ht + 6); c.lineTo(x + (d.ht + 12) / d.tilt * 0.35, d.yc - 6); } c.stroke(); c.restore();
      c.strokeStyle = 'rgba(92,60,34,0.34)'; c.lineWidth = 0.8; seam(c, f, d.yc, w); seam(c, f, d.yc + d.ht, w);
    },
  },
  redrock: {
    make(r, w, h) {
      const f = mkFlow(r, 5.5, 0.03, 0.3), n = 6 + Math.floor(r() * 4), bands = [];
      for (let i = 0; i < n; i++) bands.push([-h * 0.7 + (i + r() * 0.5) * (h * 1.4 / n), 1.2 + r() * 2.8, 1.2 + r() * 3.4, r() < 0.62 ? '#f3dfc4' : '#8a4428', 0.34 + r() * 0.22]);
      return { f, bands };
    },
    draw(c, d, st) { const f = flow(d.f); d.bands.forEach(([y, t0, t1, col, al]) => { c.fillStyle = rgba(col, al); ribbon(c, f, y, t0, t1, st.w); }); },
  },
  limestone: {
    make(r, w, h) {
      const spot = () => [(r() - 0.5) * w * 0.7, (r() - 0.5) * h * 0.5];
      return {
        coil: r() < 0.75 ? [...spot(), 4.5 + r() * 3.5, r() * TAU, r() < 0.5 ? -1 : 1] : null,
        shells: Array.from({ length: 1 + Math.floor(r() * 2) }, () => [...spot(), 3.5 + r() * 2.5, r() * TAU]),
        rings: Array.from({ length: 2 + Math.floor(r() * 4) }, () => [...spot(), 0.9 + r() * 0.9]),
      };
    },
    draw(c, d) {
      c.strokeStyle = 'rgba(92,76,50,0.5)'; c.lineWidth = 0.9; c.lineJoin = 'round';
      if (d.coil) {                                             // an ammonite: a coil, and the walls between its chambers
        const [x, y, R, a0, dir] = d.coil, T = TAU * 2.6, rad = (t) => R * (t / T) ** 1.35;
        c.beginPath(); for (let t = 0.6; t <= T; t += 0.22) { const q = rad(t), a = a0 + dir * t; c[t < 0.7 ? 'moveTo' : 'lineTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } c.stroke();
        c.lineWidth = 0.6; c.beginPath(); for (let t = T - TAU; t < T; t += 0.5) { const a = a0 + dir * t, q0 = rad(t - TAU), q1 = rad(t); c.moveTo(x + Math.cos(a) * q0, y + Math.sin(a) * q0); c.lineTo(x + Math.cos(a + dir * 0.18) * q1, y + Math.sin(a + dir * 0.18) * q1); } c.stroke();
      }
      d.shells.forEach(([x, y, R, a]) => {                      // a scallop: a fan of ribs
        c.fillStyle = 'rgba(92,76,50,0.1)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, y); c.arc(x, y, R, a - 0.95, a + 0.95); c.closePath(); c.fill(); c.stroke();
        c.lineWidth = 0.5; c.beginPath(); for (let k = -2; k <= 2; k++) { c.moveTo(x, y); c.lineTo(x + Math.cos(a + k * 0.34) * R, y + Math.sin(a + k * 0.34) * R); } c.stroke();
      });
      c.lineWidth = 0.7; d.rings.forEach(([x, y, q]) => { c.beginPath(); c.arc(x, y, q, 0, TAU); c.stroke(); });   // sea-lily stems, end on
    },
  },
  pumice: { make: (r, w, h) => ({ list: holesOf(r, w, h, 20, 0.6, 3.4) }), draw: (c, d, st, P) => holes(c, d.list, P, 0.34, 0.24) },
  scoria: { make: (r, w, h) => ({ list: holesOf(r, w, h, 22, 0.7, 3.4) }), draw: (c, d, st, P) => holes(c, d.list, P, 0.52, 0.2) },
  serpentinite: {
    make: (r, w, h) => ({
      mott: scatter(r, 7 + Math.floor(r() * 5), w, h, () => [3 + r() * 5, r() * TAU]),
      veins: Array.from({ length: 2 + Math.floor(r() * 2) }, () => { const y = (r() - 0.5) * h * 0.8, s = (r() - 0.5) * 0.9; return [-w, y - s * w, -w * 0.3, y + (r() - 0.5) * 12, w * 0.3, y + (r() - 0.5) * 12, w, y + s * w, 0.5 + r() * 0.9]; }),
    }),
    draw(c, d) {
      c.fillStyle = 'rgba(40,84,58,0.2)'; d.mott.forEach(([x, y, q, a]) => { for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x + Math.cos(a + i * 1.9) * q * 0.6, y + Math.sin(a + i * 1.9) * q * 0.4, q * (0.5 + (i % 3) * 0.16), q * (0.34 + (i % 2) * 0.14), a + i, 0, TAU); c.fill(); } });
      d.veins.forEach((v) => { c.strokeStyle = 'rgba(244,246,236,0.2)'; c.lineWidth = v[8] * 2.6; c.beginPath(); c.moveTo(v[0], v[1]); c.bezierCurveTo(v[2], v[3], v[4], v[5], v[6], v[7]); c.stroke(); c.strokeStyle = 'rgba(244,246,236,0.62)'; c.lineWidth = v[8]; c.stroke(); });
    },
  },
  marble: {
    make: (r, w, h) => ({
      cloud: scatter(r, 3 + Math.floor(r() * 2), w, h, () => [w * (0.14 + r() * 0.14), r() * Math.PI]),
      veins: Array.from({ length: 3 + Math.floor(r() * 3) }, () => { const y = (r() - 0.5) * h, s = (r() - 0.5) * 1.1; return [-w, y - s * w, -w * 0.3, y + (r() - 0.5) * 16, w * 0.3, y + (r() - 0.5) * 16, w, y + s * w, 0.5 + r() * 1.1, r() < 0.22]; }),
    }),
    draw(c, d) {
      c.fillStyle = 'rgba(96,110,126,0.1)'; d.cloud.forEach(([x, y, q, a]) => { c.beginPath(); c.ellipse(x, y, q, q * 0.45, a, 0, TAU); c.fill(); });
      d.veins.forEach((v) => { c.strokeStyle = 'rgba(92,106,122,0.14)'; c.lineWidth = v[8] * 3.2; c.beginPath(); c.moveTo(v[0], v[1]); c.bezierCurveTo(v[2], v[3], v[4], v[5], v[6], v[7]); c.stroke(); c.strokeStyle = v[9] ? 'rgba(176,134,62,0.6)' : 'rgba(78,90,106,0.42)'; c.lineWidth = v[8] * 0.8; c.stroke(); });
    },
  },
  gneiss: {
    make(r, w, h) {
      const f = mkFlow(r, 4, 0.05, 0.16), n = 5 + Math.floor(r() * 3), bands = [];
      for (let i = 0; i < n; i++) bands.push([-h * 0.6 + (i + r() * 0.5) * (h * 1.2 / n), 0.8 + r() * 2.6, 0.8 + r() * 3.2, r() < 0.7]);
      return { f, bands, eyes: scatter(r, 1 + Math.floor(r() * 2), w * 0.7, h * 0.5, () => [4 + r() * 3]) };
    },
    draw(c, d, st) {
      const f = flow(d.f);
      d.bands.forEach(([y, t0, t1, dark]) => { c.fillStyle = dark ? 'rgba(42,46,52,0.34)' : 'rgba(238,196,180,0.5)'; ribbon(c, f, y, t0, t1, st.w); });
      d.eyes.forEach(([x, y, q]) => { const yy = y + f(x); c.fillStyle = 'rgba(244,240,230,0.7)'; c.strokeStyle = 'rgba(42,46,52,0.4)'; c.lineWidth = 0.8; c.beginPath(); c.ellipse(x, yy, q, q * 0.4, 0, 0, TAU); c.fill(); c.stroke(); });   // augen: an eye of feldspar the bands flow round
    },
  },
  conglomerate: {
    make: (r, w, h) => ({ clasts: scatter(r, Math.max(8, Math.round((w * h) / 250)), w * 0.94, h * 0.9, () => { const q = 2.4 + r() * r() * 5.5; return [q, q * (0.6 + r() * 0.28), r() * Math.PI, ['#8a4a35', '#e8dfcc', '#5d6670', '#c9a15e', '#3b3f44', '#f4f1ea', '#9aa78f'][Math.floor(r() * 7)]]; }) }),
    draw(c, d, st, P) {
      c.fillStyle = rgba(P.key, 0.26); c.beginPath(); d.clasts.forEach(([x, y, a, b, t]) => { c.moveTo(x + a + 0.6, y + 0.9); c.ellipse(x + 0.3, y + 0.9, a + 0.3, b + 0.3, t, 0, TAU); }); c.fill();
      d.clasts.forEach(([x, y, a, b, t, col]) => { c.fillStyle = rgba(col, 0.9); c.beginPath(); c.ellipse(x, y, a, b, t, 0, TAU); c.fill(); });
      c.fillStyle = 'rgba(255,255,255,0.26)'; c.beginPath(); d.clasts.forEach(([x, y, a, b, t]) => { c.moveTo(x + a * 0.45, y - b * 0.4); c.ellipse(x, y - b * 0.4, a * 0.45, b * 0.22, t, 0, TAU); }); c.fill();
    },
  },
  basalt: {
    make: (r, w, h) => ({
      list: holesOf(r, w, h, 60, 0.7, 2.6),
      joints: Array.from({ length: 1 + Math.floor(r() * 2) }, () => [(r() - 0.5) * w * 0.7, (r() - 0.5) * 0.24, (r() - 0.5) * 5]),
      olivine: scatter(r, 2 + Math.floor(r() * 4), w * 0.8, h * 0.7, () => [0.8 + r() * 0.9, r() * Math.PI]),
    }),
    draw(c, d, st, P) {
      const h = st.h;
      d.joints.forEach(([x, tilt, jog]) => {                    // the cracks a lava flow splits along as it cools into columns
        const line = (dx) => { c.beginPath(); c.moveTo(x + dx - tilt * h, -h); c.lineTo(x + dx + jog * 0.3, -h * 0.1); c.lineTo(x + dx + jog, h * 0.08); c.lineTo(x + dx + jog + tilt * h, h); c.stroke(); };
        c.lineWidth = 0.9; c.strokeStyle = rgba(P.key, 0.4); line(0); c.strokeStyle = 'rgba(255,255,255,0.1)'; line(1);
      });
      holes(c, d.list, P, 0.52, 0.2);
      c.fillStyle = 'rgba(168,190,92,0.8)'; c.beginPath(); d.olivine.forEach(([x, y, q, a]) => { c.moveTo(x + q, y); c.ellipse(x, y, q, q * 0.6, a, 0, TAU); }); c.fill();
    },
  },
  obsidian: {
    make(r, w, h) {
      const side = r() < 0.5 ? -1 : 1;
      return {
        arcs: [side * w * (0.3 + r() * 0.2), h * (0.1 + r() * 0.3), Array.from({ length: 3 + Math.floor(r() * 3) }, (_, i) => 5 + i * (3.5 + r() * 2.5))],
        gloss: Array.from({ length: 2 + Math.floor(r() * 2) }, () => [(r() - 0.5) * w * 0.6, -h * (0.1 + r() * 0.26), 10 + r() * 18, (r() - 0.5) * 0.5, 1.4 + r() * 1.8]),
        snow: r() < 0.35 ? scatter(r, 5 + Math.floor(r() * 5), w * 0.8, h * 0.7, () => [1.5 + r() * 1.9, r() * TAU]) : [],
      };
    },
    draw(c, d) {
      const [ox, oy, radii] = d.arcs;                           // conchoidal fracture: ripples spreading from where it was struck
      c.strokeStyle = 'rgba(210,220,236,0.26)'; c.lineWidth = 0.7; radii.forEach((q) => { c.beginPath(); c.arc(ox, oy, q, 0, TAU); c.stroke(); });
      c.fillStyle = 'rgba(236,242,255,0.64)'; d.gloss.forEach(([x, y, len, a, wd]) => { const dx = Math.cos(a) * len / 2, dy = Math.sin(a) * len / 2; c.beginPath(); c.moveTo(x - dx, y - dy); c.quadraticCurveTo(x, y - wd * 1.6, x + dx, y + dy); c.quadraticCurveTo(x, y - wd * 0.4, x - dx, y - dy); c.fill(); });
      c.fillStyle = 'rgba(214,218,214,0.66)'; d.snow.forEach(([x, y, q, a]) => { for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + Math.cos(a + i * 1.05) * q * 0.6, y + Math.sin(a + i * 1.05) * q * 0.6, q * (0.36 + (i % 2) * 0.14), 0, TAU); c.fill(); } });   // snowflake obsidian
    },
  },
  slate: {
    make: (r, w, h) => ({
      slope: (r() - 0.5) * 0.2,
      lines: Array.from({ length: 6 + Math.floor(r() * 5) }, () => [(r() - 0.5) * h, 0.4 + r() * 0.5]),
      split: [(r() - 0.5) * h * 0.5, (r() - 0.7) * w * 0.5, w * (0.3 + r() * 0.4)],
      pyrite: r() < 0.5 ? scatter(r, 2 + Math.floor(r() * 4), w * 0.8, h * 0.6, () => [0.9 + r() * 0.7, r() * Math.PI]) : [],
    }),
    draw(c, d, st, P) {
      const w = st.w;
      c.strokeStyle = 'rgba(226,234,240,0.15)'; d.lines.forEach(([y, wd]) => { c.lineWidth = wd; c.beginPath(); c.moveTo(-w, y - d.slope * w); c.lineTo(w, y + d.slope * w); c.stroke(); });
      const [y, x0, len] = d.split, at = (x) => y + d.slope * x;  // where a sheet has come away: a step, lit above and shadowed below
      c.lineWidth = 1.1; c.strokeStyle = rgba(P.key, 0.4); c.beginPath(); c.moveTo(x0, at(x0) + 0.9); c.lineTo(x0 + len, at(x0 + len) + 0.9); c.stroke();
      c.strokeStyle = 'rgba(226,234,240,0.3)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x0, at(x0)); c.lineTo(x0 + len, at(x0 + len)); c.stroke();
      c.fillStyle = 'rgba(222,190,96,0.9)'; d.pyrite.forEach(([x, yy, q, a]) => { const co = Math.cos(a) * q, si = Math.sin(a) * q; c.beginPath(); c.moveTo(x + co, yy + si); c.lineTo(x - si, yy + co); c.lineTo(x - co, yy - si); c.lineTo(x + si, yy - co); c.closePath(); c.fill(); });   // cubes of fool's gold
    },
  },
  ironstone: {
    make(r, w, h) {
      const f = mkFlow(r, 1.6, 0.05, 0.12), bands = []; let y = -h * 0.62;
      while (y < h * 0.62) { const t = 0.9 + r() * 2.6, k = r(); bands.push([y, t, t * (0.7 + r() * 0.6), k < 0.5 ? 'rgba(168,174,184,0.5)' : k < 0.8 ? 'rgba(34,14,12,0.46)' : 'rgba(206,146,62,0.55)']); y += t + 0.8 + r() * 2.2; }
      return { f, bands };
    },
    draw(c, d, st) { const f = flow(d.f); d.bands.forEach(([y, t0, t1, col]) => { c.fillStyle = col; ribbon(c, f, y, t0, t1, st.w); }); },
  },
  schist: {
    make: (r, w, h) => ({
      grain: (r() - 0.5) * 0.5,
      glints: scatter(r, 22 + Math.round((w * h) / 150), w, h, () => [1.6 + r() * 3.4]),
      garnets: scatter(r, 4 + Math.floor(r() * 6), w * 0.86, h * 0.76, () => [1.1 + r() * 1.2]),
    }),
    draw(c, d, st, P) {
      const co = Math.cos(d.grain), si = Math.sin(d.grain);
      c.strokeStyle = 'rgba(232,228,240,0.36)'; c.lineWidth = 0.7; c.beginPath(); d.glints.forEach(([x, y, len]) => { c.moveTo(x - co * len, y - si * len); c.lineTo(x + co * len, y + si * len); }); c.stroke();
      c.fillStyle = rgba(P.key, 0.5); c.beginPath(); d.garnets.forEach(([x, y, q]) => { c.moveTo(x + q + 0.6, y + 0.4); c.arc(x, y + 0.4, q + 0.6, 0, TAU); }); c.fill();
      c.fillStyle = 'rgba(142,30,46,0.95)'; c.beginPath(); d.garnets.forEach(([x, y, q]) => { c.moveTo(x + q, y); c.arc(x, y, q, 0, TAU); }); c.fill();
      c.fillStyle = 'rgba(255,214,214,0.6)'; c.beginPath(); d.garnets.forEach(([x, y, q]) => { c.moveTo(x - q * 0.1, y - q * 0.35); c.arc(x - q * 0.3, y - q * 0.35, q * 0.28, 0, TAU); }); c.fill();
    },
  },
  petwood: {
    make: (r, w, h) => ({
      at: [(r() - 0.5) * w * 0.36, h * (0.04 + r() * 0.16)], squash: 0.42 + r() * 0.2,
      rings: Array.from({ length: 7 + Math.floor(r() * 4) }, (_, i) => [3 + i * (w * 0.075) + r() * 2.4, r() < 0.55, 0.6 + r() * 1]),
      cracks: Array.from({ length: 2 + Math.floor(r() * 2) }, () => [r() * TAU, w * (0.14 + r() * 0.3)]),
    }),
    draw(c, d, st, P) {
      const [x, y] = d.at;
      d.rings.forEach(([q, dark, wd]) => { c.strokeStyle = dark ? 'rgba(30,16,8,0.34)' : 'rgba(214,176,128,0.26)'; c.lineWidth = wd; c.beginPath(); c.ellipse(x, y, q, q * d.squash, 0, 0, TAU); c.stroke(); });   // growth rings
      c.strokeStyle = rgba(P.key, 0.36); c.lineWidth = 0.8; c.beginPath(); d.cracks.forEach(([a, len]) => { c.moveTo(x + Math.cos(a) * 2, y + Math.sin(a) * 2 * d.squash); c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len * d.squash); }); c.stroke();
      c.strokeStyle = 'rgba(30,16,8,0.3)'; c.lineWidth = 5; c.stroke(st.path);   // the bark
    },
  },
  malachite: {
    make(r, w, h) {
      const f = mkFlow(r, 4.5, 0.06, 0.2), bands = []; let y = -h * 0.75;
      while (y < h * 0.75) { const t = 1 + r() * 2.2; bands.push([y, t, t * (0.6 + r() * 0.8), r() < 0.5]); y += t + 0.6 + r() * 1.6; }
      return { f, bands, eye: [(r() < 0.5 ? -1 : 1) * w * (0.22 + r() * 0.14), (r() - 0.5) * h * 0.3, h * (0.24 + r() * 0.1), 0.62 + r() * 0.2] };
    },
    draw(c, d, st) {
      const f = flow(d.f), [x, y, R, sq] = d.eye;
      d.bands.forEach(([yy, t0, t1, lit]) => { c.fillStyle = lit ? 'rgba(126,214,166,0.46)' : 'rgba(8,48,34,0.46)'; ribbon(c, f, yy, t0, t1, st.w); });
      for (let q = R, i = 0; q > 0.8; q -= 2.1, i++) { c.fillStyle = i % 2 ? 'rgba(126,214,166,0.9)' : 'rgba(14,70,50,0.95)'; c.beginPath(); c.ellipse(x, y, q, q * sq, 0, 0, TAU); c.fill(); }   // the eye: where the bands closed round a point
    },
  },
  lapis: {
    make: (r, w, h) => ({
      deep: scatter(r, 5 + Math.floor(r() * 4), w, h, () => [4 + r() * 7, r() * Math.PI]),
      calcite: scatter(r, 2 + Math.floor(r() * 2), w * 0.8, h * 0.7, () => [6 + r() * 12, 0.8 + r() * 1.6, (r() - 0.5) * 1.2]),
      gold: (() => { const cx = (r() - 0.5) * w * 0.5, cy = (r() - 0.5) * h * 0.4; return Array.from({ length: 12 + Math.floor(r() * 12) }, () => [cx + (r() - 0.5) * w * (r() < 0.7 ? 0.4 : 0.9), cy + (r() - 0.5) * h * (r() < 0.7 ? 0.4 : 0.9), 0.4 + r() * 0.8]); })(),
    }),
    draw(c, d) {
      c.fillStyle = 'rgba(10,22,84,0.3)'; d.deep.forEach(([x, y, q, a]) => { c.beginPath(); c.ellipse(x, y, q, q * 0.55, a, 0, TAU); c.fill(); });
      c.fillStyle = 'rgba(236,240,250,0.36)'; d.calcite.forEach(([x, y, len, wd, a]) => { c.beginPath(); c.ellipse(x, y, len, wd, a, 0, TAU); c.fill(); });
      c.fillStyle = 'rgba(238,206,110,0.95)'; c.beginPath(); d.gold.forEach(([x, y, q]) => { c.moveTo(x + q, y); c.arc(x, y, q, 0, TAU); }); c.fill();
    },
  },
  rhodonite: {
    make(r, w, h) {
      const veins = Array.from({ length: 2 + Math.floor(r() * 2) }, () => [...across(r, w, h, 18), 0.5 + r() * 0.8]);
      const twigs = []; veins.forEach((v) => { for (let i = 0, n = 2 + Math.floor(r() * 3); i < n; i++) { const [x, y] = bz(v, 0.3 + r() * 0.4), a = r() * TAU, len = 3 + r() * 8; twigs.push([x, y, x + Math.cos(a) * len, y + Math.sin(a) * len]); } });
      return { veins, twigs, stain: scatter(r, 2, w * 0.7, h * 0.6, () => [4 + r() * 6, r() * Math.PI]) };
    },
    draw(c, d) {
      c.fillStyle = 'rgba(40,28,34,0.16)'; d.stain.forEach(([x, y, q, a]) => { c.beginPath(); c.ellipse(x, y, q, q * 0.5, a, 0, TAU); c.fill(); });
      c.strokeStyle = 'rgba(28,20,26,0.62)'; d.veins.forEach((v) => { c.lineWidth = v[8]; curve(c, v); });
      c.lineWidth = 0.6; c.beginPath(); d.twigs.forEach(([x0, y0, x1, y1]) => { c.moveTo(x0, y0); c.lineTo(x1, y1); }); c.stroke();
    },
  },
  tigereye: {
    make(r, w, h) {
      const f = mkFlow(r, 1.4, 0.07, 0.1), bands = []; let y = -h * 0.62;
      while (y < h * 0.62) { const t = 0.7 + r() * 1.5; bands.push([y, t, t * (0.7 + r() * 0.6), r() < 0.55]); y += t + 0.5 + r() * 1.4; }
      return { f, bands, sheen: [(r() - 0.5) * w * 0.5, (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.3), w * (0.1 + r() * 0.08)] };
    },
    draw(c, d, st) {
      const f = flow(d.f), [x, lean, wd] = d.sheen, h = st.h;
      d.bands.forEach(([y, t0, t1, gold]) => { c.fillStyle = gold ? 'rgba(244,196,92,0.5)' : 'rgba(44,24,6,0.42)'; ribbon(c, f, y, t0, t1, st.w); });
      const g = c.createLinearGradient(x - wd, 0, x + wd, 0); g.addColorStop(0, 'rgba(255,236,170,0)'); g.addColorStop(0.5, 'rgba(255,236,170,0.34)'); g.addColorStop(1, 'rgba(255,236,170,0)');   // the cat's-eye bar of light
      c.save(); c.transform(1, 0, lean, 1, 0, 0); c.fillStyle = g; c.fillRect(x - wd, -h, wd * 2, h * 2); c.restore();
    },
  },
  dalmatian: {
    make: (r, w, h) => ({ spots: scatter(r, Math.round((w * h) / 150), w * 0.96, h * 0.92, () => { const q = 0.8 + r() * r() * 2.8; return [q, q * (0.6 + r() * 0.4), r() * Math.PI, r() < 0.82]; }) }),
    draw(c, d) { d.spots.forEach(([x, y, a, b, t, black]) => { c.fillStyle = black ? 'rgba(38,32,30,0.82)' : 'rgba(112,78,56,0.7)'; c.beginPath(); c.ellipse(x, y, a, b, t, 0, TAU); c.fill(); }); },
  },
  turquoise: {
    make(r, w, h) {
      const web = Array.from({ length: 3 + Math.floor(r() * 3) }, () => { const a = r() * Math.PI, co = Math.cos(a) * w, si = Math.sin(a) * w, x = (r() - 0.5) * w * 0.5, y = (r() - 0.5) * h * 0.5; return [x - co, y - si, x - co * 0.3 + (r() - 0.5) * 12, y - si * 0.3 + (r() - 0.5) * 12, x + co * 0.3 + (r() - 0.5) * 12, y + si * 0.3 + (r() - 0.5) * 12, x + co, y + si, 0.4 + r() * 0.7]; });
      const links = []; for (let i = 0; i + 1 < web.length; i++) { const p = bz(web[i], 0.35 + r() * 0.3), q = bz(web[i + 1], 0.35 + r() * 0.3); links.push([...p, (p[0] + q[0]) / 2 + (r() - 0.5) * 8, (p[1] + q[1]) / 2 + (r() - 0.5) * 8, ...q]); }
      return { web, links, blots: scatter(r, 2 + Math.floor(r() * 3), w * 0.8, h * 0.7, () => [1.6 + r() * 3, r() * Math.PI]) };
    },
    draw(c, d) {
      c.fillStyle = 'rgba(58,40,28,0.5)'; d.blots.forEach(([x, y, q, a]) => { c.beginPath(); c.ellipse(x, y, q, q * 0.6, a, 0, TAU); c.fill(); });
      c.strokeStyle = 'rgba(58,40,28,0.56)'; d.web.forEach((v) => { c.lineWidth = v[8]; curve(c, v); });
      c.lineWidth = 0.6; c.beginPath(); d.links.forEach(([x0, y0, mx, my, x1, y1]) => { c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); }); c.stroke();
    },
  },
};
// the outline of one stone in its own coordinates (x right, y down, about its middle); the caller takes its convex hull
function stoneLocal(w, h, seed) {
  const f = formOf(seed), r = rng(seed), a = w / 2, b = h / 2, pick = ([lo, hi]) => lo + r() * (hi - lo), flip = r() < 0.5 ? -1 : 1;
  let pts = [];
  if (f.facets) {                                              // a level base, then corners over the top, each a little worn
    const N = Math.round(pick(f.facets)) - 2, V = [[a * (0.5 + r() * 0.3), b * 0.9]];
    for (let j = 0; j < N; j++) { const t = 0.3 - (j / (N - 1)) * (Math.PI + 0.6) + (r() - 0.5) * 0.32, k = 0.9 + r() * 0.16, c = Math.cos(t), s = Math.sin(t); V.push([Math.sign(c) * Math.abs(c) ** 0.72 * a * k, Math.sign(s) * Math.abs(s) ** 0.72 * b * k]); }
    V.push([-a * (0.5 + r() * 0.3), b * 0.9]);
    const hull = hullOf(V), m = hull.length;
    for (let i = 0; i < m; i++) {
      const v = hull[i], p = hull[(i + m - 1) % m], q = hull[(i + 1) % m], lp = Math.hypot(p[0] - v[0], p[1] - v[1]), lq = Math.hypot(q[0] - v[0], q[1] - v[1]), d = Math.min(lp, lq) * 0.3;
      const A = [v[0] + (p[0] - v[0]) / lp * d, v[1] + (p[1] - v[1]) / lp * d], B = [v[0] + (q[0] - v[0]) / lq * d, v[1] + (q[1] - v[1]) / lq * d];
      pts.push(A, [A[0] * 0.25 + v[0] * 0.5 + B[0] * 0.25, A[1] * 0.25 + v[1] * 0.5 + B[1] * 0.25], B, [(v[0] + q[0]) / 2, (v[1] + q[1]) / 2]);
    }
  } else {
    const exL = pick(f.ex), exR = pick(f.exBig || f.ex), eyT = pick(f.ey), eyB = pick(f.foot);
    const tap = f.tap * (0.5 + r() * 0.5) * (f.exBig ? 1 : r() < 0.5 ? -1 : 1), lean = f.lean * (r() * 2 - 1), splay = (f.splay || 0) * (r() * 2 - 1), ph = r() * TAU, lump = f.lump * (0.6 + r() * 0.8), n = 32;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU, c = Math.cos(t), s = Math.sin(t), ex = c < 0 ? exL : exR, ey = s < 0 ? eyT : eyB;
      let x = Math.sign(c) * Math.abs(c) ** (2 / ex) * a, y = Math.sign(s) * Math.abs(s) ** (2 / ey) * b;
      const k = 1 + lump * Math.sin(t * 2 + ph) + lump * 0.6 * Math.sin(t * 3 + ph * 1.7);
      x *= k; y *= k;
      if (y < 0) { y *= 1 + tap * (x / a); x += lean * a * (-y / b) ** 1.4; } else y *= 0.9;
      x *= 1 + splay * (y / b);
      pts.push([x, y]);
    }
  }
  return flip < 0 ? pts.map(([x, y]) => [-x, y]) : pts;
}
// how wide a stone is at height y (its own coordinates): where a line of lettering has to fit
function spanAt(pts, y) {
  let lo = 1e9, hi = -1e9;
  for (let i = 0, n = pts.length; i < n; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n]; if ((y0 > y) !== (y1 > y)) { const x = x0 + (x1 - x0) * (y - y0) / (y1 - y0); lo = Math.min(lo, x); hi = Math.max(hi, x); } }
  return hi > lo ? [lo, hi] : [0, 0];
}
// where a stone's name goes and how large: cut as large as the stone allows, wherever it is widest
function fitName(ctx, st, font) {
  if (!st.fit || st.fitFont !== font) {                                        // cut as large as this stone allows, wherever it is widest; a name too long for it at a readable size is shortened (the note slip has it in full)
    const f = (s) => font.replace(/\d+px/, s + 'px'), ys = st.pts.map((p) => p[1]), tall = Math.max(...ys) - Math.min(...ys), cut = Array.from(st.name);
    const roomAt = (s) => { const [l1, r1] = spanAt(st.pts, 1 - s * 0.4), [l2, r2] = spanAt(st.pts, 1 + s * 0.34), L = Math.max(l1, l2), Rr = Math.min(r1, r2); return { x: (L + Rr) / 2, room: (Rr - L) * 0.84 }; };
    let size = Math.min(21, tall * 0.5), at = roomAt(size); ctx.font = f(size);
    while (ctx.measureText(st.name).width > at.room && size > 11) { size -= 0.5; ctx.font = f(size); at = roomAt(size); }
    if (ctx.measureText(st.name).width > at.room) { while (cut.length > 1 && ctx.measureText(cut.join('').trimEnd() + '…').width > at.room) cut.pop(); st.label = cut.join('').trimEnd() + '…'; } else st.label = st.name;
    st.fit = f(size); st.fitFont = font; st.tx = at.x; st.tw = ctx.measureText(st.label).width; st.ts = size;
  }
}
// what the river and the weather left on a stone: quartz veins, bedding, a tide line, pocks, lichen. Worked out once each.
function marksOf(st) {
  const r = rng(st.seed * 131 + 5), { w, h, kind } = st, m = { veins: [], beds: [], pocks: [], lichen: [], wet: null };
  const nv = kind.vein && r() < 0.4 ? 1 : 0;
  for (let i = 0; i < nv; i++) { const y0 = (r() - 0.5) * h * 0.6, sl = (r() - 0.5) * 0.5, wd = 1.2 + r() * 1.8; m.veins.push({ wd, al: 0.42, p: [-w, y0 - sl * w, -w * 0.3, y0 + (r() - 0.5) * 9, w * 0.3, y0 + (r() - 0.5) * 9, w, y0 + sl * w] }); }
  if (r() < 0.16) m.wet = h * (0.02 + r() * 0.16);
  if (kind.pock && r() < 0.3) for (let i = 0, n = 3 + Math.floor(r() * 5); i < n; i++) m.pocks.push([(r() - 0.5) * w * 0.8, (r() - 0.5) * h * 0.6, 0.8 + r() * 1.3]);
  if (kind.lichen && r() < 0.2) { const sx = r() < 0.5 ? -1 : 1; for (let i = 0, n = 2 + Math.floor(r() * 3); i < n; i++) m.lichen.push([sx * w * (0.2 + r() * 0.2), -h * (0.04 + r() * 0.3), 2.2 + r() * 3, r() * TAU]); }
  return m;
}

function create(o = {}) {
  const W = o.W || 1600, H = o.H || 900, GRAVEL = o.GRAVEL || 770;
  const POND = o.POND || { x0: 610, x1: 1070, cx: 840, cy: 800, rx: 263, ry: 52 };
  const islands = o.islands || [{ cx: 336, top: 734, w: 300 }, { cx: 1358, top: 736, w: 380 }];
  const archY = o.archY || ((x) => GRAVEL - 74 * Math.sin(Math.PI * (clamp(x, POND.x0, POND.x1) - POND.x0) / (POND.x1 - POND.x0)));
  // the light now: one look, or part of the way from one to the next. P is the palette that makes; K how far into the night it is
  let P = dawn, K = 0, cur = { a: 'dawn', b: 'dawn', k: 0 };
  const setLight = (a, b = a, k = 0) => { k = a === b ? 0 : clamp(k, 0, 1); cur = { a, b, k }; P = k <= 0 ? LOOKS[a] : k >= 1 ? LOOKS[b] : mixVal(LOOKS[a], LOOKS[b], k); K = P.night; };
  const setNight = (k) => setLight('dawn', 'night', k);
  const ew = (x0, x1) => (P.light[0] < 0 ? [x1, x0] : [x0, x1]);   // a left-to-right gradient runs the other way when the light comes from the west
  const lin = (ctx, x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, c]) => g.addColorStop(t, c)); return g; };
  const rad = (ctx, x, y, r0, r1, stops) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([t, c]) => g.addColorStop(t, c)); return g; };
  const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---------- textures (tiny tiles, repeated) ----------
  function tile(size, fn) { const c = mkCanvas(size, size), g = c.getContext('2d'), d = g.createImageData(size, size); fn(d.data, size); g.putImageData(d, 0, 0); return c; }
  const wrapNoise = (x, y, n, sc, s) => { // tileable value noise
    const fx = x / sc, fy = y / sc, per = n / sc, xi = Math.floor(fx), yi = Math.floor(fy), xf = fx - xi, yf = fy - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), H2 = (a, b) => hash2(((a % per) + per) % per, ((b % per) + per) % per, s);
    const a = H2(xi, yi), b = H2(xi + 1, yi), c = H2(xi, yi + 1), d = H2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const texGrain = tile(256, (px, n) => { // paper: fine grain and soft mottling
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4, g = hash2(x, y, 3), f = wrapNoise(x, y, n, 16, 5), f2 = wrapNoise(x, y, n, 64, 6);
      const v = 128 + (g - 0.5) * 58 + (f - 0.5) * 22 + (f2 - 0.5) * 18;
      px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255;
    }
  });
  const texSpeck = tile(256, (px, n) => { // stone: mottling plus sparse dark and light flecks
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4, m = wrapNoise(x, y, n, 32, 21) * 0.55 + wrapNoise(x, y, n, 8, 22) * 0.45, sp = hash2(x, y, 9);
      let v = 128 + (m - 0.5) * 80, a = 120;
      if (sp > 0.975) { v = 232; a = 190; } else if (sp < 0.03) { v = 34; a = 190; }
      px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = a;
    }
  });
  const patterns = new WeakMap();
  const pattern = (ctx, tex) => { let m = patterns.get(ctx); if (!m) patterns.set(ctx, (m = new Map())); if (!m.has(tex)) m.set(tex, ctx.createPattern(tex, 'repeat')); return m.get(tex); };

  // ---------- sky ----------
  const R0 = rng(11);
  const stars = Array.from({ length: 70 }, () => ({ x: -200 + R0() * (W + 400), y: -300 + R0() * 640, r: 0.45 + R0() * 0.95, a: 0.25 + R0() * 0.65 }));
  function lens(cx, cy, len, thick, r, belly = 0.45) {
    const pts = [], n = 10;
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push([cx - len / 2 + len * u, cy - thick * Math.sin(Math.PI * u) ** 0.7 * (0.6 + 0.5 * r())]); }
    for (let i = n; i >= 0; i--) { const u = i / n; pts.push([cx - len / 2 + len * u, cy + thick * belly * Math.sin(Math.PI * u) ** 0.9 * (0.5 + 0.6 * r())]); }
    const p = new Path2D(); spline(p, pts, true); return p;
  }
  // cloud bars, [x, y, length, thickness, strength]: flat and crisp, thinning away at both ends
  const clouds = [[1310, 316, 640, 13, 1], [1110, 350, 400, 8, 0.75], [262, 332, 540, 11, 0.9], [880, 108, 540, 7, 0.42], [1460, 194, 370, 6, 0.4]]
    .map(([x, y, l, t, a]) => ({ x, y, l, t, a, p: lens(x, y, l, t, R0, 0.7) }));

  // ---------- Mount Rainier from the south: Point Success, Columbia Crest, Gibraltar Rock, Little Tahoma ----------
  const M = { x0: -110, w: 1500, base: 606, h: 404 };
  const mX = (u) => M.x0 + u * M.w, mY = (v) => M.base - v * M.h;
  const mount = (() => {
    const prof = [[0, 0], [0.04, 0.03], [0.09, 0.07], [0.15, 0.12], [0.21, 0.2], [0.27, 0.3], [0.31, 0.4], [0.345, 0.5], [0.375, 0.6], [0.4, 0.7], [0.42, 0.79], [0.44, 0.87], [0.458, 0.925], [0.474, 0.955],
      [0.49, 0.948], [0.506, 0.962], [0.523, 0.99], [0.538, 1], [0.553, 0.992], [0.57, 0.965], [0.588, 0.93], [0.605, 0.895], [0.622, 0.865], [0.64, 0.815], [0.66, 0.74], [0.685, 0.65], [0.715, 0.56],
      [0.75, 0.48], [0.785, 0.42], [0.815, 0.38], [0.836, 0.355], [0.848, 0.372], [0.858, 0.412], [0.869, 0.365], [0.885, 0.3], [0.915, 0.21], [0.95, 0.12], [0.98, 0.05], [1, 0]];
    const sky = [], g2 = (k) => prof[clamp(k, 0, prof.length - 1)], W2 = (p) => [mX(p[0]), mY(p[1])];
    for (let i = 0; i < prof.length - 1; i++) {
      const p1 = g2(i), p2 = g2(i + 1), k = Math.max(2, Math.round(Math.hypot(mX(p2[0]) - mX(p1[0]), mY(p2[1]) - mY(p1[1])) / 5));
      for (let s = 0; s < k; s++) {
        const t = s / k, [x, y] = cr(W2(g2(i - 1)), W2(p1), W2(p2), W2(g2(i + 2)), t), v = lerp(p1[1], p2[1], t), rough = lerp(6, 0.8, smooth(0.3, 0.9, v));
        sky.push([x, y + (fbm(x / 30, 3.3, 11, 3) - 0.5) * rough * 2.2 + (vnoise(x / 6, 9.1, 12) - 0.5) * rough * 0.5]);
      }
    }
    sky.push([mX(1), mY(0)]);
    const outline = new Path2D(); outline.moveTo(sky[0][0], M.base + 70); sky.forEach((p) => outline.lineTo(p[0], p[1])); outline.lineTo(mX(1), M.base + 70); outline.closePath();
    const skyline = new Path2D(); poly(skyline, sky, false);
    // the great rock ribs; [points, how strongly the rib stands out]
    const cleavers = [
      [[[0.474, 0.95], [0.448, 0.82], [0.418, 0.66], [0.384, 0.5], [0.345, 0.35], [0.305, 0.22]], 1],          // Success Cleaver
      [[[0.498, 0.945], [0.486, 0.8], [0.472, 0.65], [0.457, 0.5], [0.442, 0.36], [0.43, 0.24]], 0.6],         // Wapowety Cleaver
      [[[0.532, 0.975], [0.529, 0.85], [0.524, 0.7], [0.518, 0.55], [0.512, 0.4], [0.507, 0.27]], 0.8],        // Nisqually Cleaver
      [[[0.6, 0.89], [0.613, 0.8], [0.63, 0.68], [0.652, 0.55], [0.676, 0.42], [0.7, 0.31], [0.72, 0.22]], 1], // Gibraltar to Cowlitz Cleaver
      [[[0.665, 0.72], [0.695, 0.61], [0.73, 0.51], [0.765, 0.44], [0.8, 0.385], [0.832, 0.345]], 0.5],
      [[[0.44, 0.84], [0.408, 0.7], [0.37, 0.56], [0.33, 0.42], [0.295, 0.3]], 0.5],
    ].map(([c, wgt], ci) => ({ wgt, pts: resample(c.map(([u, v]) => [mX(u), mY(v)]), 8).map(([x, y], i) => [x + (vnoise(i * 0.4, ci * 7.7, 31) - 0.5) * 12, y]) }));
    const gib = [[0.6, 0.862], [0.616, 0.848], [0.634, 0.822], [0.647, 0.79], [0.65, 0.768], [0.64, 0.758], [0.624, 0.772], [0.61, 0.798], [0.6, 0.83]].map(([u, v]) => [mX(u), mY(v)]);
    const tahoma = [[0.829, 0.335], [0.839, 0.35], [0.849, 0.372], [0.858, 0.412], [0.869, 0.365], [0.877, 0.325], [0.871, 0.29], [0.851, 0.285], [0.835, 0.3]].map(([u, v]) => [mX(u), mY(v)]);

    // crevasse fields (fine strokes over the baked mountain)
    const crev = new Path2D(), r = rng(41);
    [[0.548, 0.8, 0.552, 0.52, 12, 22], [0.487, 0.7, 0.48, 0.5, 6, 14]].forEach(([u0, v0, u1, v1, k, sp]) => {
      for (let i = 0; i < k; i++) {
        const t = (i + r() * 0.7) / k, x = lerp(mX(u0), mX(u1), t) + (r() - 0.5) * sp, y = lerp(mY(v0), mY(v1), t), l = 3 + r() * 7 + t * 4;
        crev.moveTo(x - l, y + (r() - 0.5) * 2); crev.quadraticCurveTo(x, y + 2 + r() * 2, x + l, y + (r() - 0.5) * 2);
      }
    });

    // Light and shade come from a small relief: ridges are painted into a height map, which is then lit from the
    // east and cut into flat tones, the way a printer would cut one block per colour.
    const pad = 16, bx = M.x0 - pad, by = mY(1) - pad, lw = Math.ceil(M.w + pad * 2), lh = Math.ceil(M.h + pad + 60);
    function fields() {
      const field = () => { const c = mkCanvas(lw, lh), g = c.getContext('2d', { willReadFrequently: true }); g.translate(-bx, -by); g.fillStyle = '#000'; g.fillRect(bx, by, lw, lh); return g; };
      const read = (g) => { const d = g.getImageData(0, 0, lw, lh).data, f = new Float32Array(lw * lh); for (let i = 0; i < f.length; i++) f[i] = d[i * 4] / 255; return f; };
      const blur = (f, k) => { const t = new Float32Array(f.length), n = k * 2 + 1; for (let pass = 0; pass < 2; pass++) { for (let y = 0; y < lh; y++) { let acc = 0; const o = y * lw; for (let x = -k; x <= k; x++) acc += f[o + clamp(x, 0, lw - 1)]; for (let x = 0; x < lw; x++) { t[o + x] = acc / n; acc += f[o + Math.min(x + k + 1, lw - 1)] - f[o + Math.max(x - k, 0)]; } } for (let x = 0; x < lw; x++) { let acc = 0; for (let y = -k; y <= k; y++) acc += t[clamp(y, 0, lh - 1) * lw + x]; for (let y = 0; y < lh; y++) { f[y * lw + x] = acc / n; acc += t[Math.min(y + k + 1, lh - 1) * lw + x] - t[Math.max(y - k, 0) * lw + x]; } } } return f; };
      const rr = rng(97), g = field();
      g.save(); g.translate(mX(0.538), mY(0.06)); g.scale(1, 0.74);
      const dg = g.createRadialGradient(0, 0, 0, 0, 0, M.w * 0.5); dg.addColorStop(0, 'rgb(150,150,150)'); dg.addColorStop(0.5, 'rgb(104,104,104)'); dg.addColorStop(1, 'rgb(0,0,0)');
      g.fillStyle = dg; g.fillRect(-M.w, -M.h * 3, M.w * 2, M.h * 6); g.restore();
      const fillRibbon = (pts, w0, w1, a, dark) => { const p = new Path2D(); poly(p, ribbonPts(pts, w0, w1, 0.5, pts.length)); g.fillStyle = dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.globalCompositeOperation = dark ? 'source-over' : 'lighter'; g.fill(p); };
      cleavers.forEach(({ pts, wgt }) => { fillRibbon(pts, 14, 110, 0.085 * wgt); fillRibbon(pts, 8, 58, 0.115 * wgt); fillRibbon(pts, 3, 22, 0.15 * wgt); });
      const apex = [mX(0.538), mY(0.99)];
      for (let k = 0; k < 7; k++) { // a few lesser ribs and gullies following the fall line
        const ang = lerp(0.3, Math.PI - 0.3, (k + rr()) / 7), d0 = 70 + rr() * 150, len = 120 + rr() * 200, wob = (rr() - 0.5) * 0.3, ph = rr() * TAU, pts = [];
        for (let i = 0; i <= 12; i++) { const t = i / 12, d = d0 + len * t, a = ang + wob * t + Math.sin(t * 4 + ph) * 0.04; pts.push([apex[0] + Math.cos(a) * d * 1.25, apex[1] + Math.sin(a) * d * 0.86]); }
        const w = 16 + rr() * 22; fillRibbon(pts, w * 0.4, w * 1.7, 0.045 + rr() * 0.04, k % 3 === 0);
      }
      const Hf = blur(read(g), 7);
      // rock: broken outcrops high on each rib, gathering into a wedge that widens toward its foot
      const q = field(); q.fillStyle = '#fff';
      cleavers.forEach(({ pts: c, wgt }, ci) => {
        const n = c.length, from = Math.round(n * 0.34), rib = c.slice(from);
        const p = new Path2D(); poly(p, ribbonPts(rib, 1, 16 + 26 * wgt, 0.9, ci + 3, 1.4)); q.fill(p);
        for (let i = Math.round(n * 0.1); i < from; i++) { if (rr() > 0.5 * wgt) continue; const [x, y] = c[i], [px2, py2] = c[i - 1], ang = Math.atan2(y - py2, x - px2), len = (5 + rr() * 9) * (0.6 + wgt * 0.6); q.save(); q.translate(x, y); q.rotate(ang); q.beginPath(); q.ellipse(0, 0, len, len * (0.22 + rr() * 0.12), 0, 0, TAU); q.fill(); q.restore(); }
        if (wgt > 0.7) { const [sx, sy] = rib[Math.round(rib.length * 0.45)], dir = ci % 2 ? 1 : -1, spur = []; for (let j = 0; j <= 8; j++) spur.push([sx + dir * j * 5.5 + (vnoise(j * 0.7, ci, 3) - 0.5) * 5, sy + j * 10]); const p2 = new Path2D(); poly(p2, ribbonPts(spur, 2, 16, 0.8, ci + 9, 1.3)); q.fill(p2); }
      });
      { const p = new Path2D(); poly(p, gib); q.fill(p); const p2 = new Path2D(); poly(p2, tahoma); q.fill(p2); }
      const edgeRock = (u0, u1, lw2, dy) => { let on = false; q.strokeStyle = '#fff'; q.lineWidth = lw2; q.beginPath(); sky.forEach(([x, y]) => { const u = (x - M.x0) / M.w; if (u > u0 && u < u1) { if (on) q.lineTo(x, y + dy); else { q.moveTo(x, y + dy); on = true; } } }); q.stroke(); };
      edgeRock(0.67, 0.832, 5, 4); edgeRock(0.2, 0.4, 4, 3);
      const Rf = blur(read(q), 3);
      // two small noise tiles keep the tone edges from looking machine-cut
      const nt = (sc, sd) => { const f = new Float32Array(65536); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) f[y * 256 + x] = wrapNoise(x, y, 256, sc, sd) - 0.5; return f; };
      return { Hf, Rf, n1: nt(64, 71), n2: nt(16, 72) };
    }
    let F = null;
    const shades = {};
    function shade([Lx, Ly, Lz]) {                               // the relief lit from one direction; kept, as two looks may share it
      const id = `${Lx},${Ly},${Lz}`; if (shades[id]) return shades[id];
      const { Hf } = F, Z = 58, sh = new Float32Array(lw * lh);
      for (let y = 0; y < lh; y++) { const ya = Math.max(y - 1, 0) * lw, yb = Math.min(y + 1, lh - 1) * lw, o = y * lw; for (let x = 0; x < lw; x++) { const gx = (Hf[o + Math.min(x + 1, lw - 1)] - Hf[o + Math.max(x - 1, 0)]) * Z * 0.5, gy = (Hf[yb + x] - Hf[ya + x]) * Z * 0.5; sh[o + x] = (-gx * Lx - gy * Ly + Lz) / Math.sqrt(gx * gx + gy * gy + 1); } }
      return (shades[id] = sh);
    }
    function colour(L) {
      F = F || fields();
      const sh = shade(L.relief), { Rf, n1: N1, n2: N2 } = F, S = 2, cw = lw * S, ch = lh * S, out = mkCanvas(cw, ch), og = out.getContext('2d'), img = og.createImageData(cw, ch), px = img.data;
      const C = (h2) => hex(h2), sA = L.snow.map(C), sB = L.snowTop.map(C), rock = C(L.rock), rockLit = C(L.rockLit), fTop = C(L.flankTop), fBot = C(L.flankBot);
      const th = [0.28, 0.44, 0.56, 0.79], e = 0.012;
      const st = (a, b2, x) => { const t = (x - a) / (b2 - a); return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); };
      for (let y = 0; y < ch; y++) {
        const fy = y / S, y0 = Math.min(fy | 0, lh - 2), ty = fy - y0, v = (M.base - (by + fy)) / M.h, glow = st(0.34, 0.96, v), ny = (y & 255) << 8, ny3 = ((y * 3) & 255) << 8;
        const low = st(0.5, 0.16, v), haze = st(0.24, 0.02, v);                // rock cools into forest, forest into haze
        for (let x = 0; x < cw; x++) {
          const fx = x / S, x0 = Math.min(fx | 0, lw - 2), tx = fx - x0, i0 = y0 * lw + x0, i1 = i0 + lw;
          const n1 = N1[ny + (x & 255)], n2 = N2[ny + (x & 255)];
          const a = sh[i0], b2 = sh[i0 + 1], c = sh[i1], d = sh[i1 + 1], s = a + (b2 - a) * tx + (c - a) * ty + (a - b2 - c + d) * tx * ty + n1 * 0.04 + n2 * 0.014;
          let r0 = lerp(sA[0][0], sB[0][0], glow), g0 = lerp(sA[0][1], sB[0][1], glow), b0 = lerp(sA[0][2], sB[0][2], glow);
          for (let j = 1; j < 5; j++) { const k = st(th[j - 1] - e, th[j - 1] + e, s); if (k > 0) { r0 += (lerp(sA[j][0], sB[j][0], glow) - r0) * k; g0 += (lerp(sA[j][1], sB[j][1], glow) - g0) * k; b0 += (lerp(sA[j][2], sB[j][2], glow) - b0) * k; } }
          const ra = Rf[i0], rb = Rf[i0 + 1], rc = Rf[i1], rd = Rf[i1 + 1];
          const rk = st(0.4, 0.5, ra + (rb - ra) * tx + (rc - ra) * ty + (ra - rb - rc + rd) * tx * ty + n1 * 0.5 + n2 * 0.34);
          if (rk > 0) {
            const lit = s > th[2] ? 0.7 : s > th[1] ? 0.3 : 0, dot = N2[ny3 + ((x * 3) & 255)] > 0.16 ? 1.14 : 1;
            let cr2 = rock[0] + (rockLit[0] - rock[0]) * lit, cg = rock[1] + (rockLit[1] - rock[1]) * lit, cb = rock[2] + (rockLit[2] - rock[2]) * lit;
            cr2 += (fTop[0] * dot - cr2) * low; cg += (fTop[1] * dot - cg) * low; cb += (fTop[2] * dot - cb) * low;
            cr2 += (fBot[0] - cr2) * haze; cg += (fBot[1] - cg) * haze; cb += (fBot[2] - cb) * haze;
            r0 += (cr2 - r0) * rk; g0 += (cg - g0) * rk; b0 += (cb - b0) * rk;
          }
          const o2 = (y * cw + x) * 4; px[o2] = r0; px[o2 + 1] = g0; px[o2 + 2] = b0; px[o2 + 3] = 255;
        }
      }
      og.putImageData(img, 0, 0);
      og.setTransform(S, 0, 0, S, -bx * S, -by * S); og.globalCompositeOperation = 'destination-in'; og.fill(outline);
      return out;
    }
    return { outline, skyline, crev, colour, x: bx, y: by, w: lw, h: lh };
  })();
  const mountImg = {};
  const prepare = (name) => { if (!mountImg[name]) mountImg[name] = mount.colour(LOOKS[name]); };

  // ---------- foothills and the tree line beyond the wall ----------
  function ridgePath(y0, amp, scale, seed, tooth, dip, peaks = 0) {
    const p = new Path2D(); p.moveTo(-800, 1100);
    for (let x = -800; x <= W + 800; x += 4) {
      const n = fbm(x / scale, seed * 1.3, seed, 4), rd = 1 - Math.abs(2 * vnoise(x / (scale * 0.55), seed * 2.1, seed + 3) - 1);
      const env = 1 - dip * Math.exp(-(((x - 760) / 420) ** 2));
      let y = y0 - amp * env * (0.62 * n + 0.38 * rd) - peaks * env * rd ** 3 * amp * 0.5;
      if (tooth) y -= hash2(Math.floor(x / 4), 1, seed) ** 1.6 * tooth;
      p.lineTo(x, y);
    }
    p.lineTo(W + 800, 1100); p.closePath(); return p;
  }
  const hills = [ridgePath(528, 78, 300, 3, 0, 0.55, 0.5), ridgePath(560, 76, 190, 8, 3, 0.55), ridgePath(594, 70, 130, 14, 6, 0.45)];
  // subalpine fir: a narrow spire of drooping tiers
  function firPath(p, x, base, h, w, r) {
    const tiers = Math.max(6, Math.round(h / 10)), L = [], Rt = [];
    for (let i = 1; i <= tiers; i++) {
      const t = i / tiers, y = base - h + h * t, hl = w * 0.5 * t ** 0.8 * (0.7 + 0.55 * r()), hr = w * 0.5 * t ** 0.8 * (0.7 + 0.55 * r());
      L.push([x - hl, y + 3], [x - hl * 0.38, y - 0.5]); Rt.push([x + hr, y + 3], [x + hr * 0.38, y - 0.5]);
    }
    p.moveTo(x, base - h - 3); L.forEach((q) => p.lineTo(q[0], q[1])); p.lineTo(x - 1.5, base + 4); p.lineTo(x + 1.5, base + 4); Rt.reverse().forEach((q) => p.lineTo(q[0], q[1])); p.closePath();
  }
  const trees = (() => {
    const far = new Path2D(), near = new Path2D(), r = rng(77);
    const row = (path, base, hMin, hMax, gap, dip) => { for (let x = -520; x < W + 520; x += gap * (0.5 + r() * 1)) { const env = 1 - dip * Math.exp(-(((x - 780) / 330) ** 2)); const h = lerp(hMin, hMax, r() ** 1.5) * env; firPath(path, x, base + r() * 6, h, h * (0.2 + r() * 0.07), r); } };
    row(far, 606, 70, 170, 13, 0.5); row(near, 616, 60, 215, 19, 0.66);
    return { far, near };
  })();

  // ---------- five-storey pagoda among the trees ----------
  const pagoda = (() => {
    const x = 432, base = 608, body = new Path2D(), roof = new Path2D(), litP = new Path2D(), rail = new Path2D(), dark = new Path2D(), under = new Path2D();
    let y = base; const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const w = 176 - i * 23, bw = w * 0.42, bh = 43 - i * 3.4, ry = y - bh, tip = 15, rise = 19;
      body.rect(x - bw / 2, ry, bw, bh);
      dark.rect(x - bw / 2, ry, bw, 10);                                                         // shade under each roof
      for (let k = -1; k <= 1; k++) dark.rect(x + k * bw * 0.3 - 2.4, ry + 16, 4.8, bh - 26);     // windows
      rail.moveTo(x - bw / 2 - 8, y - 7); rail.lineTo(x + bw / 2 + 8, y - 7); rail.moveTo(x - bw / 2 - 8, y - 2.5); rail.lineTo(x + bw / 2 + 8, y - 2.5);
      // roof: a long sweeping eave that lifts at the tips
      roof.moveTo(x - w / 2 - tip, ry - 11); roof.bezierCurveTo(x - w / 2, ry + 3, x - w * 0.3, ry + 6, x - bw / 2, ry + 6); roof.lineTo(x + bw / 2, ry + 6); roof.bezierCurveTo(x + w * 0.3, ry + 6, x + w / 2, ry + 3, x + w / 2 + tip, ry - 11);
      roof.bezierCurveTo(x + w / 2 - 6, ry - 6, x + w * 0.3, ry - 8, x + bw / 2 + 5, ry - rise); roof.lineTo(x - bw / 2 - 5, ry - rise); roof.bezierCurveTo(x - w * 0.3, ry - 8, x - w / 2 + 6, ry - 6, x - w / 2 - tip, ry - 11); roof.closePath();
      under.moveTo(x - w / 2 - tip + 5, ry - 7); under.bezierCurveTo(x - w / 2, ry + 2.5, x - w * 0.3, ry + 5.5, x - bw / 2, ry + 5.5); under.lineTo(x + bw / 2, ry + 5.5); under.bezierCurveTo(x + w * 0.3, ry + 5.5, x + w / 2, ry + 2.5, x + w / 2 + tip - 5, ry - 7);
      litP.moveTo(x + w / 2 + tip, ry - 11); litP.bezierCurveTo(x + w / 2 - 6, ry - 6, x + w * 0.3, ry - 8, x + bw / 2 + 5, ry - rise);
      litP.moveTo(x + bw / 2 - 0.8, ry + 10); litP.lineTo(x + bw / 2 - 0.8, y - 9);
      y = ry - rise;
    }
    const spire = new Path2D(); spire.moveTo(x - 2.2, y); spire.lineTo(x - 0.7, y - 84); spire.lineTo(x + 0.7, y - 84); spire.lineTo(x + 2.2, y); spire.closePath();
    for (let k = 0; k < 8; k++) spire.rect(x - 7.5 + k * 0.6, y - 14 - k * 6.6, 15 - k * 1.2, 2.8);
    spire.rect(x - 10, y - 6, 20, 6); spire.moveTo(x + 4, y - 70); spire.arc(x, y - 70, 4, 0, TAU);
    return { body, roof, litP, rail, spire, dark, under };
  })();

  // ---------- garden wall ----------
  const WALL = { top: 606, bot: 670 };
  const wall = (() => {
    const stains = new Path2D(), ribs = new Path2D(), ends = new Path2D(), stonesP = new Path2D(), bands = new Path2D(), r = rng(5);
    for (let i = 0; i < 190; i++) { const x = -500 + r() * (W + 1000), l = 8 + r() * 44, w = 0.8 + r() * 2.8; stains.rect(x, WALL.top + 3, w, l); }
    for (let k = 1; k < 4; k++) { const y = lerp(WALL.top + 8, WALL.bot - 8, k / 4); bands.moveTo(-600, y); for (let x = -600; x <= W + 600; x += 40) bands.lineTo(x, y + (vnoise(x / 90, k, 8) - 0.5) * 2); }
    for (let x = -500; x < W + 500; x += 8) { ribs.moveTo(x + 1.5, WALL.top - 21); ribs.lineTo(x, WALL.top - 4); ends.moveTo(x + 2.9, WALL.top - 2.2); ends.arc(x, WALL.top - 2.2, 2.9, 0, TAU); }
    for (let x = -500; x < W + 500;) { const w = 24 + r() * 32; stonesP.roundRect(x, WALL.bot - 8, w - 2, 13, 3.5); x += w; }
    return { stains, ribs, ends, stonesP, bands };
  })();

  // ---------- raked gravel ----------
  const GY = 664; // far edge of the garden floor
  const ringZones = islands.map((z) => ({ cx: z.cx, cy: GRAVEL + 4, rx: z.w / 2 + 58, ry: 33, n: 4 }));
  const rake = (() => {
    const light = new Path2D(), dark = new Path2D(), ringL = new Path2D(), ringD = new Path2D();
    const inZone = (x, y) => ringZones.some((q) => ((x - q.cx) / q.rx) ** 2 + ((y - q.cy) / q.ry) ** 2 < 1) || ((x - POND.cx) / (POND.rx + 12)) ** 2 + ((y - POND.cy) / (POND.ry + 9)) ** 2 < 1;
    const rows = 34;
    for (let i = 0; i < rows; i++) {
      const y0 = GY + 8 + (H + 34 - GY) * (i / rows) ** 1.4, off = 1.5 + i * 0.05;
      let pen = false;
      for (let x = -520; x <= W + 520; x += 10) {
        const y = y0 + (fbm(x / 170, i * 3.1, 61, 2) - 0.5) * (2 + i * 0.1);
        if (inZone(x, y)) { pen = false; continue; }
        if (!pen) { light.moveTo(x, y); dark.moveTo(x, y + off); pen = true; } else { light.lineTo(x, y); dark.lineTo(x, y + off); }
      }
    }
    ringZones.forEach((q) => { for (let k = 0; k < q.n; k++) { const f = 1 - k * 0.19; ringL.moveTo(q.cx + q.rx * f, q.cy); ringL.ellipse(q.cx, q.cy, q.rx * f, q.ry * f, 0, 0, TAU); ringD.moveTo(q.cx + q.rx * f, q.cy + 1.8); ringD.ellipse(q.cx, q.cy + 1.8, q.rx * f, q.ry * f, 0, 0, TAU); } });
    return { light, dark, ringL, ringD };
  })();

  // ---------- pond ----------
  const pond = (() => {
    const r = rng(23), pts = [], N = 44;
    const shape = (a) => 1 + 0.06 * Math.sin(2 * a + 1.3) + 0.045 * Math.sin(3 * a + 0.4) + 0.03 * Math.sin(5 * a + 2);
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU, k = shape(a); pts.push([POND.cx + Math.cos(a) * POND.rx * k, POND.cy + Math.sin(a) * POND.ry * k]); }
    const water = new Path2D(); spline(water, pts, true);
    // rim rocks in loose groups, sorted far to near
    const rocks = [];
    for (let i = 0; i < 46; i++) {
      const a = ((i + r() * 0.6) / 46) * TAU, grp = vnoise(i * 0.55, 3, 77), back = Math.sin(a) < -0.1;
      if (grp < 0.3 && r() < 0.75) continue;                                         // gaps where moss and gravel reach the water
      const k = shape(a) + 0.03 + r() * 0.05, rx = ((back ? 8 : 12) + r() * (back ? 11 : 17)) * (0.7 + grp * 0.9), ry = rx * (0.52 + r() * 0.26);
      rocks.push({ x: POND.cx + Math.cos(a) * POND.rx * k, y: POND.cy + Math.sin(a) * POND.ry * k + (back ? -2 : 3), rx, ry, s: Math.floor(r() * 1e5), moss: r() < 0.28 });
    }
    rocks.sort((a, b) => a.y - b.y);
    rocks.forEach((k) => { const rr = rng(k.s); k.p = new Path2D(); spline(k.p, blobPts(k.x, k.y, k.rx, k.ry, 9, 0.36, rr, 0.5), true); k.top = new Path2D(); spline(k.top, blobPts(k.x + k.rx * 0.14, k.y - k.ry * 0.4, k.rx * 0.66, k.ry * 0.4, 8, 0.3, rr), true); });
    const rip = new Path2D();
    for (let i = 0; i < 80; i++) { const t = r() ** 1.5, y = POND.cy - POND.ry * 0.78 + t * POND.ry * 1.6, x = POND.cx + (r() - 0.5) * POND.rx * 1.8, l = 5 + r() * 24 * (0.4 + t); rip.moveTo(x - l, y); rip.lineTo(x + l, y); }
    const pads = []; for (let i = 0; i < 7; i++) pads.push({ x: POND.cx + 128 + (r() - 0.5) * 140, y: POND.cy + 18 + (r() - 0.5) * 28, r: 7 + r() * 7, a: r() * TAU });
    // reeds at the near corners of the pond
    const stems = [];                                            // drawn afresh every frame, so the breeze can move them
    [[POND.cx - POND.rx * 0.86, POND.cy + POND.ry * 0.62, 13, 46], [POND.cx + POND.rx * 0.9, POND.cy + POND.ry * 0.5, 10, 38], [POND.cx - POND.rx * 0.2, POND.cy + POND.ry * 1.06, 7, 26]].forEach(([x, y, n, hgt]) => {
      for (let i = 0; i < n; i++) { const bx = x + (r() - 0.5) * 30, l = hgt * (0.55 + r() * 0.6), lean = (r() - 0.5) * 26, by = y + r() * 4; stems.push({ bx, by, y, l, lean, tip: r() < 0.4 }); }
    });
    return { water, rocks, rip, pads, pts, stems };
  })();

  // ---------- moss islands ----------
  // one profile for the look and for the physics, so stones rest exactly on the moss
  const islandVerts = (z) => { const hw = z.w / 2, d = GRAVEL - z.top + 6; return [[-hw, d], [-hw + 34, d * 0.42], [-hw + 76, 0], [hw - 76, 0], [hw - 34, d * 0.42], [hw, d]]; };
  islands.forEach((z, zi) => {
    const hw = z.w / 2, r = rng(100 + zi), b = GRAVEL + 6, d = b - z.top;
    const pts = [[z.cx - hw - 14, b + 1], [z.cx - hw + 8, b - d * 0.3], [z.cx - hw + 36, z.top + d * 0.36], [z.cx - hw + 74, z.top + 0.8]];
    for (let x = z.cx - hw + 104; x < z.cx + hw - 96; x += 30) pts.push([x, z.top + r() * 0.7]);
    pts.push([z.cx + hw - 74, z.top + 0.8], [z.cx + hw - 36, z.top + d * 0.36], [z.cx + hw - 8, b - d * 0.3], [z.cx + hw + 14, b + 1]);
    z.shape = new Path2D(); spline(z.shape, pts, false); z.shape.quadraticCurveTo(z.cx, b + 13, z.cx - hw - 14, b + 1); z.shape.closePath();
    z.dots = [new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < 1500; i++) { // moss: fine stipple, lighter toward the top where the sky reaches it
      const x = z.cx + (r() - 0.5) * z.w * 1.06, y = z.top + r() ** 0.8 * (d + 8), t = (y - z.top) / d, rr = 0.55 + r() * 1.1;
      const tone = r() < 0.46 - t * 0.4 ? 2 : r() < 0.5 ? 1 : 0;
      z.dots[tone].moveTo(x + rr, y); z.dots[tone].ellipse(x, y, rr * 1.3, rr * 0.75, 0, 0, TAU);
    }
    z.crest = new Path2D(); spline(z.crest, pts.slice(2, -2), false);
    z.fringe = new Path2D();
    for (let x = z.cx - hw + 40; x < z.cx + hw - 40; x += 2 + r() * 2.4) { const e = Math.min(1, Math.min(x - (z.cx - hw + 40), z.cx + hw - 40 - x) / 34), yy = z.top + (1 - e) * d * 0.3 + 0.8; z.fringe.moveTo(x, yy + 1.5); z.fringe.lineTo(x + (r() - 0.5) * 2, yy - 0.8 - r() * 2); }
    z.tufts = new Path2D();
    [[-hw - 6, 0.9], [-hw + 20, 0.6], [hw - 14, 0.75], [hw + 8, 1]].forEach(([dx, k]) => { for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 1.5, l = (8 + r() * 14) * k, bx = z.cx + dx + (r() - 0.5) * 8; z.tufts.moveTo(bx, b + 1); z.tufts.quadraticCurveTo(bx + Math.cos(a) * l * 0.5, b - l * 0.7, bx + Math.cos(a) * l * 1.2, b - l * Math.abs(Math.sin(a)) * 0.9); } });
    z.rock = new Path2D(); const sx = zi ? z.cx - hw + 30 : z.cx + hw - 34; spline(z.rock, blobPts(sx, b - 5, 20, 12, 9, 0.3, r, 0.5), true);
    z.rockTop = new Path2D(); spline(z.rockTop, blobPts(sx + 3, b - 10, 13, 5, 8, 0.3, r), true);
  });

  // ---------- bridge ----------
  const BX0 = POND.x0 - 10, BX1 = POND.x1 + 10;
  const bridge = (() => {
    const deck = []; for (let x = BX0; x <= BX1 + 0.01; x += 4) deck.push([x, archY(x)]);
    const band = (dy0, dy1) => { const p = new Path2D(); deck.forEach(([x, y], i) => (i ? p.lineTo(x, y + dy0) : p.moveTo(x, y + dy0))); for (let i = deck.length - 1; i >= 0; i--) p.lineTo(deck[i][0], deck[i][1] + dy1); p.closePath(); return p; };
    const line = (dy) => { const p = new Path2D(); deck.forEach(([x, y], i) => (i ? p.lineTo(x, y + dy) : p.moveTo(x, y + dy))); return p; };
    const posts = new Path2D(), postLit = new Path2D(), caps = new Path2D(), straps = new Path2D(), newel = new Path2D(), newelLit = new Path2D(), giboshi = new Path2D(), beams = new Path2D();
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const x = lerp(BX0 + 6, BX1 - 6, i / n), y = archY(x), end = i === 0 || i === n;
      if (end) { newel.rect(x - 5, y - 46, 10, 48); newelLit.rect(x + 2, y - 46, 3, 48); giboshi.moveTo(x - 6, y - 46); giboshi.bezierCurveTo(x - 9, y - 55, x - 3, y - 58, x, y - 65); giboshi.bezierCurveTo(x + 3, y - 58, x + 9, y - 55, x + 6, y - 46); giboshi.closePath(); giboshi.rect(x - 7, y - 48.5, 14, 3.2); }
      else { posts.rect(x - 3, y - 35, 6, 37); postLit.rect(x + 1.2, y - 35, 1.8, 37); caps.rect(x - 4.4, y - 38.4, 8.8, 3.6); straps.rect(x - 3.8, y + 1, 7.6, 13); beams.moveTo(x + 3.4, y + 17.5); beams.arc(x, y + 17.5, 3.4, 0, TAU); }
    }
    const abut = new Path2D(), r = rng(9);
    [[BX0 - 18, 34], [BX1 - 16, 34]].forEach(([x, w]) => { for (let row = 0; row < 2; row++) { let cx = x - row * 3; while (cx < x + w) { const bw = 12 + r() * 10; abut.roundRect(cx, GRAVEL + 1 + row * 11, bw - 1.5, 10, 2.5); cx += bw; } } });
    return { deck, fascia: band(0, 14), fasciaTop: band(0, 3.2), fasciaLow: band(10.5, 14), soffit: band(14, 21), railTop: line(-34), railMid: line(-18), posts, postLit, caps, straps, newel, newelLit, giboshi, abut, beams };
  })();

  // ---------- stone lantern (kasuga style) ----------
  const LAN = { x: 214, base: 702 };
  const lantern = (() => {
    const { x, base: b } = LAN, p = new Path2D(), sh = new Path2D(), hi = new Path2D(), win = new Path2D(), moss = new Path2D();
    p.roundRect(x - 30, b - 11, 60, 12, 3); p.roundRect(x - 22, b - 21, 44, 11, 3.5);                                  // base
    p.moveTo(x - 9.5, b - 20); p.lineTo(x - 7.5, b - 104); p.lineTo(x + 7.5, b - 104); p.lineTo(x + 9.5, b - 20); p.closePath(); // shaft
    p.roundRect(x - 11.5, b - 66, 23, 6.5, 2.4);
    p.moveTo(x - 9, b - 103); p.bezierCurveTo(x - 20, b - 106, x - 30, b - 110, x - 31, b - 118); p.lineTo(x + 31, b - 118); p.bezierCurveTo(x + 30, b - 110, x + 20, b - 106, x + 9, b - 103); p.closePath(); // platform
    p.roundRect(x - 20, b - 154, 40, 37, 2);                                                                             // fire box
    p.moveTo(x - 50, b - 150); p.bezierCurveTo(x - 46, b - 158, x - 22, b - 160, x - 12, b - 186); p.lineTo(x + 12, b - 186); p.bezierCurveTo(x + 22, b - 160, x + 46, b - 158, x + 50, b - 150); p.bezierCurveTo(x + 44, b - 150, x + 40, b - 152, x + 36, b - 154); p.lineTo(x - 36, b - 154); p.bezierCurveTo(x - 40, b - 152, x - 44, b - 150, x - 50, b - 150); p.closePath(); // roof
    p.moveTo(x - 6.5, b - 186); p.bezierCurveTo(x - 11, b - 196, x - 4, b - 200, x, b - 208); p.bezierCurveTo(x + 4, b - 200, x + 11, b - 196, x + 6.5, b - 186); p.closePath(); // jewel
    win.roundRect(x - 11, b - 148, 22, 25, 2.5);
    sh.rect(x - 30, b - 11, 18, 12); sh.rect(x - 9.5, b - 104, 6.5, 84); sh.rect(x - 20, b - 154, 9, 37); sh.moveTo(x - 50, b - 150); sh.bezierCurveTo(x - 46, b - 158, x - 22, b - 160, x - 12, b - 186); sh.lineTo(x - 2, b - 186); sh.lineTo(x - 14, b - 154); sh.closePath();
    hi.moveTo(x + 50, b - 150); hi.bezierCurveTo(x + 46, b - 158, x + 22, b - 160, x + 12, b - 186); hi.moveTo(x + 8.4, b - 102); hi.lineTo(x + 9.4, b - 22); hi.moveTo(x + 19.4, b - 153); hi.lineTo(x + 19.4, b - 118);
    const r = rng(66); for (let i = 0; i < 5; i++) spline(moss, blobPts(x - 24 + r() * 44, b - 3 - r() * 16, 5 + r() * 7, 2 + r() * 2.5, 7, 0.4, r), true);
    return { p, sh, hi, win, moss };
  })();

  // ---------- tea house: thatched hip roof, veranda, paper screens lit from inside ----------
  const TEA = { x: 1346, base: 696 };
  const tea = (() => {
    const { x, base: b } = TEA, hw = 176, floor = b - 32, top = b - 160, eave = b - 178;
    const N = () => new Path2D(), posts = N(), wood = N(), plaster = N(), shoji = N(), kumiko = N(), roof = N(), hipL = N(), hipR = N(), thatch = N(), edge = N(), edgeLit = N(), ridge = N(), ties = N(), stones = N(), under = N(), floorP = N(), moon = N(), moonBars = N(), ike = N(), buds = N(), mossP = N(), step = N(), stepTop = N(), boards = N();
    const r = rng(303);
    for (let i = 0; i <= 4; i++) { const px = x - hw + (i * hw * 2) / 4; posts.rect(px - 5, top, 10, b - top - 3); stones.roundRect(px - 12, b - 6, 24, 10, 3.5); }
    under.rect(x - hw, floor + 9, hw * 2, b - floor - 9);
    floorP.rect(x - hw - 26, floor, hw * 2 + 52, 9);
    for (let px = x - hw - 26; px < x + hw + 26; px += 22) { boards.moveTo(px, floor); boards.lineTo(px, floor + 9); }
    plaster.rect(x - hw, top, hw * 2, floor - top);
    wood.rect(x - hw - 7, top - 10, hw * 2 + 14, 10);                                      // lintel
    wood.rect(x - hw, floor - 9, hw * 2, 9);                                               // sill
    // bay 1: round window · bays 2 and 3: four paper screens · bay 4: slatted window
    const mcx = x - hw + 44, mcy = lerp(top, floor, 0.47);
    moon.arc(mcx, mcy, 30, 0, TAU);
    moonBars.moveTo(mcx - 10, mcy - 30); moonBars.lineTo(mcx - 10, mcy + 30); moonBars.moveTo(mcx + 12, mcy - 30); moonBars.lineTo(mcx + 12, mcy + 30); moonBars.moveTo(mcx - 30, mcy + 9); moonBars.lineTo(mcx + 30, mcy + 9);
    // a flowering branch standing in the window, in silhouette
    ike.moveTo(mcx - 6, mcy + 30); ike.bezierCurveTo(mcx - 6, mcy + 14, mcx + 2, mcy + 6, mcx + 1, mcy - 8); ike.bezierCurveTo(mcx, mcy - 14, mcx + 6, mcy - 18, mcx + 8, mcy - 23);
    ike.moveTo(mcx - 1, mcy + 9); ike.quadraticCurveTo(mcx - 12, mcy + 3, mcx - 15, mcy - 8); ike.moveTo(mcx + 1, mcy - 2); ike.quadraticCurveTo(mcx + 12, mcy - 4, mcx + 17, mcy - 12);
    [[-15, -9], [-11, -1], [8, -24], [3, -15], [17, -13], [12, -6], [-4, 1]].forEach(([dx, dy]) => { buds.moveTo(mcx + dx + 2.6, mcy + dy); buds.arc(mcx + dx, mcy + dy, 2.6, 0, TAU); });
    const sx0 = x - hw / 2 + 5, sw = (hw - 10) / 2;
    for (let i = 0; i < 4; i++) {
      const px = sx0 + i * sw; shoji.rect(px + 1.5, top + 4, sw - 3, floor - top - 14);
      for (let c = 1; c < 3; c++) { kumiko.moveTo(px + (sw * c) / 3, top + 4); kumiko.lineTo(px + (sw * c) / 3, floor - 10); }
      for (let c = 1; c < 6; c++) { const yy = lerp(top + 4, floor - 10, c / 6); kumiko.moveTo(px + 1.5, yy); kumiko.lineTo(px + sw - 1.5, yy); }
      wood.rect(px - 1.6, top, 3.2, floor - top);
    }
    wood.rect(sx0 + 4 * sw - 1.6, top, 3.2, floor - top);
    const wx = x + hw / 2 + 16, ww = hw / 2 - 32;
    shoji.rect(wx, top + 24, ww, 46);
    for (let c = 0; c <= 9; c++) { kumiko.moveTo(wx + (ww * c) / 9, top + 24); kumiko.lineTo(wx + (ww * c) / 9, top + 70); }
    wood.rect(wx - 3, top + 21, ww + 6, 3.2); wood.rect(wx - 3, top + 70, ww + 6, 3.2);
    // roof
    const ex = hw + 78, rh = 138, rw = 78;                         // eave half width, rise, ridge half width
    const sideL = [[x - ex, eave + 5], [x - ex + 34, eave - 14], [x - ex + 86, eave - 50], [x - rw - 44, eave - rh + 46], [x - rw - 12, eave - rh + 8], [x - rw, eave - rh]];
    const sideR = sideL.map(([px, py]) => [2 * x - px, py]).reverse();
    spline(roof, [...sideL, ...sideR], false); roof.lineTo(x + ex - 12, eave + 17); roof.lineTo(x - ex + 12, eave + 17); roof.closePath();
    // hips: the two end slopes turn away from us; one in shade, one catching the light
    const hip = (sgn) => { const p = N(), s2 = (sgn < 0 ? sideL : sideR.slice().reverse()); spline(p, s2, false); p.lineTo(x + sgn * (rw - 16), eave - rh + 4); p.quadraticCurveTo(x + sgn * (hw + 6), eave - 54, x + sgn * (ex - 62), eave + 4); p.lineTo(x + sgn * ex, eave + 5); p.closePath(); return p; };
    hipL.addPath(hip(-1)); hipR.addPath(hip(1));
    edge.moveTo(x - ex, eave + 5); edge.lineTo(x - ex + 12, eave + 18); edge.lineTo(x + ex - 12, eave + 18); edge.lineTo(x + ex, eave + 5); edge.lineTo(x + ex - 10, eave + 1); edge.lineTo(x - ex + 10, eave + 1); edge.closePath();
    edgeLit.moveTo(x - ex + 10, eave + 1.6); edgeLit.lineTo(x + ex - 10, eave + 1.6);
    const side = resample(sideL, 5);
    for (let k = 1; k < 10; k++) { // courses of thatch
      const t = k / 10, yy = lerp(eave + 1, eave - rh + 4, t ** 0.9), i = side.findIndex((q) => q[1] <= yy), q = side[Math.max(0, i)], inset = q ? q[0] - (x - ex) : 0;
      thatch.moveTo(x - ex + inset + 5, yy); for (let px = x - ex + inset + 40; px < x + ex - inset - 8; px += 40) thatch.lineTo(px, yy + (r() - 0.5) * 0.9); thatch.lineTo(x + ex - inset - 5, yy);
    }
    ridge.roundRect(x - rw - 14, eave - rh - 8, (rw + 14) * 2, 11, 5);
    for (let k = 0; k < 5; k++) ties.rect(x - rw + 6 + (k * (rw - 6) * 2) / 4 - 1.8, eave - rh - 9.5, 3.6, 13.5);
    for (let i = 0; i < 9; i++) { const px = x - ex + 30 + r() * (ex * 0.9), py = eave - 6 - r() * 64; spline(mossP, blobPts(px, py, 12 + r() * 20, 3.5 + r() * 5, 8, 0.4, r), true); }
    spline(step, blobPts(x + 6, b + 1, 46, 9, 10, 0.16, r, 0.35), true); spline(stepTop, blobPts(x + 8, b - 3, 38, 4, 9, 0.2, r), true);
    return { posts, wood, plaster, shoji, kumiko, roof, hipL, hipR, thatch, edge, edgeLit, ridge, ties, stones, under, floorP, boards, moon, moonBars, ike, buds, mossP, step, stepTop, hw, floor, top, eave, ex, rh, mcx, mcy };
  })();

  // ---------- bamboo grove ----------
  const bamboo = (() => {
    // four clumps (two behind, two in front), so each can sway to its own beat
    const r = rng(808), mk = (n) => ({ culm: new Path2D(), lit: new Path2D(), dark: new Path2D(), node: new Path2D(), twig: new Path2D(), leaf: Array.from({ length: n }, () => new Path2D()) }), far = [mk(2), mk(2)], near = [mk(3), mk(3)];
    const leaf = (p, x, y, ang, len, wid) => { const c = Math.cos(ang), s = Math.sin(ang), tx = x + c * len, ty = y + s * len, mx = x + c * len * 0.36, my = y + s * len * 0.36; p.moveTo(x, y); p.quadraticCurveTo(mx - s * wid, my + c * wid, tx, ty); p.quadraticCurveTo(mx + s * wid, my - c * wid, x, y); };
    // a spray: five to seven slender leaves fanned from the end of a twig, hanging a little
    const spray = (g, x, y, dirn, size, tones) => { const nl = 4 + Math.floor(r() * 4), base = Math.PI / 2 - dirn * (0.5 + r() * 0.5); for (let q = 0; q < nl; q++) { const a = base + (q - (nl - 1) / 2) * 0.36 + (r() - 0.5) * 0.22, len = size * (0.72 + r() * 0.5) * (1 - Math.abs(q - (nl - 1) / 2) * 0.09); leaf(g.leaf[Math.floor(r() * tones)], x, y, a, len, len * 0.085); } };
    const culm = (g, bx, by, hgt, w0, lean, tones) => {
      const cxk = (r() - 0.5) * 34, at = (t) => [bx + lean * t * t + cxk * Math.sin(t * Math.PI) * 0.5, by - hgt * t];
      let t = 0, k = 0; const nodes = [0];
      while (t < 1) { t += (30 + 34 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) + r() * 8) / hgt * (1 - t * 0.45); nodes.push(Math.min(1, t)); if (++k > 40) break; }
      for (let i = 0; i < nodes.length - 1; i++) {
        const [x0, y0] = at(nodes[i]), [x1, y1] = at(nodes[i + 1]), wa = w0 * (1 - nodes[i] * 0.52), wb = w0 * (1 - nodes[i + 1] * 0.52);
        poly(g.culm, [[x0 - wa / 2, y0], [x1 - wb / 2, y1 + 1.6], [x1 + wb / 2, y1 + 1.6], [x0 + wa / 2, y0]]);
        poly(g.lit, [[x0 + wa * 0.14, y0 - 1], [x1 + wb * 0.14, y1 + 3], [x1 + wb * 0.36, y1 + 3], [x0 + wa * 0.36, y0 - 1]]);
        poly(g.dark, [[x0 - wa / 2, y0], [x1 - wb / 2, y1 + 1.6], [x1 - wb * 0.26, y1 + 1.6], [x0 - wa * 0.26, y0]]);
        g.node.rect(x1 - wb / 2 - 0.8, y1 - 0.4, wb + 1.6, 2.2);
        if (nodes[i + 1] > 0.28 && r() < 0.92) { // a side branch with twigs, each ending in a spray
          const dir = (i + (r() < 0.2 ? 1 : 0)) % 2 ? 1 : -1, bl = 30 + r() * 58, a0 = -Math.PI / 2 + dir * (0.75 + r() * 0.45), ex = x1 + Math.cos(a0) * bl, ey = y1 + Math.sin(a0) * bl * 0.7 + bl * 0.2;
          const cx2 = x1 + Math.cos(a0) * bl * 0.5, cy2 = y1 + Math.sin(a0) * bl * 0.62;
          g.twig.moveTo(x1, y1); g.twig.quadraticCurveTo(cx2, cy2, ex, ey);
          const size = (13 + r() * 9) * (w0 > 8 ? 1 : 0.86);
          spray(g, ex, ey, dir, size * 1.1, tones);
          for (let j = 1; j <= 3; j++) { const f = j / 4 + (r() - 0.5) * 0.12, u2 = 1 - f, px = u2 * u2 * x1 + 2 * u2 * f * cx2 + f * f * ex, py = u2 * u2 * y1 + 2 * u2 * f * cy2 + f * f * ey, tl = 5 + r() * 9, side = j % 2 ? 1 : -1, tx = px + dir * tl * 0.5, ty = py - side * tl * 0.5 + 2; g.twig.moveTo(px, py); g.twig.lineTo(tx, ty); spray(g, tx, ty, dir, size, tones); }
        }
      }
    };
    for (let i = 0; i < 10; i++) culm(far[i % 2], -44 + i * 25 + r() * 16, 698 + r() * 4, 500 + r() * 170, 5.5 + r() * 3, (r() - 0.35) * 60, 2);
    for (let i = 0; i < 6; i++) culm(near[i % 2], -14 + i * 30 + r() * 14, 706 + r() * 6, 590 + r() * 160, 10 + r() * 4.5, (r() - 0.3) * 80, 3);
    const grass = new Path2D(); for (let i = 0; i < 80; i++) { const bx = -40 + r() * 236, l = 8 + r() * 22, a = -Math.PI / 2 + (r() - 0.5) * 1.3; grass.moveTo(bx, 711); grass.quadraticCurveTo(bx + Math.cos(a) * l * 0.4, 711 - l * 0.7, bx + Math.cos(a) * l, 711 - l * Math.abs(Math.sin(a))); }
    return { far, near, grass };
  })();

  // ---------- black pine, pruned into tiers ----------
  const pine = (() => {
    const r = rng(1212), N = () => new Path2D(), trunk = N(), bark = N(), barkLit = N(), limbs = N();
    const lay = () => ({ mass: N(), under: N(), n: [N(), N(), N()] }), back = lay(), front = lay();
    const spine = resample([[1568, 726], [1550, 674], [1553, 620], [1567, 568], [1557, 514], [1531, 470], [1507, 426], [1493, 382], [1481, 346]], 5), SN = spine.length;
    const wAt = (t) => lerp(30, 7, t ** 0.7);
    const body = ribbonPts(spine, 30, 7, 0.28, 4, 0.7);
    body[0][0] -= 13; body[1][0] -= 7; body[2][0] -= 3; body[body.length - 1][0] += 12; body[body.length - 2][0] += 6; body[body.length - 3][0] += 2; // root flare
    spline(trunk, body, true);
    // bark: long plates that follow the trunk, darker cracks between them
    spine.forEach(([x, y], i) => {
      if (i === 0 || i >= SN - 2) return;
      const t = i / (SN - 1), w = wAt(t), nx = spine[i + 1], ang = Math.atan2(nx[1] - y, nx[0] - x), ca = Math.cos(ang), sa = Math.sin(ang);
      for (let k = 0; k < 2; k++) { const d = (r() - 0.5) * w * 0.74, l = 7 + r() * 9, ox = x - sa * d, oy = y + ca * d, bend = (r() - 0.5) * 3; bark.moveTo(ox - ca * l * 0.5, oy - sa * l * 0.5); bark.quadraticCurveTo(ox - sa * bend, oy + ca * bend, ox + ca * l * 0.5, oy + sa * l * 0.5); }
      if (i % 2) { const d = w * 0.3, l = 6 + r() * 5, ox = x - sa * d * -1, oy = y + ca * d * -1; barkLit.moveTo(ox - ca * l * 0.5, oy - sa * l * 0.5); barkLit.lineTo(ox + ca * l * 0.5, oy + sa * l * 0.5); }
    });
    // tiers: [where the limb leaves the trunk (0..1), centre x, base y, half width, height, in front of the trunk]
    const tiers = [[0.3, 1632, 628, 62, 30, 0], [0.4, 1452, 606, 96, 42, 1], [0.55, 1612, 540, 68, 32, 0], [0.63, 1424, 520, 86, 40, 1], [0.76, 1578, 462, 62, 30, 0], [0.84, 1438, 438, 80, 38, 1], [1, 1482, 362, 98, 46, 1]];
    const L = dawn.light;
    tiers.forEach(([t, cx, by, hw, hh, isFront]) => {
      const s = spine[Math.round(t * (SN - 1))], dirn = cx < s[0] ? -1 : 1, g = isFront ? front : back;
      if (t < 1) {
        const limb = resample([s, [lerp(s[0], cx, 0.4), lerp(s[1], by, 0.35) + 8], [cx - dirn * hw * 0.1, by + 6], [cx + dirn * hw * 0.62, by + 1]], 6); poly(limbs, ribbonPts(limb, wAt(t) * 0.66, 2.4, 0.2, 3));
        for (let k = 0; k < 4; k++) { const f = 0.45 + k * 0.15, li = limb[Math.round(f * (limb.length - 1))], tw = [[li[0], li[1]], [li[0] + dirn * 5, li[1] - 9], [li[0] + dirn * (7 + r() * 8), li[1] - 16 - r() * 8]]; poly(limbs, ribbonPts(tw, 2.6, 1, 0, 1)); } // twigs rising into the needles
      }
      g.under.moveTo(cx - hw * 0.86, by + 2); g.under.quadraticCurveTo(cx, by + hh * 0.3, cx + hw * 0.86, by + 2); g.under.quadraticCurveTo(cx, by - hh * 0.16, cx - hw * 0.86, by + 2);
      // a tier is three overlapping domes of needle fans; the outer fans droop past the base
      const lobes = [[cx + (r() - 0.5) * hw * 0.14, hw * 0.72, hh], [cx - hw * 0.5, hw * 0.5, hh * (0.62 + r() * 0.16)], [cx + hw * 0.52, hw * 0.48, hh * (0.6 + r() * 0.16)]];
      lobes.forEach(([lx, lhw, lhh], li) => {
        const outline = [], nOut = 12;
        for (let i = 0; i <= nOut; i++) { const a = Math.PI + (i / nOut) * Math.PI; outline.push([lx + Math.cos(a) * lhw * (1 + (r() - 0.5) * 0.1), by + Math.sin(a) * lhh * (0.92 + r() * 0.14)]); }
        const m = new Path2D(); m.moveTo(lx - lhw, by + 1); spline(m, outline, false, false); m.lineTo(lx + lhw, by + 1); m.quadraticCurveTo(lx + lhw * 0.5, by + 5 + r() * 3, lx, by + 2); m.quadraticCurveTo(lx - lhw * 0.5, by + 5 + r() * 3, lx - lhw, by + 1); m.closePath(); g.mass.addPath(m);
        for (let row = 0; row < 3; row++) {
          const f = 1 - row * 0.3, cnt = Math.max(3, Math.round((Math.PI * lhw * f) / 9.5)), over = row === 0 ? 0.11 : 0;
          for (let i = 0; i < cnt; i++) {
            const a = Math.PI * (1 - over) + ((i + 0.5 + (r() - 0.5) * 0.5) / cnt) * Math.PI * (1 + over * 2), fx = lx + Math.cos(a) * lhw * f * 0.94, fy = by + Math.sin(a) * lhh * f * 0.9 - 1;
            const dir = Math.atan2(Math.sin(a) * lhw, Math.cos(a) * lhh) * 0.6 + -Math.PI / 2 * 0.4, lit = Math.cos(a) * L[0] + Math.sin(a) * L[1] * 0.9 + (0.3 - row * 0.3);
            const tone = clamp(lit > 0.5 ? 2 : lit > -0.05 ? 1 : 0, 0, 2), nf = 10 + Math.floor(r() * 4), rad0 = (11 + r() * 4.5) * (li ? 0.92 : 1);
            for (let q = 0; q < nf; q++) { const aa = dir + ((q + r() * 0.5) / nf - 0.5) * 2.3, rr = rad0 * (0.74 + r() * 0.4), p = g.n[r() < 0.18 ? clamp(tone - 1, 0, 2) : tone]; p.moveTo(fx, fy); p.lineTo(fx + Math.cos(aa) * rr, fy + Math.sin(aa) * rr); }
          }
        }
      });
    });
    return { trunk, bark, barkLit, limbs, back, front };
  })();

  // ---------- small moving things: koi, fireflies, a flight of birds ----------
  const fx = (() => {
    const r = rng(404);
    const koi = [{ ph: 0.4, sp: 1, c: 0, len: 27 }, { ph: 3.1, sp: 0.8, c: 1, len: 23 }, { ph: 5.0, sp: 1.15, c: 1, len: 18 }];
    const flies = Array.from({ length: 9 }, () => ({ x: 120 + r() * 1300, y: 620 + r() * 150, ph: r() * TAU, sp: 0.4 + r() * 0.5 }));
    const birds = Array.from({ length: 6 }, (_, i) => ({ dx: -i * 21 + (r() - 0.5) * 12, dy: Math.abs(i - 2) * 9 + (r() - 0.5) * 8, ph: r() * TAU, s: 0.8 + r() * 0.4 }));
    return { koi, flies, birds, birdT0: null };
  })();
  const releaseBirds = (t) => { if (fx.birdT0 == null) fx.birdT0 = t; };

  // ---------- painting ----------
  const key = (ctx, path, w = 1.1, a = P.keyA) => { ctx.strokeStyle = rgba(P.key, a); ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.stroke(path); };

  function paintSky(ctx) {
    ctx.fillStyle = lin(ctx, 0, -300, 0, 610, P.sky); ctx.fillRect(-1400, -1600, W + 2800, 2700);
    { const g = P.skyGlow; ctx.fillStyle = rad(ctx, g.x, g.y, 0, g.r, [[0, rgba(g.c, g.a)], [0.5, rgba(g.c, g.a * 0.35)], [1, rgba(g.c, 0)]]); ctx.fillRect(-1400, -1600, W + 2800, 2700); }
    ctx.fillStyle = '#f4efdc'; stars.forEach((s) => { const a = s.a * P.stars * smooth(lerp(250, 430, K), -120, s.y); if (a > 0.02) { ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill(); } }); ctx.globalAlpha = 1;
    cloudBars(ctx);
  }
  // The moons and the sun are painted apart from the sky, so one can set and another rise while the light changes.
  // hr is the hour by the visitor's clock: the full moon crosses the night sky from the east and the evening sun sinks
  // in the west. When a light is held that the hour does not belong to (moonrise at noon), or no hour is given, each
  // stands where the picture likes it best.
  function moons(ctx, hr, held) {
    const eve = hr != null && (held ? hr >= 15.5 && hr < 19.75 : true), dark = hr != null && (held ? hr >= 18.5 || hr < 6.25 : true);
    if (P.sun > 0.01) {                                          // going down behind the mountain's flank and the far hills, into the mist
      const f = eve ? clamp((hr - 15.5) / 3.25, 0, 1) : 0.6, x = lerp(440, 290, f), y = lerp(150, 566, f), R = 38, out = (p) => { const q = new Path2D(); q.rect(-3000, -3000, 9000, 6000); q.addPath(p); ctx.clip(q, 'evenodd'); };
      ctx.save(); out(mount.outline); out(hills[0]); ctx.globalAlpha = P.sun;
      ctx.fillStyle = rad(ctx, x, y, R * 0.6, R * 7, [[0, rgba(P.sunC, 0.55)], [0.3, rgba(P.sunC, 0.17)], [1, rgba(P.sunC, 0)]]); ctx.fillRect(x - R * 7, y - R * 7, R * 14, R * 14);
      ctx.fillStyle = rad(ctx, x, y - R * 0.3, 0, R * 1.5, [[0, '#fff1d2'], [0.55, mixc(P.sunC, '#fff1d2', 0.35)], [1, P.sunC]]); ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, R + 1, 0, TAU); ctx.clip(); ctx.globalAlpha = 1; mistBand(ctx, 400, 512, Math.min(1, P.mistA * 1.5)); mistBand(ctx, 476, 572, P.mistA * 0.75);
      ctx.restore();
    }
    if (P.crescent > 0.01) { // a waning crescent, low light on the unlit part
      const x = 330, y = 96 - K * 40, R = 21; ctx.globalAlpha = P.crescent;
      ctx.fillStyle = rad(ctx, x, y, 0, R * 5, [[0, rgba(P.moonC, 0.14)], [1, rgba(P.moonC, 0)]]); ctx.fillRect(x - R * 6, y - R * 6, R * 12, R * 12);
      ctx.fillStyle = rgba(P.moonC, 0.1); ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      ctx.fillStyle = P.moonC; ctx.beginPath(); ctx.arc(x, y, R, -Math.PI * 0.62, Math.PI * 0.62); ctx.ellipse(x - R * 0.31, y, R * 0.86, R * 0.985, 0, Math.PI * 0.56, -Math.PI * 0.56, true); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (P.fullMoon > 0.01) { // the full moon climbs from behind the mountain's shoulder
      // up at half past six in the evening, down by a quarter to five, before the old crescent of the morning shows
      const f = dark ? (((hr - 18.5) % 24 + 24) % 24) / 10.25 : null, x = f == null ? 1150 : lerp(1290, 250, f), y = (f == null ? 170 : 96 + 250 * (2 * f - 1) ** 2) + (1 - K) * 150, R = 46; ctx.globalAlpha = P.fullMoon * (f == null ? 1 : smooth(1.02, 0.95, f));
      ctx.fillStyle = rad(ctx, x, y, R * 0.7, R * 5.5, [[0, rgba(P.moonC, 0.32)], [0.35, rgba(P.moonC, 0.1)], [1, rgba(P.moonC, 0)]]); ctx.fillRect(x - R * 6, y - R * 6, R * 12, R * 12);
      ctx.fillStyle = P.moonC; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(96,112,122,0.14)'; [[-14, -10, 15, 11], [10, 6, 12, 9], [-4, 20, 9, 6], [18, -18, 7, 5]].forEach(([dx, dy, rx, ry]) => { ctx.beginPath(); ctx.ellipse(x + dx, y + dy, rx, ry, 0.4, 0, TAU); ctx.fill(); });
      ctx.globalAlpha = 1;
    }
  }
  function cloudBars(ctx) {
    clouds.forEach((c) => {
      const fade = (col, a) => lin(ctx, c.x - c.l / 2, 0, c.x + c.l / 2, 0, [[0, rgba(col, 0)], [0.24, rgba(col, a)], [0.68, rgba(col, a)], [1, rgba(col, 0)]]);
      ctx.save(); ctx.translate(0, -c.t * 0.3); ctx.fillStyle = fade(P.cloudShade, P.cloudA * c.a * 0.7); ctx.fill(c.p); ctx.restore();   // the shaded top
      ctx.fillStyle = fade(P.cloudLit, P.cloudA * c.a); ctx.fill(c.p);                                                               // the lit underside
    });
  }

  function paintMountain(ctx) {
    const m = mount;
    prepare(cur.a); ctx.drawImage(mountImg[cur.a], m.x, m.y, m.w, m.h);
    if (cur.k > 0) { prepare(cur.b); ctx.globalAlpha = cur.k; ctx.drawImage(mountImg[cur.b], m.x, m.y, m.w, m.h); ctx.globalAlpha = 1; }
    ctx.save(); ctx.clip(m.outline); ctx.strokeStyle = rgba(P.crev, 0.5); ctx.lineWidth = 0.8; ctx.lineCap = 'round'; ctx.stroke(m.crev); ctx.restore();
    ctx.strokeStyle = rgba(P.key, 0.34); ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.stroke(m.skyline);
  }

  const mistBand = (ctx, y0, y1, a) => { ctx.fillStyle = lin(ctx, 0, y0, 0, y1, [[0, rgba(P.mist, 0)], [0.7, rgba(P.mist, a)], [1, rgba(P.mist, a)]]); ctx.fillRect(-1400, y0, W + 2800, y1 - y0 + 300); };

  function paintTrees(ctx) {
    ctx.fillStyle = P.trees[0]; ctx.fill(trees.far);
    const g = pagoda;
    ctx.fillStyle = P.pagoda; ctx.fill(g.body); ctx.fillStyle = rgba(P.pagodaRoof, 0.7); ctx.fill(g.dark); ctx.fillStyle = P.pagodaRoof; ctx.fill(g.roof); ctx.fill(g.spire);
    ctx.strokeStyle = rgba(P.pagodaRoof, 0.9); ctx.lineWidth = 1.3; ctx.stroke(g.rail);
    ctx.strokeStyle = rgba(P.pagoda, 0.9); ctx.lineWidth = 1.2; ctx.stroke(g.under);
    ctx.strokeStyle = rgba(P.pagodaLit, 0.85); ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.stroke(g.litP);
    mistBand(ctx, 520, 610, P.mistA * 0.5);
    ctx.fillStyle = P.trees[1]; ctx.fill(trees.near);
  }

  function paintWall(ctx) {
    ctx.fillStyle = lin(ctx, 0, WALL.top, 0, WALL.bot, [[0, P.wallA], [1, P.wallB]]); ctx.fillRect(-600, WALL.top, W + 1200, WALL.bot - WALL.top);
    { const pat = pattern(ctx, texSpeck); if (pat.setTransform) pat.setTransform(new DOMMatrix([0.6, 0, 0, 0.6, 40, 13])); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.3; ctx.fillStyle = pat; ctx.fillRect(-600, WALL.top, W + 1200, WALL.bot - WALL.top); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    ctx.strokeStyle = rgba(P.wallStain, 0.12); ctx.lineWidth = 1; ctx.stroke(wall.bands);
    ctx.fillStyle = rgba(P.wallStain, 0.1); ctx.fill(wall.stains);
    ctx.fillStyle = lin(ctx, 0, WALL.top, 0, WALL.top + 12, [[0, rgba(P.key, 0.42)], [1, rgba(P.key, 0)]]); ctx.fillRect(-600, WALL.top, W + 1200, 12);
    ctx.fillStyle = lin(ctx, 0, WALL.top - 24, 0, WALL.top, [[0, mixc(P.coping, P.copingLit, 0.5)], [1, P.coping]]); ctx.fillRect(-600, WALL.top - 23, W + 1200, 23);
    ctx.strokeStyle = rgba(P.copingLit, 0.75); ctx.lineWidth = 1.5; ctx.stroke(wall.ribs);
    ctx.fillStyle = P.copingLit; ctx.fillRect(-600, WALL.top - 26, W + 1200, 3.4);
    ctx.fillStyle = P.coping; ctx.fill(wall.ends); ctx.strokeStyle = rgba(P.copingLit, 0.9); ctx.lineWidth = 0.8; ctx.stroke(wall.ends);
    ctx.fillStyle = P.baseStone; ctx.fill(wall.stonesP); key(ctx, wall.stonesP, 0.8, 0.35);
  }

  function paintGround(ctx) {
    ctx.fillStyle = lin(ctx, 0, GY, 0, H + 40, [[0, P.ground[0]], [0.35, P.ground[1]], [1, P.ground[2]]]); ctx.fillRect(-700, GY, W + 1400, H - GY + 400);
    ctx.fillStyle = lin(ctx, 0, GY, 0, GY + 14, [[0, rgba(P.key, 0.3)], [1, rgba(P.key, 0)]]); ctx.fillRect(-700, GY, W + 1400, 14);
    // the grit of the gravel, and the day arriving from the east
    const pat = pattern(ctx, texSpeck); if (pat.setTransform) pat.setTransform(new DOMMatrix([0.42, 0, 0, 0.42, 0, 0]));
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.5; ctx.fillStyle = pat; ctx.fillRect(-700, GY, W + 1400, H - GY + 400); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    { const [x0, x1] = ew(0, W); ctx.fillStyle = lin(ctx, x0, 0, x1, 0, [[0, rgba(P.key, 0.16)], [0.55, rgba(P.key, 0)], [1, rgba(P.rockRim, 0.07)]]); ctx.fillRect(-700, GY, W + 1400, H - GY + 400); }
    ctx.lineCap = 'round'; ctx.lineWidth = 1.6;
    ctx.strokeStyle = rgba(P.rakeDark, 0.26); ctx.stroke(rake.dark); ctx.stroke(rake.ringD);
    ctx.strokeStyle = rgba(P.rakeLight, 0.42); ctx.stroke(rake.light); ctx.stroke(rake.ringL);
  }

  function paintBamboo(ctx, g, tones) {
    ctx.fillStyle = tones.culm; ctx.fill(g.culm); ctx.fillStyle = tones.dark; ctx.fill(g.dark); ctx.fillStyle = tones.lit; ctx.fill(g.lit);
    ctx.fillStyle = tones.node; ctx.fill(g.node); ctx.strokeStyle = tones.node; ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.stroke(g.twig);
    g.leaf.forEach((p, i) => { ctx.fillStyle = tones.leaf[i]; ctx.fill(p); });
  }

  function paintLantern(ctx) {
    const { x, base: b } = LAN;
    ctx.fillStyle = rgba(P.key, 0.25); ctx.beginPath(); ctx.ellipse(x - 6, b + 2, 44, 6.5, 0, 0, TAU); ctx.fill();
    { const [x0, x1] = ew(x - 50, x + 50); ctx.fillStyle = lin(ctx, x0, 0, x1, 0, [[0, P.stoneDark], [0.5, P.stone], [1, P.stoneLit]]); ctx.fill(lantern.p); }
    ctx.fillStyle = rgba(P.stoneDark, 0.5); ctx.fill(lantern.sh);
    ctx.fillStyle = rgba(P.moss[2], 0.7); ctx.fill(lantern.moss);
    ctx.fillStyle = P.glowCore; ctx.fill(lantern.win);
    ctx.strokeStyle = rgba(P.stoneDark, 0.9); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, b - 148); ctx.lineTo(x, b - 123); ctx.moveTo(x - 11, b - 135.5); ctx.lineTo(x + 11, b - 135.5); ctx.stroke();
    key(ctx, lantern.p, 1, 0.5);
    ctx.strokeStyle = rgba(P.rockRim, 0.7); ctx.lineWidth = 1.2; ctx.stroke(lantern.hi);
  }

  function paintTea(ctx) {
    const { x, base: b } = TEA, g = tea;
    ctx.fillStyle = rgba(P.key, 0.3); ctx.beginPath(); ctx.ellipse(x, b + 3, g.hw + 64, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = mixc(P.wood, P.key, 0.6); ctx.fill(g.under);
    ctx.fillStyle = lin(ctx, 0, g.top, 0, g.floor, [[0, P.plasterShade], [1, P.plaster]]); ctx.fill(g.plaster);
    ctx.fillStyle = rad(ctx, x, lerp(g.top, g.floor, 0.55), 10, 150, [[0, P.shojiCore], [0.55, P.shoji], [1, mixc(P.shoji, P.wood, 0.25)]]); ctx.fill(g.shoji);
    ctx.fillStyle = rad(ctx, g.mcx, g.mcy, 2, 34, [[0, P.shojiCore], [1, P.shoji]]); ctx.fill(g.moon);
    ctx.save(); ctx.clip(g.moon); ctx.strokeStyle = rgba(P.wood, 0.4); ctx.lineWidth = 1.2; ctx.stroke(g.moonBars); ctx.strokeStyle = rgba(P.wood, 0.62); ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.stroke(g.ike); ctx.fillStyle = rgba(P.wood, 0.62); ctx.fill(g.buds); ctx.restore();
    ctx.strokeStyle = P.wood; ctx.lineWidth = 3.4; ctx.stroke(g.moon);
    ctx.strokeStyle = rgba(P.wood, 0.8); ctx.lineWidth = 1; ctx.stroke(g.kumiko);
    ctx.fillStyle = P.wood; ctx.fill(g.posts); ctx.fill(g.wood);
    ctx.fillStyle = lin(ctx, 0, g.floor, 0, g.floor + 9, [[0, P.woodLit], [1, P.wood]]); ctx.fill(g.floorP);
    ctx.strokeStyle = rgba(P.key, 0.4); ctx.lineWidth = 0.8; ctx.stroke(g.boards);
    ctx.fillStyle = P.baseStone; ctx.fill(g.stones); key(ctx, g.stones, 0.8, 0.4);
    ctx.fillStyle = P.rockFace[1]; ctx.fill(g.step); ctx.fillStyle = rgba(P.rockFace[2], 0.7); ctx.fill(g.stepTop); key(ctx, g.step, 0.9, 0.45);
    ctx.fillStyle = lin(ctx, 0, g.eave, 0, g.eave + 50, [[0, rgba(P.key, 0.6)], [1, rgba(P.key, 0)]]); ctx.fillRect(x - g.hw - 8, g.eave + 14, g.hw * 2 + 16, 44);
    ctx.fillStyle = lin(ctx, 0, g.eave - g.rh, 0, g.eave + 10, [[0, mixc(P.roof, P.roofLit, 0.75)], [1, mixc(P.roof, P.roofLit, 0.3)]]); ctx.fill(g.roof);
    ctx.fillStyle = rgba(P.key, 0.3); ctx.fill(g.hipL);
    ctx.fillStyle = rgba(P.rockRim, 0.2); ctx.fill(g.hipR);
    ctx.save(); ctx.clip(g.roof); ctx.fillStyle = rgba(P.roofMoss, 0.5); ctx.fill(g.mossP); ctx.restore();
    ctx.strokeStyle = rgba(P.key, 0.26); ctx.lineWidth = 1; ctx.stroke(g.thatch);
    ctx.fillStyle = P.roofEdge; ctx.fill(g.edge);
    ctx.strokeStyle = rgba(P.rockRim, 0.5); ctx.lineWidth = 1; ctx.stroke(g.edgeLit);
    ctx.fillStyle = mixc(P.roof, P.key, 0.3); ctx.fill(g.ridge); ctx.fillStyle = P.roofEdge; ctx.fill(g.ties);
    key(ctx, g.roof, 1.1, 0.5); key(ctx, g.edge, 0.8, 0.4);
  }

  function paintPine(ctx) {
    const g = pine, tier = (l) => { ctx.fillStyle = rgba(P.key, 0.34); ctx.fill(l.under); ctx.fillStyle = P.needles[0]; ctx.fill(l.mass); ctx.lineWidth = 1.3; ctx.lineCap = 'round'; l.n.forEach((p, i) => { ctx.strokeStyle = P.needles[i + 1]; ctx.stroke(p); }); };
    tier(g.back);
    ctx.fillStyle = mixc(P.trunk, P.key, 0.3); ctx.fill(g.limbs);
    { const [x0, x1] = ew(1530, 1590); ctx.fillStyle = lin(ctx, x0, 0, x1, 0, [[0, P.trunk], [1, mixc(P.trunk, P.trunkLit, 0.75)]]); ctx.fill(g.trunk); }
    ctx.strokeStyle = rgba(P.key, 0.65); ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.stroke(g.bark);
    ctx.strokeStyle = rgba(P.trunkLit, 0.85); ctx.lineWidth = 1.5; ctx.stroke(g.barkLit);
    key(ctx, g.trunk, 1, 0.5);
    tier(g.front);
  }

  function paintPondBase(ctx) {
    const w = pond;
    ctx.fillStyle = rgba(P.key, 0.3); ctx.save(); ctx.translate(0, 3); ctx.fill(w.water); ctx.restore();
    ctx.fillStyle = lin(ctx, 0, POND.cy - POND.ry, 0, POND.cy + POND.ry, [[0, P.water[0]], [0.3, P.water[1]], [0.72, P.water[2]], [1, P.water[3]]]); ctx.fill(w.water);
  }
  // reflections, ripples and koi: the only part of the garden that is never still
  function water(ctx, t, still, rings) {
    const w = pond, tt = still ? 0 : t;
    ctx.save(); ctx.clip(w.water);
    ctx.fillStyle = lin(ctx, 0, POND.cy - POND.ry, 0, POND.cy - POND.ry + 16, [[0, rgba(P.key, 0.4)], [1, rgba(P.key, 0)]]); ctx.fillRect(POND.cx - POND.rx - 20, POND.cy - POND.ry - 4, POND.rx * 2 + 40, 20);
    const mxr = mX(0.538) + 70;                                                   // the summit, turned over in the water
    for (let i = 0; i < 10; i++) { const yy = POND.cy - 24 + i * 5.6, half = 66 - i * 6, a = 0.55 - i * 0.045; ctx.fillStyle = rgba(P.snow[3], a); ctx.beginPath(); ctx.ellipse(mxr + Math.sin(i * 1.7 + tt / 2300) * 3.5 + Math.sin(tt / 1900) * 2.5, yy, Math.max(4, half), 1.6, 0, 0, TAU); ctx.fill(); }
    ctx.lineCap = 'round'; ctx.strokeStyle = rgba(P.redDark, 0.46); ctx.lineWidth = 9; ctx.beginPath(); bridge.deck.forEach(([x, y], i) => { const ry = GRAVEL + (GRAVEL - y) * 0.72 + 12 + Math.sin(x / 13 + tt / 900) * 0.9; if (i) ctx.lineTo(x, ry); else ctx.moveTo(x, ry); }); ctx.stroke();
    ctx.strokeStyle = rgba(P.red, 0.22); ctx.lineWidth = 2.4; ctx.beginPath(); bridge.deck.forEach(([x, y], i) => { const ry = GRAVEL + (GRAVEL - y + 30) * 0.72 + 12 + Math.sin(x / 11 + tt / 800) * 1.2; if (i) ctx.lineTo(x, ry); else ctx.moveTo(x, ry); }); ctx.stroke();
    // koi, a little below the surface
    fx.koi.forEach((k) => {
      const a = tt / 9000 * k.sp + k.ph, x = POND.cx + Math.sin(a) * POND.rx * 0.62 + Math.sin(a * 2.3) * 22, y = POND.cy + 6 + Math.sin(a * 1.7 + 1) * POND.ry * 0.42;
      const dx = Math.cos(a) * POND.rx * 0.62 + Math.cos(a * 2.3) * 50, dy = Math.cos(a * 1.7 + 1) * POND.ry * 0.7, ang = Math.atan2(dy, dx), sway = Math.sin(tt / 260 * k.sp + k.ph) * 0.5;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(1, 0.62); ctx.globalAlpha = 0.62;
      ctx.fillStyle = P.koi[k.c]; ctx.beginPath(); ctx.moveTo(k.len * 0.5, 0); ctx.bezierCurveTo(k.len * 0.3, -k.len * 0.2, -k.len * 0.2, -k.len * 0.16, -k.len * 0.42, sway * 2); ctx.bezierCurveTo(-k.len * 0.2, k.len * 0.16, k.len * 0.3, k.len * 0.2, k.len * 0.5, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-k.len * 0.38, sway * 2); ctx.quadraticCurveTo(-k.len * 0.62, -k.len * 0.2 + sway * 7, -k.len * 0.78, -k.len * 0.14 + sway * 9); ctx.quadraticCurveTo(-k.len * 0.62, sway * 8, -k.len * 0.78, k.len * 0.14 + sway * 9); ctx.quadraticCurveTo(-k.len * 0.62, k.len * 0.2 + sway * 7, -k.len * 0.38, sway * 2); ctx.fill();
      if (k.c === 0) { ctx.fillStyle = P.koi[1]; ctx.beginPath(); ctx.ellipse(k.len * 0.12, -k.len * 0.02, k.len * 0.14, k.len * 0.09, 0.3, 0, TAU); ctx.fill(); }
      ctx.restore();
    });
    // where a stone went in: three rings, 240ms apart, widening at a steady pace and thinning out (one that only fades, without motion)
    if (rings) rings.forEach((q) => {
      for (let i = 0; i < (still ? 1 : 3); i++) { const u = still ? 0.3 : clamp(1 - q.life - i * 0.16, 0, 1); if (u <= 0) continue; const rx = q.w + 6 + u * 96; ctx.strokeStyle = rgba(P.waterLine, still ? q.life * 0.5 : (1 - u) * 0.62); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(q.x, q.y, rx, rx * 0.2, 0, 0, TAU); ctx.stroke(); }
    });
    if (sky.rain > 0.01 && !still) {                             // rain on the pond: small rings, each in a new place every time round
      ctx.strokeStyle = rgba(P.waterLine, 0.5 * sky.rain); ctx.lineWidth = 1;
      for (let i = 0; i < 9; i++) { const per = 900 + hash2(i, 1, 31) * 700, c = t / per + hash2(i, 2, 31), n = Math.floor(c), u = c - n, a = hash2(i, n, 32) * TAU, d = Math.sqrt(hash2(i, n, 33)) * 0.86, rr = 2 + u * 10; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.ellipse(POND.cx + Math.cos(a) * POND.rx * d, POND.cy + Math.sin(a) * POND.ry * d, rr, rr * 0.3, 0, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = rgba(P.waterLine, 0.3); ctx.lineWidth = 1.1;
    ctx.save(); ctx.translate(Math.sin(tt / 2600) * 4, 0); ctx.stroke(w.rip); ctx.restore();
    ctx.restore();
  }
  function paintRock(ctx, k) {
    ctx.fillStyle = rgba(P.key, 0.25); ctx.beginPath(); ctx.ellipse(k.x, k.y + k.ry * 0.46, k.rx * 1.05, k.ry * 0.3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = lin(ctx, k.x - k.rx, k.y - k.ry, k.x + k.rx * 0.4, k.y + k.ry, [[0, P.rockFace[1]], [1, P.rockFace[0]]]); ctx.fill(k.p);
    ctx.fillStyle = rgba(k.moss ? P.moss[2] : P.rockFace[2], k.moss ? 0.85 : 0.55); ctx.fill(k.top);
    const [rx0, rx1] = ew(k.x + k.rx, k.x - k.rx); ctx.lineWidth = 1.1; ctx.lineJoin = 'round'; ctx.strokeStyle = lin(ctx, rx0, k.y - k.ry, rx1, k.y + k.ry, [[0, rgba(P.rockRim, 0.6)], [0.3, rgba(P.rockRim, 0)], [0.5, rgba(P.key, 0.3)], [1, rgba(P.key, 0.7)]]); ctx.stroke(k.p);   // lit edge to the east, key line in the shade
  }

  function paintIsland(ctx, z) {
    const b = GRAVEL + 6;
    ctx.fillStyle = rgba(P.key, 0.26); ctx.beginPath(); ctx.ellipse(z.cx, b + 5, z.w / 2 + 22, 8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = lin(ctx, 0, z.top, 0, b + 8, [[0, P.moss[2]], [0.45, P.moss[1]], [1, P.moss[0]]]); ctx.fill(z.shape);
    ctx.save(); ctx.clip(z.shape);
    ctx.strokeStyle = rgba(P.moss[3], 0.5); ctx.lineWidth = 9; ctx.stroke(z.crest);
    ctx.fillStyle = rgba(P.moss[0], 0.55); ctx.fill(z.dots[0]); ctx.fillStyle = rgba(P.moss[2], 0.6); ctx.fill(z.dots[1]); ctx.fillStyle = rgba(P.moss[3], 0.55); ctx.fill(z.dots[2]);
    { const [x0, x1] = ew(z.cx - z.w / 2, z.cx + z.w / 2); ctx.fillStyle = lin(ctx, x0, 0, x1, 0, [[0, rgba(P.key, 0.3)], [0.45, rgba(P.key, 0)], [1, rgba(P.rockRim, 0.12)]]); ctx.fillRect(z.cx - z.w, z.top - 4, z.w * 2, b - z.top + 30); }
    ctx.restore();
    ctx.strokeStyle = P.moss[3]; ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.stroke(z.fringe);
    ctx.fillStyle = P.rockFace[1]; ctx.fill(z.rock); ctx.fillStyle = rgba(P.rockFace[2], 0.6); ctx.fill(z.rockTop); key(ctx, z.rock, 0.9, 0.5);
    ctx.strokeStyle = P.moss[2]; ctx.lineWidth = 1.3; ctx.stroke(z.tufts);
  }

  function paintBridge(ctx) {
    const g = bridge;
    ctx.fillStyle = P.baseStone; ctx.fill(g.abut); key(ctx, g.abut, 0.8, 0.45);
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    ctx.strokeStyle = P.red; ctx.lineWidth = 3.8; ctx.stroke(g.railMid);
    ctx.fillStyle = P.red; ctx.fill(g.posts); ctx.fillStyle = rgba(P.redLit, 0.85); ctx.fill(g.postLit);
    ctx.strokeStyle = P.red; ctx.lineWidth = 6; ctx.stroke(g.railTop);
    ctx.save(); ctx.translate(0, -1.9); ctx.strokeStyle = P.redLit; ctx.lineWidth = 1.7; ctx.stroke(g.railTop); ctx.restore();
    ctx.save(); ctx.translate(0, 2.6); ctx.strokeStyle = rgba(P.redDark, 0.9); ctx.lineWidth = 1.2; ctx.stroke(g.railTop); ctx.restore();
    ctx.fillStyle = P.fitting; ctx.fill(g.caps);
    ctx.fillStyle = rgba(P.key, 0.5); ctx.fill(g.soffit);
    ctx.fillStyle = P.redDark; ctx.fill(g.beams);
    ctx.fillStyle = P.red; ctx.fill(g.fascia);
    ctx.fillStyle = P.redLit; ctx.fill(g.fasciaTop);
    ctx.fillStyle = P.redDark; ctx.fill(g.fasciaLow);
    ctx.fillStyle = P.fitting; ctx.fill(g.straps);
    ctx.fillStyle = P.red; ctx.fill(g.newel); ctx.fillStyle = rgba(P.redLit, 0.85); ctx.fill(g.newelLit);
    ctx.fillStyle = P.bronze; ctx.fill(g.giboshi);
    key(ctx, g.fascia, 0.9, 0.5); key(ctx, g.newel, 0.9, 0.5); key(ctx, g.giboshi, 0.8, 0.5);
  }

  // ---------- the visitors' stones ----------
  // no two alike: its form and outline, its rock, and a shade of that rock of its own
  function makeStone(w, h, seed) {
    const hull = hullOf(stoneLocal(w, h, seed)), [cx, cy] = centroidOf(hull), kind = kindOf(seed), r = rng(seed * 31 + 7);
    const tint = r() < 0.5 ? '#cdb79b' : '#9fb4c6', warm = r() * 0.1, shade = (r() - 0.5) * 0.12, tone = (c) => { const m = mixc(c, tint, warm); return shade > 0 ? mixc(m, '#ffffff', shade) : mixc(m, '#000000', -shade); };
    return { w, h, seed, kind, form: formOf(seed).n, a: tone(kind.a), b: tone(kind.b), pts: hull.map(([x, y]) => [x - cx, y - cy]) };
  }
  // st: { pts (local outline), w, h, kind, seed, name, x, y, angle, floor (y of the lowest point) }
  function drawStone(ctx, st, o = {}) {
    const { w, h, kind } = st, R = Math.max(w, h) / 2;
    if (!st.path) { st.path = new Path2D(); spline(st.path, st.pts, true); }
    if (st.floor != null && !o.noShadow && !o.nameOnly) { ctx.fillStyle = rad(ctx, st.x, st.floor, 0, w * 0.56, [[0, rgba(P.key, 0.5)], [0.6, rgba(P.key, 0.22)], [1, rgba(P.key, 0)]]); ctx.save(); ctx.translate(st.x, st.floor); ctx.scale(1, 0.13); ctx.translate(-st.x, -st.floor); ctx.fillRect(st.x - w, st.floor - w, w * 2, w * 2); ctx.restore(); }
    ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(st.angle || 0); if (o.scale) ctx.scale(o.scale, o.scale); if (o.alpha != null) ctx.globalAlpha = o.alpha;
    const ca = Math.cos(-(st.angle || 0)), sa = Math.sin(-(st.angle || 0)), lx = P.light[0] * ca - P.light[1] * sa, ly = P.light[0] * sa + P.light[1] * ca;
    if (!o.nameOnly) {
    const ca0 = st.a || kind.a, cb0 = st.b || kind.b;
    ctx.fillStyle = lin(ctx, lx * R * 0.9, ly * h * 0.62, -lx * R * 0.9, -ly * h * 0.62, [[0, mixc(ca0, '#ffffff', 0.2)], [0.45, ca0], [1, cb0]]); ctx.fill(st.path);
    const pat = pattern(ctx, texSpeck); if (pat.setTransform) pat.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, (st.seed % 97) * 3, (st.seed % 53) * 5]));
    const al = ctx.globalAlpha; ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = al * 0.75 * kind.fleck; ctx.fillStyle = pat; ctx.fill(st.path); ctx.globalAlpha = al; ctx.globalCompositeOperation = 'source-over';
    const rock = ROCKS[kind.n];
    if (rock) { ctx.save(); ctx.clip(st.path); ctx.lineCap = 'round'; rock.draw(ctx, st.rock || (st.rock = rock.make(rng(st.seed * 173 + 11), w, h)), st, P); ctx.restore(); }
    const mk = st.marks || (st.marks = marksOf(st));
    if (mk.veins.length || mk.beds.length || mk.pocks.length || mk.lichen.length || mk.wet != null) {
      ctx.save(); ctx.clip(st.path); ctx.lineCap = 'round';
      mk.beds.forEach((q) => { ctx.strokeStyle = kind.dark ? 'rgba(236,232,222,0.13)' : 'rgba(36,46,48,0.15)'; ctx.lineWidth = q.wd; ctx.beginPath(); ctx.moveTo(-w, q.y - q.bend); ctx.quadraticCurveTo(0, q.y + q.bend, w, q.y - q.bend * 0.6); ctx.stroke(); });
      if (mk.wet != null) { ctx.fillStyle = lin(ctx, 0, mk.wet - 2.5, 0, mk.wet + 2.5, [[0, rgba(P.key, 0)], [1, rgba(P.key, 0.17)]]); ctx.fillRect(-w, mk.wet - 2.5, w * 2, h); }
      mk.veins.forEach((v) => { ctx.strokeStyle = `rgba(236,232,222,${v.al})`; ctx.lineWidth = v.wd; ctx.beginPath(); ctx.moveTo(v.p[0], v.p[1]); ctx.bezierCurveTo(v.p[2], v.p[3], v.p[4], v.p[5], v.p[6], v.p[7]); ctx.stroke(); });
      mk.pocks.forEach(([x, y, q]) => { ctx.fillStyle = rgba(P.key, 0.3); ctx.beginPath(); ctx.ellipse(x, y, q, q * 0.7, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.ellipse(x, y + 0.5, q, q * 0.7, 0, 0.2, Math.PI - 0.2); ctx.stroke(); });
      if (mk.lichen.length) { ctx.fillStyle = rgba(mixc(P.moss[3], P.stoneLit, 0.6), 0.34); mk.lichen.forEach(([x, y, q, a]) => { for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(x + Math.cos(a + i * 1.9) * q * 0.7, y + Math.sin(a + i * 1.9) * q * 0.4, q * (0.3 + (i % 3) * 0.14), q * (0.2 + (i % 2) * 0.12), a + i, 0, TAU); ctx.fill(); } }); }
      ctx.restore();
    }
    if (st.name) {
      fitName(ctx, st, o.font || '700 20px "Shippori Mincho", serif');
      const rx = st.tw / 2 + 7, ry = st.ts * 0.72, mid = mixc(ca0, cb0, 0.4);
      ctx.save(); ctx.clip(st.path); ctx.translate(st.tx, 1); ctx.scale(1, ry / rx);
      ctx.fillStyle = rad(ctx, 0, 0, rx * 0.3, rx, [[0, rgba(mid, 0.66)], [0.6, rgba(mid, 0.4)], [1, rgba(mid, 0)]]); ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore();
    }
    ctx.fillStyle = rad(ctx, lx * w * 0.16, ly * h * 0.3, R * 0.25, R * 1.1, [[0, rgba(P.key, 0)], [0.72, rgba(P.key, 0.1)], [1, rgba(P.key, 0.42)]]); ctx.fill(st.path);
    ctx.fillStyle = lin(ctx, lx * R * 0.3, ly * h * 0.52, lx * R * 0.1, ly * h * 0.12, [[0, 'rgba(255,255,255,0.24)'], [1, 'rgba(255,255,255,0)']]); ctx.fill(st.path);
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = P.ambient; ctx.fill(st.path); ctx.globalCompositeOperation = 'source-over';
    ctx.lineWidth = 1.3; ctx.lineJoin = 'round'; ctx.strokeStyle = lin(ctx, lx * R, ly * h * 0.6, -lx * R, -ly * h * 0.6, [[0, rgba(P.stoneRim, 0.75)], [0.34, rgba(P.stoneRim, 0)], [0.5, rgba(P.key, 0.25)], [1, rgba(P.key, 0.75)]]); ctx.stroke(st.path);
    }
    if (st.name && o.name !== false) {
      const font = o.font || '700 20px "Shippori Mincho", serif';
      fitName(ctx, st, font);
      ctx.font = st.fit; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const a = Math.atan2(Math.sin(st.angle || 0), Math.cos(st.angle || 0)), over = Math.abs(a) > Math.PI / 2, tx = over ? -st.tx : st.tx; if (over) ctx.rotate(Math.PI);
      // cut into the stone: dark on a pale stone, pale on a dark one; by moonlight every stone is dark
      const pale = kind.dark ? 1 : cut == null ? +(K >= CUT.at) : cut, al2 = ctx.globalAlpha;
      if (pale < 1) { ctx.globalAlpha = al2 * (1 - pale); ctx.fillStyle = 'rgba(255,252,240,0.36)'; ctx.fillText(st.label, tx + 0.5, 1.9); ctx.fillStyle = 'rgba(16,25,28,0.92)'; ctx.fillText(st.label, tx, 1); }
      if (pale > 0) { ctx.globalAlpha = al2 * pale; ctx.fillStyle = 'rgba(4,10,12,0.5)'; ctx.fillText(st.label, tx + 0.5, 1.9); ctx.fillStyle = 'rgba(238,238,228,0.92)'; ctx.fillText(st.label, tx, 1); }
      ctx.globalAlpha = al2;
    }
    ctx.restore();
  }

  // The cut on a pale stone turns from dark to pale as night comes. Half way, neither reads, so it does not follow the
  // light: it waits until the stone is dark enough for a pale cut to read as well as the dark one, then turns quickly.
  const CUT = { at: 0.62, slack: 0.02, ms: 120 };
  let cut = null, cutWant = 0, cutT = 0;
  function ink(t, still) {                                      // once a frame, before any name is drawn
    if (K > CUT.at + CUT.slack) cutWant = 1; else if (K < CUT.at - CUT.slack) cutWant = 0;
    if (cut == null || still) { cut = cutWant = +(K >= CUT.at); cutT = t; return; }
    const d = clamp(t - cutT, 0, 50) / CUT.ms; cutT = t; cut += clamp(cutWant - cut, -d, d);
  }

  // ---------- the planes, back to front ----------
  // Each paints in whatever transform the caller has set. Far and mid are the borrowed scenery beyond the wall; they
  // drift more slowly than the garden when the view moves. Near is the garden itself, split around the water's surface.
  // What the breeze moves has sheets of its own, laid down in thin rows so each can bend: sway says how (foot: where it
  // is rooted, reach: its height, top: how far the top travels in garden units, beat: one rock to and fro in ms,
  // lag: how far the top trails the foot, at: where in its beat it starts).
  const PLANES = {
    far: { f: 0.22, y0: -60, y1: 720 }, mid: { f: 0.55, y0: 230, y1: 760 }, nearA: { f: 1, y0: -60, y1: H + 4 },
    bambooA: { f: 1, x0: -90, x1: 400, y0: -60, y1: 716, sway: { foot: 700, reach: 660, top: 15, beat: 2500, lag: 1.5, at: 0 } },
    bambooB: { f: 1, x0: -90, x1: 400, y0: -60, y1: 716, sway: { foot: 700, reach: 660, top: 13, beat: 2900, lag: 1.3, at: 1.9 } },
    bambooC: { f: 1, x0: -90, x1: 400, y0: -60, y1: 716, sway: { foot: 708, reach: 740, top: 11, beat: 3300, lag: 1.2, at: 0.7 } },
    bambooD: { f: 1, x0: -90, x1: 400, y0: -60, y1: 716, sway: { foot: 708, reach: 740, top: 12, beat: 2700, lag: 1.4, at: 3.1 } },
    pine: { f: 1, x0: 1310, x1: 1690, y0: 300, y1: 740, sway: { foot: 726, reach: 380, top: 5.5, beat: 3900, lag: 0.8, at: 1.2 } },
    nearB: { f: 1, y0: 300, y1: H + 4 },
  };
  const SWAYS = ['bambooA', 'bambooB', 'bambooC', 'bambooD', 'pine'];
  function far(ctx) {
    paintSky(ctx); paintMountain(ctx);
    mistBand(ctx, 400, 512, Math.min(1, P.mistA * 1.5));       // the mountain stands in a sea of mist
    ctx.fillStyle = P.hills[0]; ctx.fill(hills[0]); mistBand(ctx, 476, 572, P.mistA * 0.75);
  }
  function mid(ctx) {
    ctx.fillStyle = P.hills[1]; ctx.fill(hills[1]); mistBand(ctx, 506, 600, P.mistA * 0.7);
    ctx.fillStyle = P.hills[2]; ctx.fill(hills[2]); mistBand(ctx, 546, 614, P.mistA * 0.55);
    paintTrees(ctx); mistBand(ctx, 572, 642, P.mistA * 0.6);
  }
  function nearA(ctx) { paintWall(ctx); paintGround(ctx); paintTea(ctx); paintPondBase(ctx); }   // the still part of the garden behind the water's surface
  // the bamboo further back is a little lost in the morning haze
  const hz = (c) => mixc(c, P.mist, 0.26);
  const farTones = () => ({ culm: hz(P.culm[0]), dark: hz(P.culmNode), lit: hz(P.culm[1]), node: hz(P.culmNode), leaf: [hz(P.leaf[0]), hz(P.leaf[1])] });
  const nearTones = () => ({ culm: P.culm[1], dark: P.culm[0], lit: P.culm[2], node: P.culmNode, leaf: P.leaf });
  const swayers = {
    bambooA: (ctx) => paintBamboo(ctx, bamboo.far[0], farTones()), bambooB: (ctx) => paintBamboo(ctx, bamboo.far[1], farTones()),
    bambooC: (ctx) => paintBamboo(ctx, bamboo.near[0], nearTones()), bambooD: (ctx) => paintBamboo(ctx, bamboo.near[1], nearTones()),
    pine: (ctx) => paintPine(ctx),
  };
  function nearB(ctx) {                                        // what stands in front of the bamboo, and in or over the water, up to the stones
    ctx.strokeStyle = P.moss[2]; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.stroke(bamboo.grass);
    paintLantern(ctx);
    pond.pads.forEach((p) => { ctx.fillStyle = P.moss[2]; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.36, 0, p.a + 0.5, p.a + TAU - 0.1); ctx.lineTo(p.x, p.y); ctx.fill(); ctx.fillStyle = rgba(P.moss[3], 0.7); ctx.beginPath(); ctx.ellipse(p.x + 1, p.y - 0.6, p.r * 0.6, p.r * 0.2, 0, 0, TAU); ctx.fill(); });
    pond.rocks.forEach((k) => paintRock(ctx, k));
    islands.forEach((z) => paintIsland(ctx, z));
    paintBridge(ctx);
  }
  // ---------- the air: a breeze that comes and goes, what it moves and what it carries ----------
  const gust = (t) => clamp(0.52 + 0.3 * Math.sin(t / 3700) + 0.2 * Math.sin(t / 1430 + 1.7) + 0.12 * Math.sin(t / 610 + 0.6), 0.12, 1);
  // how far a swaying thing stands off its drawing at height y: it leans with the wind and rocks about that lean, the top after the foot
  function swayAt(key, y, t) { const s = PLANES[key].sway, u = clamp((s.foot - y) / s.reach, 0, 1.15); return s.top * u ** 1.8 * gust(t - u * 300) * (0.4 + 0.6 * Math.sin((t / s.beat) * TAU - u * s.lag + s.at)); }
  function reeds(ctx, t, still) {                              // at the water's edge, bending from the root
    const g = still ? 0 : gust(t), stem = new Path2D(), tips = new Path2D();
    pond.stems.forEach((q) => { const sw = g * q.l * (0.06 + 0.1 * Math.sin(t / 880 + q.bx * 0.07)), tx = q.bx + q.lean + sw, ty = q.y - q.l; stem.moveTo(q.bx, q.by); stem.quadraticCurveTo(q.bx + q.lean * 0.2 + sw * 0.25, q.y - q.l * 0.6, tx, ty); if (q.tip) { tips.moveTo(tx, ty); tips.lineTo(tx + q.lean * 0.12 + sw * 0.2, ty - 7); } });
    ctx.lineCap = 'round'; ctx.strokeStyle = P.moss[1]; ctx.lineWidth = 1.5; ctx.stroke(stem); ctx.strokeStyle = P.trunkLit; ctx.lineWidth = 2.2; ctx.stroke(tips);
  }
  // Bamboo leaves let go one by one and cross the garden on the breeze; one that comes down on the pond floats, the rest
  // lie a while on the gravel. Each of six has a round of its own, about half a minute; where it is comes straight
  // from the clock, so nothing is stored and a skipped frame loses nothing.
  function leaves(ctx, t, still) {
    if (still) return;
    const tones = [P.leaf[2], mixc(P.leaf[2], '#cdb968', 0.55), mixc(P.leaf[1], '#b7a05a', 0.42)];
    for (let i = 0; i < 6; i++) {
      const per = 21000 + hash2(i, 1, 51) * 14000, c = t / per + hash2(i, 2, 51), n = Math.floor(c), u = c - n, h = (k) => hash2(i * 31 + k, n, 52);
      const fly = 0.5 + h(1) * 0.12, lie = fly + 0.3; if (u > lie) continue;                                   // in the air, then lying, then gone until its next round
      const x0 = 20 + h(2) * 250, y0 = 110 + h(3) * 400, land = 778 + h(4) * 104, reach = 420 + h(5) * 900, ph = h(6) * TAU, sz = 11 + h(7) * 6, v = Math.min(1, u / fly), down = v >= 1;
      let x = x0 + reach * (v + 0.05 * Math.sin(v * 9 + ph)), y = y0 + (land - y0) * (v * 0.8 + 0.2 * v * v) + (down ? 0 : Math.sin(v * 21 + ph) * 7 * (1 - v));
      if (x > W + 40) continue;
      const wet = down && ((x - POND.cx) / (POND.rx * 0.9)) ** 2 + ((y - POND.cy) / (POND.ry * 0.8)) ** 2 < 1; if (wet) x += ((u - fly) * per) / 1000 * 4;
      const a = Math.min(1, (u * per) / 350, ((lie - u) * per) / 1400), face = down ? 0.42 : 0.42 + 0.58 * Math.abs(Math.cos(t / 250 + ph)), rot = down ? Math.sin(ph * 7) * 1.1 : Math.sin(t / 360 + ph) * 1.1;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, face); ctx.globalAlpha = a * 0.92;
      if (down && !wet) { ctx.fillStyle = rgba(P.key, 0.28); ctx.beginPath(); ctx.ellipse(0, 2.2, sz * 0.5, sz * 0.12, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = tones[Math.floor(h(8) * 3)]; ctx.beginPath(); ctx.moveTo(-sz / 2, 0); ctx.quadraticCurveTo(-sz * 0.1, -sz * 0.2, sz / 2, 0); ctx.quadraticCurveTo(-sz * 0.1, sz * 0.2, -sz / 2, 0); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  // light rain or light snow, drawn across the frame itself (w × h in its own pixels) in two depths: 'back' falls beyond
  // the garden wall, 'front' before everything. Each drop's place comes straight from the clock, so nothing is stored.
  const sky = { rain: 0, snow: 0 };
  const setWeather = (rain, snow) => { sky.rain = clamp(rain, 0, 1); sky.snow = clamp(snow, 0, 1); };
  function precip(ctx, depth, t, w, h) {
    const back = depth === 'back', g = gust(t), sc = Math.max(0.75, Math.min(w, h) / 620);
    if (sky.rain > 0.01) {
      const n = Math.round((back ? 120 : 70) * sky.rain * Math.max(1, (w * h) / 420000) ** 0.6), len = (back ? 18 : 32) * sc, slant = 0.12 + 0.16 * g, fall = back ? 1150 : 760;
      ctx.strokeStyle = rgba(P.waterLine, (back ? 0.26 : 0.4) * Math.min(1, sky.rain * 1.4)); ctx.lineWidth = back ? 0.8 : 1.1; ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < n; i++) { const sp = 0.8 + hash2(i, 3, back ? 5 : 6) * 0.45, v = (hash2(i, 2, back ? 5 : 6) + (t / fall) * sp) % 1, y = v * (h + len * 2) - len, x = ((hash2(i, 1, back ? 5 : 6) * 1.25 - 0.2) * w + y * slant); ctx.moveTo(x, y); ctx.lineTo(x + len * slant, y + len); }
      ctx.stroke();
    }
    if (sky.snow > 0.01) {
      const n = Math.round((back ? 96 : 56) * sky.snow * Math.max(1, (w * h) / 420000) ** 0.6), fall = back ? 15500 : 8200;
      ctx.fillStyle = rgba(mixc(P.snow[4], '#ffffff', 0.5), (back ? 0.62 : 0.92) * Math.min(1, sky.snow * 1.4)); ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const s0 = back ? 7 : 8, sp = 0.7 + hash2(i, 3, s0) * 0.6, v = (hash2(i, 2, s0) + (t / fall) * sp) % 1, y = v * (h + 12) - 6, ph = hash2(i, 4, s0) * TAU;
        // straight down, all but: a slow steady drift and the faintest waver
        const x = ((((hash2(i, 1, s0) + t / (back ? 140000 : 90000)) % 1) * 1.2 - 0.1) * w) + Math.sin(t / (2600 + 1400 * hash2(i, 5, s0)) + ph) * (back ? 2 : 3.5) * sc, rr = (back ? 0.8 + hash2(i, 6, s0) * 0.7 : 1.3 + hash2(i, 6, s0) * 1.5) * sc;
        ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, TAU);
      }
      ctx.fill();
    }
  }
  // falling weather hides what is far off: a thin veil, laid over the distance before the garden is drawn
  function veil(ctx, w, h, share) { const a = (sky.rain * 0.13 + sky.snow * 0.1) * share; if (a > 0.004) { ctx.fillStyle = rgba(P.mist, a); ctx.fillRect(0, 0, w, h); } }

  // low mist, drifting over the ground and the water but behind the stones, so it never lies across a name
  function mist(ctx, t, still) {
    const tt = still ? 0 : t;
    [[0, 706, 620, 0.2, 61000], [1, 742, 760, 0.14, 83000]].forEach(([i, y, w, a, per]) => { const x = ((tt / per + i * 0.47) % 1) * (W + w * 2) - w; ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.07); ctx.fillStyle = rad(ctx, 0, 0, 0, w, [[0, rgba(P.mist, a * (0.5 + P.mistA))], [1, rgba(P.mist, 0)]]); ctx.fillRect(-w, -w, w * 2, w * 2); ctx.restore(); });
  }
  // lamplight and fireflies: drawn over the stones, every frame
  function fxNear(ctx, t, still) {
    const tt = still ? 0 : t, flick = still ? 1 : 0.9 + 0.1 * Math.sin(tt / 240) * Math.sin(tt / 530), breathe = still ? 1 : 0.95 + 0.05 * Math.sin(tt / 1700);
    const halo = (x, y, r, a) => { ctx.fillStyle = rad(ctx, x, y, 2, r, [[0, rgba(P.glow, a * P.glowA)], [0.4, rgba(P.glow, a * 0.3 * P.glowA)], [1, rgba(P.glow, 0)]]); ctx.fillRect(x - r, y - r, r * 2, r * 2); };
    ctx.globalCompositeOperation = 'lighter';
    halo(LAN.x, LAN.base - 136, 140, 0.34 * flick); halo(TEA.x, tea.floor - 44, 270, 0.15 * breathe); halo(tea.mcx, tea.mcy, 70, 0.14 * breathe);
    ctx.globalCompositeOperation = 'source-over';
    if (P.fireflies * (1 - Math.max(sky.rain, sky.snow)) > 0.02) fx.flies.forEach((f) => { const x = f.x + Math.sin(tt / 2600 * f.sp + f.ph) * 46, y = f.y + Math.sin(tt / 1900 * f.sp + f.ph * 2) * 20, a = (still ? 0.5 : 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(tt / 900 + f.ph))) * P.fireflies; ctx.fillStyle = rad(ctx, x, y, 0, 11, [[0, `rgba(232,240,170,${a})`], [0.3, `rgba(226,238,170,${a * 0.35})`], [1, 'rgba(226,238,170,0)']]); ctx.fillRect(x - 11, y - 11, 22, 22); });
  }
  // a flight of birds crossing the mountain (drawn in the far plane); returns true while they are in the air
  function birds(ctx, t) {
    if (fx.birdT0 == null || P.birds < 0.02) return false;
    const u = (t - fx.birdT0) / 16000; if (u > 1) { fx.birdT0 = null; return false; } if (u <= 0) return true;
    ctx.strokeStyle = rgba(P.key, 0.62 * P.birds * Math.sin(Math.PI * u) ** 0.4); ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const bx = lerp(1320, 180, u), byy = 250 - Math.sin(u * Math.PI) * 60;
    fx.birds.forEach((b) => { const x = bx + b.dx, y = byy + b.dy, fl = Math.sin(t / 150 + b.ph) * 3.2 * b.s, sz = 6 * b.s; ctx.beginPath(); ctx.moveTo(x - sz, y - fl); ctx.quadraticCurveTo(x - sz * 0.4, y - fl * 0.2 - 1.5, x, y); ctx.quadraticCurveTo(x + sz * 0.4, y - fl * 0.2 - 1.5, x + sz, y - fl); ctx.stroke(); });
    return true;
  }

  return { get P() { return P; }, get night() { return K; }, get look() { return cur; }, setLight, setNight, prepare, W, H, GRAVEL, POND, islands, archY, islandVerts, PLANES, SWAYS, far, mid, nearA, nearB, ...swayers, moons, water, mist, fxNear, ink, CUT, birds, releaseBirds, gust, swayAt, reeds, leaves, setWeather, precip, veil, get weather() { return sky; }, grain: texGrain, makeStone, drawStone, formOf, kindOf, util: { rng, rgba, mixc, lum, clamp, lerp, smooth, spline } };
}

return { create, LOOKS, STONES, FORMS, formOf, kindOf, stoneLocal };
})();
