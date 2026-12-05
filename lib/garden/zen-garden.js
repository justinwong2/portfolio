// @ts-nocheck
import { ZenScene } from './zen-scene';

/* Zen garden guestbook.
   mountZenGarden(root, { Matter, onPlaced, onMoved, onRemoved }) wires up one .zg block; all lookups are scoped to root.
   onPlaced(stone) is called once a visitor's stone has settled, so the page can save it; it resolves to what the
   page needs to change that stone later ({ id, token }), or null if it could not be saved.
   Until the page is reloaded the visitor can move their stone or take it back: onMoved({ id, token, x, y, angle })
   and onRemoved({ id, token }) resolve to '' when the change is saved, or to a sentence saying why it was not.
   zen-scene.js paints the scenery; this file is the stones, their physics and the controls. */
export function mountZenGarden(root, { Matter, onPlaced, onMoved, onRemoved } = {}) {
const $ = (s) => root.querySelector(s);
const garden = $('.zg-garden'), canvas = garden.querySelector('canvas'), ctx = canvas.getContext('2d');
const statusEl = $('.zg-status'), hintEl = $('.zg-hint'), bubble = $('.zg-bubble'), list = $('.zg-list'), makeBtn = $('.zg-make'), countEl = $('.zg-count');
const autoBtn = $('.zg-auto'), redoBtn = $('.zg-redo'), turnGrp = $('.zg-turn'), lightBtn = $('.zg-light'), nameIn = $('.zg-name'), noteIn = $('.zg-message');
const zoomIn = $('.zg-zoomin'), zoomOut = $('.zg-zoomout'), zoomReset = $('.zg-zoomreset'), skyBtn = $('.zg-sky');
const mineRow = $('.zg-mine'), moveBtn = $('.zg-move'), removeBtn = $('.zg-remove');
const M = Matter, reduce = matchMedia('(prefers-reduced-motion: reduce)'), touchy = matchMedia('(hover: none)').matches;
const scene = ZenScene.create(), { W, H, GRAVEL, POND, islands, archY } = scene, { clamp, lerp, rgba } = scene.util;
const FONT = '700 20px "Shippori Mincho", serif', STEP = 1000 / 60;

// ---------- motion, in one place (times in ms) ----------
// Calm and physical: things ease, nothing overshoots, and a stone only bounces as much as stone does.
const bez = (x1, y1, x2, y2) => { const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by; return (x) => { let t = x; for (let i = 0; i < 6; i++) { const f = ((ax * t + bx) * t + cx) * t - x, d = (3 * ax * t + 2 * bx) * t + cx; if (Math.abs(f) < 1e-5 || !d) break; t -= f / d; } return ((ay * t + by) * t + cy) * t; }; };
const EASE = bez(0.4, 0, 0.2, 1);                              // the page's own curve: something already here, moving
const OUT = bez(0.32, 0.72, 0, 1);                             // arriving
const SOFT = bez(0.25, 0.1, 0.25, 1);                          // light and colour
const ARRIVE = { ms: 420, from: 0.94, drop: 14 };              // a new stone is handed down into view            (slow out)
const BREATHE = { rise: 2.2, period: 3900 };                   // then rises and falls a little: "pick me up"     (secondary action)
const LIFT = { scale: 0.03, ms: 70 };                          // comes up in the hand the moment it is pressed   (anticipation)
const LEAN = { per: 0.012, max: 0.09, ms: 90 };                // trails the hand when carried fast               (follow-through)
const LAND = { wide: 0.035, flat: 0.05, ms: 110, dust: 760 };  // gives a little as it lands, and raises dust     (squash and stretch)
const SETTLE = 650;                                            // how long it must lie still before the garden takes it
// Timeline once it has lain still:   0 a ring leaves the stone, the count goes up · 500 birds rise from the fir line
const TAKE = { ring: 640, grow: 0.14, birds: 500 };
const GLIDE = { ms: 620, arc: 34, above: 26 };                 // "Place it for me": carried over in an arc, set down (arcs)
const FOLLOW = 45;                                             // the stone in hand closes a sudden gap (up over a stack, down off it, a key press) in a few frames, never in one
// Timeline in the pond:   0 droplets jump, the first ring leaves · 0–520 the stone goes under · 240, 480 two more rings · 1100 a new try
const SINK = { under: 520, rings: 1500, back: 1100, drops: 420 };
const LIGHT = { ms: 2200, hurry: 420, next: 800 };             // one light into the next; a second press hurries it and lines up another
const CAM = { zoom: 0.09, reset: 0.12, coast: 0.26, carry: 220 }; // camera time constants (s); how long a flick keeps travelling (ms)
const GREET = { wait: 900, stay: 4200 };                       // once the garden is in view, the host's note opens by itself, once   (staging)
// a light tap in the hand as a stone lands, on phones that can
const buzz = (ms) => { if (!reduce.matches && navigator.vibrate) try { navigator.vibrate(ms); } catch (err) { /* not allowed here */ } };
const setStatus = (t) => { statusEl.textContent = t; };
const READ = touchy ? 'Tap a stone to read its note.' : 'Hover a stone to read its note.';
$('.zg-tip').textContent = touchy ? 'Pinch to zoom · drag to look around' : 'Ctrl + scroll to zoom · drag to look around';
hintEl.replaceChildren(...['Balance it on a stack, the moss, the gravel or the bridge.', ' ', touchy ? 'The two arrows in the corner turn it.' : 'Q and E turn it, the arrow keys move it, Space lets go.'].map((t) => { if (t === ' ') return t; const s = document.createElement('span'); s.textContent = t; return s; }));   // one sentence to a line
// with a stone in hand the form gives its place to the ways of placing it (and the garden's description gains how)
let mine = null;                                               // the visitor's own stone that "Move" and "Remove" act on: the last one placed or tapped
const showMine = (hide) => { if (mineRow) mineRow.hidden = hide || !mine; };
const placing = (on) => { root.classList.toggle('is-placing', on); turnGrp.hidden = !on; canvas.setAttribute('aria-describedby', on ? 'zg-status zg-hint' : 'zg-status'); showMine(on); };
placing(false);

// ---------- physics world (side view; y grows downward, the gravel line is GRAVEL) ----------
// Matter overwrites a body's stored mass if setStatic(true) runs twice, so only toggle on real changes.
const setStatic = (b, v) => { if (b.isStatic !== v) M.Body.setStatic(b, v); };
const STONE = { friction: 0.92, frictionStatic: 1.25, restitution: 0.04, frictionAir: 0.03, slop: 0.08 };
let engine = null;
const fixed = [];                                              // everything a stone can rest on
if (M) {
  const { Engine, Bodies, Body, Composite, Events } = M, solid = { isStatic: true, friction: 0.95, frictionStatic: 1.3 };
  engine = Engine.create({ gravity: { x: 0, y: 0.9 }, positionIterations: 10, velocityIterations: 8 });
  // gravel on both sides of the pond (no floor over the water)
  fixed.push(Bodies.rectangle((-400 + POND.x0) / 2, GRAVEL + 40, POND.x0 + 400, 80, solid), Bodies.rectangle((POND.x1 + W + 400) / 2, GRAVEL + 40, W + 400 - POND.x1, 80, solid));
  for (let x = POND.x0; x < POND.x1; x += 23) {                // arched bridge deck
    const a = { x, y: archY(x) }, b = { x: x + 23, y: archY(x + 23) }, seg = Bodies.rectangle((a.x + b.x) / 2, (a.y + b.y) / 2 + 6, 25, 12, solid);
    Body.setAngle(seg, Math.atan2(b.y - a.y, b.x - a.x)); fixed.push(seg);
  }
  islands.forEach((z) => {                                     // the two moss islands
    const b = Bodies.fromVertices(z.cx, z.top, [scene.islandVerts(z).map(([x, y]) => ({ x, y }))], solid);
    Body.setPosition(b, { x: z.cx, y: b.position.y + (z.top - b.bounds.min.y) }); fixed.push(b);
  });
  Composite.add(engine.world, fixed);
  Events.on(engine, 'collisionStart', (e) => {                 // a landing: dust, and the stone gives a little
    if (!active || state !== 'falling') return;
    e.pairs.forEach((p) => { if (p.bodyA !== active.body && p.bodyB !== active.body) return; const sp = active.body.speed; if (sp < 1.4) return; const at = p.collision.supports[0] || active.body.position; land(at.x, at.y, sp); });
  });
}

// ---------- stones ----------
const stones = [];
const floorOf = (st) => { const c = Math.cos(st.angle), s = Math.sin(st.angle); let m = -1e9; for (const [x, y] of st.pts) m = Math.max(m, st.y + x * s + y * c); return m; };
const topOf = (st) => { const c = Math.cos(st.angle), s = Math.sin(st.angle); let m = 1e9; for (const [x, y] of st.pts) m = Math.min(m, st.y + x * s + y * c); return m; };
function addStone(d, own = false) {
  const st = Object.assign(scene.makeStone(d.w, d.h, d.seed), { name: d.name, note: d.note, date: d.date, own, x: d.x, y: d.y, angle: d.angle });
  st.floor = floorOf(st);
  if (M) { st.body = M.Bodies.fromVertices(d.x, d.y, [st.pts.map(([x, y]) => ({ x, y }))], { ...STONE, isStatic: !own }); M.Body.setAngle(st.body, d.angle); M.Composite.add(engine.world, st.body); }
  stones.push(st); return st;
}
const sync = (st) => { st.x = st.body.position.x; st.y = st.body.position.y; st.angle = st.body.angle; st.floor = floorOf(st); };
// the notes are in the page as a plain list; each carries where its stone rests: x, y, angle, width, height, seed
list.querySelectorAll('li[data-stone]').forEach((li) => { const [x, y, angle, w, h, seed] = li.dataset.stone.split(',').map(Number); addStone({ name: li.querySelector('b').textContent, note: li.querySelector('q').textContent, date: li.dataset.date || '', x, y, angle, w, h, seed }); });
let total = stones.length;
const countText = (n) => (n ? `${n} ${n === 1 ? 'stone' : 'stones'} in the garden` : 'No stones yet');
const restText = () => (total ? READ : 'Yours can be the first.');   // what the status line says when nothing is going on
countEl.textContent = countText(total); setStatus(restText()); root.querySelector('details').hidden = !total;
const listNote = (s) => { const li = document.createElement('li'), b = document.createElement('b'), q = document.createElement('q'); b.textContent = s.name; q.textContent = s.note; li.append(b, ' ', q); list.append(li); return li; };
// which stone is under a point (topmost first)
const hit = (st, p) => { const dx = p.x - st.x, dy = p.y - st.y, c = Math.cos(-st.angle), s = Math.sin(-st.angle), lx = dx * c - dy * s, ly = dx * s + dy * c; let inside = false; for (let i = 0, n = st.pts.length, j = n - 1; i < n; j = i++) { const [xi, yi] = st.pts[i], [xj, yj] = st.pts[j]; if ((yi > ly) !== (yj > ly) && lx < ((xj - xi) * (ly - yi)) / (yj - yi) + xi) inside = !inside; } return inside; };
const stoneAt = (p) => { for (let i = stones.length - 1; i >= 0; i--) if (stones[i] !== active && hit(stones[i], p)) return stones[i]; return null; };

// ---------- camera: freeform pan and zoom ----------
let vw = 1, vh = 1, dpr = 1, cam = { s: 1, x: 0, y: 0 }, goal = null, tau = 0.09;
const ovS = () => Math.max(vw / W, vh / 880);                  // the whole garden floor, and the mountain above it
const maxS = () => ovS() * 3.2;
const bounds = (s) => ({ x1: Math.max(0, W - vw / s), y0: -40, y1: H - vh / s });
function clampCam(c) { const s = clamp(c.s, ovS(), maxS()), b = bounds(s); return { s, x: clamp(c.x, 0, b.x1), y: clamp(c.y, Math.min(b.y0, b.y1), b.y1) }; }
const overview = () => { const s = ovS(); return clampCam({ s, x: 830 - vw / s / 2, y: H - vh / s }); };
// past an edge the view gives, then springs back (x × size × 0.55 / (size + 0.55 × x))
const band = (v, lo, hi, size) => (v < lo ? lo - ((lo - v) * size * 0.55) / (size + 0.55 * (lo - v)) : v > hi ? hi + ((v - hi) * size * 0.55) / (size + 0.55 * (v - hi)) : v);
const toWorldXY = (sx, sy) => ({ x: sx / cam.s + cam.x, y: sy / cam.s + cam.y });
const toWorld = (e) => { const r = canvas.getBoundingClientRect(); return toWorldXY(e.clientX - r.left, e.clientY - r.top); };
const toScreen = (p) => ({ x: (p.x - cam.x) * cam.s, y: (p.y - cam.y) * cam.s });
function zoomAt(k, sx, sy, now = false) {                      // zoom by k, keeping the screen point (sx, sy) fixed
  const base = goal || cam, wx = sx / base.s + base.x, wy = sy / base.s + base.y, s = clamp(base.s * k, ovS(), maxS());
  goal = clampCam({ s, x: wx - sx / s, y: wy - sy / s }); tau = CAM.zoom;
  if (now || reduce.matches) cam = { ...goal };
  touchMode(); kick();
}
function measure() {                                           // the frame changed size: keep the whole-garden view if that is what was showing
  vw = garden.clientWidth; vh = garden.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); sharp = null;
  const wasOverview = !goal || Math.abs(goal.s - lastOv) < 1e-4; lastOv = ovS();
  cam = wasOverview ? overview() : clampCam(goal); goal = { ...cam }; touchMode();
}
let lastOv = 0;

// ---------- placing a stone ----------
let state = 'idle', active = null, drag = null, glide = null, still = 0, born = 0, hover = null, tilt = 0, squash = 0, landing = null;
let particles = [], ripples = [], pulse = null, lift = 0;
const lag = { x: 0, y: 0, a: 0 };                              // how far the picture of the stone in hand trails the stone itself
// over the pond a stone can be carried down to the water's near edge, no further
const pondReach = (x) => Math.sqrt(Math.max(0, 1 - ((x - POND.cx) / POND.rx) ** 2)) * POND.ry * 0.86;
const lowest = (x) => (x > POND.x0 && x < POND.x1 ? POND.cy + pondReach(x) - 10 - (active.floor - active.y) : GRAVEL + 60);
let solids = [];                                               // every body the stone in hand can touch
const resolid = () => { solids = fixed.concat(stones.filter((s) => s !== active).map((s) => s.body)); };
const collides = (b) => M.Query.collides(b, solids).length > 0;
// the lowest free spot at or above (x, y): a dragged stone rides over whatever is in its way
function rideOver(b, x, y) {
  M.Body.setPosition(b, { x, y }); if (!collides(b)) return;
  let lo = 0, hi = 6; while (hi < 700) { M.Body.setPosition(b, { x, y: y - hi }); if (!collides(b)) break; lo = hi; hi *= 2; }
  for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; M.Body.setPosition(b, { x, y: y - mid }); if (collides(b)) lo = mid; else hi = mid; }
  M.Body.setPosition(b, { x, y: y - hi });
}
// where a stone let go at (x, y) comes to rest if it falls straight down; null over open water or past the edge
function dropPoint(b, x, y) {
  const keep = { ...b.position }; let d = 0, found = null;
  while (d < 900) { M.Body.setPosition(b, { x, y: y + d }); if (collides(b)) { let lo = Math.max(0, d - 8), hi = d; for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2; M.Body.setPosition(b, { x, y: y + mid }); if (collides(b)) hi = mid; else lo = mid; } found = y + lo; break; } d += 8; }
  M.Body.setPosition(b, keep); return found != null && found < GRAVEL + 30 ? found : null;
}
function hold(again) {                                         // again: back in the hand after a miss; the message about the miss stays up
  state = 'holding'; still = 0; born = performance.now(); tilt = 0; squash = 0; glide = null; landKey = ''; lag.x = lag.y = lag.a = 0; resolid();
  const b = active.body, c = goal || cam; setStatic(b, true);
  M.Body.setVelocity(b, { x: 0, y: 0 }); M.Body.setAngularVelocity(b, 0); M.Body.setAngle(b, 0);
  M.Body.setPosition(b, { x: clamp(c.x + vw / c.s / 2, 90, W - 90), y: Math.max(c.y + (vh / c.s) * 0.24, 70) }); sync(active);
  placing(true); touchMode();
  if (!again) setStatus(active.from ? 'Drag your stone to a new spot and let go.' : 'Drag your stone anywhere and let go.');
  kick();
}
function release(vx = 0, vy = 0) {
  if (!active) return; drag = null; glide = null; state = 'falling'; still = 0;
  const b = active.body; setStatic(b, false); M.Body.setVelocity(b, { x: clamp(vx, -7, 7), y: clamp(vy, -3, 9) }); M.Body.setAngularVelocity(b, 0);
  setStatus('Finding its balance…'); kick();
}
function retry(msg) { state = 'retry'; setStatus(msg); const s = active; setTimeout(() => { if (active === s) hold(true); }, 900); }
function land(x, y, speed) {
  squash = Math.min(1, speed / 9); buzz(Math.round(4 + squash * 8));
  if (!reduce.matches) for (let i = 0, n = 4 + Math.round(speed * 1.6); i < n; i++) particles.push({ x: x + (Math.random() - 0.5) * 46, y: y - 1, vx: (Math.random() - 0.5) * 1.5, vy: -Math.random() * 1.1, g: 0.02, ms: LAND.dust, life: 1 });
  landKey = '';
}
const setBody = (st, at) => { M.Body.setPosition(st.body, { x: at.x, y: at.y }); M.Body.setAngle(st.body, at.angle); sync(st); };
function success() {
  const s = active, from = s.from; setStatic(s.body, true); sync(s); s.from = null;
  if (!reduce.matches) { if (!from) scene.releaseBirds(performance.now() + TAKE.birds); pulse = { st: s, t0: performance.now() }; }
  if ($('.zg-place').contains(document.activeElement)) canvas.focus({ preventScroll: true });   // "Place it for me" is about to go; keep the focus in the garden
  mine = s; active = null; state = 'idle'; landing = null; placing(false); makeBtn.disabled = false; touchMode();
  if (from) {                                                  // one of their own, set down somewhere new
    const at = { x: s.x, y: s.y, angle: s.angle }; setStatus('Moved.');
    s.saved.then((r) => (r && onMoved ? onMoved({ id: r.id, token: r.token, ...at }) : '')).then((why) => {
      if (!why || active === s || s.x !== at.x || s.y !== at.y) return;   // saved; or it has been picked up again since
      setBody(s, from); setStatus(why); kick();                // not saved: it goes back where it was
    });
    return;
  }
  s.date = 'Just now'; total++;
  countEl.textContent = countText(total); root.querySelector('details').hidden = false;
  const plus = $('.zg-plus'); plus.classList.remove('go'); void plus.offsetWidth; plus.classList.add('go');
  s.saved = Promise.resolve(onPlaced ? onPlaced({ name: s.name, note: s.note, x: s.x, y: s.y, angle: s.angle, w: s.w, h: s.h, seed: s.seed }) : null).catch(() => null);
  s.li = listNote(s);
  nameIn.value = noteIn.value = ''; $('.zg-chars').textContent = '0 / 50';
  setStatus('Placed. Thanks for stopping by!');
}
// ---------- their own stone, afterwards: until the page is reloaded it can be moved, or taken back ----------
// Stones that are placed do not fall, so one with another resting on it has to stay: pulled out, it would leave that one in the air.
const loaded = (st) => stones.some((o) => o !== st && Math.abs(o.x - st.x) < (o.w + st.w) * 0.45 && o.y < st.y && o.floor > topOf(st) - 6 && o.floor < st.y);
const PINNED = 'Another stone is resting on yours, so it stays where it is.';
function pickUp(st) {                                          // back in the hand, from where it lies
  if (active || state !== 'idle' || !st.own || !st.saved) return false;
  if (loaded(st)) { setStatus(PINNED); return false; }
  active = st; st.from = { x: st.x, y: st.y, angle: st.angle }; mine = st;
  state = 'holding'; still = 0; born = performance.now() - 1e5; tilt = 0; squash = 0; glide = null; landKey = ''; lag.x = lag.y = lag.a = 0; resolid();
  makeBtn.disabled = true; redoBtn.textContent = 'Put it back'; showBubble(null); hover = hello = null; placing(true); touchMode();
  setStatus('Drag your stone to a new spot and let go.'); kick(); return true;
}
function putBack() {                                           // changed their mind mid-move
  const s = active; setStatic(s.body, true); M.Body.setVelocity(s.body, { x: 0, y: 0 }); M.Body.setAngularVelocity(s.body, 0); setBody(s, s.from); s.from = null; s.sink = null;
  active = null; state = 'idle'; drag = glide = landing = null; placing(false); makeBtn.disabled = false; touchMode();
  setStatus(restText()); canvas.focus({ preventScroll: true }); kick();
}
function drop(s) {                                             // gone from the garden, the count and the list
  M.Composite.remove(engine.world, s.body); stones.splice(stones.indexOf(s), 1); total--;
  countEl.textContent = countText(total); root.querySelector('details').hidden = !total; if (s.li) s.li.remove();
  if (hover === s) { hover = null; showBubble(null); }
  mine = stones.filter((o) => o.own && o.saved).pop() || null; showMine(false);
  setStatus('Your stone is gone. You are welcome to leave another.'); kick();
}
let armed = 0;                                                 // "Remove" asks once more before it does it
const disarm = () => { clearTimeout(armed); armed = 0; if (removeBtn) removeBtn.textContent = 'Remove my stone'; };
if (moveBtn) moveBtn.addEventListener('click', () => { disarm(); if (mine && pickUp(mine)) { garden.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'center' }); canvas.focus({ preventScroll: true }); } });
if (removeBtn) removeBtn.addEventListener('click', () => {
  const s = mine; if (!s || active) return;
  if (loaded(s)) { disarm(); setStatus(PINNED); return; }
  if (!armed) { removeBtn.textContent = 'Remove it for good?'; armed = setTimeout(disarm, 4000); return; }
  disarm(); setStatus('Removing your stone…');
  s.saved.then((r) => (r && onRemoved ? onRemoved({ id: r.id, token: r.token }) : '')).then((why) => { if (why) setStatus(why); else if (stones.includes(s) && active !== s) drop(s); });
});
function discard() {                                           // back to the form to change the name or the note
  if (!active) return; if (active.from) { putBack(); return; }
  M.Composite.remove(engine.world, active.body); stones.splice(stones.indexOf(active), 1);
  active = null; state = 'idle'; drag = glide = landing = null; placing(false); makeBtn.disabled = false; touchMode();
  setStatus(restText()); noteIn.focus(); kick();
}
const turn = (d) => { if (active && ['holding', 'dragging'].includes(state)) { const b = active.body, y = b.position.y; M.Body.rotate(b, d); rideOver(b, b.position.x, y); if (!reduce.matches) { lag.a -= d; lag.y += y - b.position.y; } sync(active); kick(); } };
function autoPlace() {                                         // set the stone down on the lowest steady spot in view; if the view has none, the lowest anywhere, and the view goes with it
  if (!active || !['holding', 'dragging'].includes(state)) return;
  const b = active.body; M.Body.setAngle(b, 0);
  const half = (b.bounds.max.x - b.bounds.min.x) / 2, c = goal || cam, v0 = c.x, v1 = c.x + vw / c.s, mid = (v0 + v1) / 2, step = 6, k = Math.max(2, Math.round(half * 0.4 / step)), x0 = half + 16, ys = [];
  // where it would come to rest at each x (never on the bridge: too easy to lose it to the pond) ...
  for (let x = x0; x <= W - half - 16; x += step) ys.push(x + half > POND.x0 - 4 && x - half < POND.x1 + 4 ? null : dropPoint(b, x, -100));
  // ... and how level it would lie there: the same height a little to either side means something flat is under its middle
  const tip = ys.map((y, i) => (y == null || ys[i - k] == null || ys[i + k] == null ? 99 : Math.max(Math.abs(ys[i - k] - y), Math.abs(ys[i + k] - y)))), spots = [];
  for (let i = 0; i < ys.length;) {                            // a stretch of level ground, or the top of a stack: take its middle
    if (tip[i] > 1.2) { i++; continue; }
    let j = i; while (j + 1 < ys.length && tip[j + 1] <= 1.2 && Math.abs(ys[j + 1] - ys[i]) < 0.8) j++;
    const m = Math.round((i + j) / 2), x = x0 + m * step; spots.push({ x, y: ys[m], seen: x - half >= v0 + 8 && x + half <= v1 - 8 }); i = j + 1;
  }
  const pick = (list) => list.reduce((a, s) => { const score = s.y - Math.abs(s.x - mid) * 0.05; return !a || score > a.score ? { ...s, score } : a; }, null);
  let best = pick(spots.filter((s) => s.seen)) || pick(spots);
  if (!best) { let i = 0; tip.forEach((t, n) => { if (t < tip[i]) i = n; }); if (ys[i] == null) { setStatus('No room left to set it down. Try balancing it on a stack.'); return; } best = { x: x0 + i * step, y: ys[i], seen: false }; }   // nothing level anywhere: the least tilted place there is
  if (!best.seen) { goal = clampCam({ s: c.s, x: best.x - vw / c.s / 2, y: c.y }); tau = CAM.reset; if (reduce.matches) cam = { ...goal }; touchMode(); }
  drag = null; state = 'gliding'; glide = { x0: b.position.x, y0: b.position.y, x1: best.x, y1: best.y - GLIDE.above, t0: performance.now(), dur: reduce.matches ? 1 : GLIDE.ms }; kick();
}

$('.zg-message').addEventListener('input', () => { $('.zg-chars').textContent = `${noteIn.value.length} / 50`; });
$('.zg-form').addEventListener('submit', (e) => {
  e.preventDefault(); if (active) return;
  const name = nameIn.value.trim(), note = noteIn.value.trim();
  if (!name || !note) { setStatus('Add your name and a short note first.'); return; }
  if (!M) { setStatus('The stones could not load. Check your connection and refresh.'); return; }
  makeBtn.disabled = true;
  garden.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'center' });
  whenReady(() => {                                            // if the garden is still being painted, the stone waits for it
    // No two alike: the seed picks its form, its rock and its markings. Small enough to top a stack, a little wider for a
    // longer name so it can be cut at a readable size; and a long name gets a long stone, not a tall one.
    ctx.font = FONT.replace('20px', '15px'); const need = ctx.measureText(name).width / 0.72; let seed, form, tries = 0;
    do { seed = 1 + Math.floor(Math.random() * 1e6); form = scene.formOf(seed); } while (++tries < 12 && need > 92 && form.r[0] > 0.48);
    const w = clamp(need, form.r[0] > 0.48 ? 58 : 78, 124) + Math.random() * 16, h = clamp(w * lerp(form.r[0], form.r[1], Math.random()), 26, 58);
    active = addStone({ name, note, date: 'Just now', x: -999, y: -999, angle: 0, w, h, seed }, true);
    showBubble(null); hover = hello = null; redoBtn.textContent = 'Change my note';
    hold(); canvas.focus({ preventScroll: true });
  });
});
autoBtn.addEventListener('click', autoPlace);
redoBtn.addEventListener('click', discard);
$('.zg-rotl').addEventListener('click', () => turn(-0.12));
$('.zg-rotr').addEventListener('click', () => turn(0.12));
// the buttons zoom toward the garden floor, where the stones are, not toward the sky
$('.zg-zoomin').addEventListener('click', () => zoomAt(1.5, vw / 2, vh * 0.76));
$('.zg-zoomout').addEventListener('click', () => zoomAt(1 / 1.5, vw / 2, vh * 0.76));
$('.zg-zoomreset').addEventListener('click', () => { goal = overview(); tau = CAM.reset; if (reduce.matches) cam = { ...goal }; touchMode(); kick(); });

// ---------- light: four of them, round the clock; the button moves on to the next ----------
// The garden keeps the visitor's own time: first light, the day, last light, moonrise, each passing slowly into the
// next (the hours are in lightAt). While it does, the moon crosses the night sky and the evening sun goes down.
// data-light="dawn|day|dusk|night" on the block (or ?light= in the address) holds one; so does pressing the button.
const ORDER = ['dawn', 'day', 'dusk', 'night'], NAMED = { dawn: 'First light', day: 'Day', dusk: 'Last light', night: 'Moonrise' }, ASK = { dawn: 'Bring back first light', day: 'Let the day in', dusk: 'Let the sun go down', night: 'Let the moon rise' };
const after = (n) => ORDER[(ORDER.indexOf(n) + 1) % 4];
function lightAt(d) {                                          // [from, to, hour it starts turning, hour it has turned]
  const h = d.getHours() + d.getMinutes() / 60, turns = [['night', 'dawn', 4.75, 6.25], ['dawn', 'day', 8.5, 10.5], ['day', 'dusk', 15.5, 17.25], ['dusk', 'night', 18.5, 19.75]];
  for (const [a, b, t0, t1] of turns) if (h >= t0 && h < t1) return { a, b, k: Math.round(((h - t0) / (t1 - t0)) * 50) / 50 };
  const a = h < 4.75 || h >= 19.75 ? 'night' : h < 8.5 ? 'dawn' : h < 15.5 ? 'day' : 'dusk'; return { a, b: a, k: 0 };
}
let lit = { a: 'dawn', b: 'dawn', k: 0 }, held = false, light = null, queued = 0;   // light: { from, t0, dur } while one is turning into the next
const wantLight = () => { const set = new URLSearchParams(location.search).get('light') || root.dataset.light; if (ORDER.includes(set)) { held = true; return { a: set, b: set, k: 0 }; } return lightAt(new Date()); };
const hourNow = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
function setLightLabel() { const on = light || painting || lit.k > 0.5 ? lit.b : lit.a, next = after(on); lightBtn.dataset.next = next; lightBtn.setAttribute('aria-label', ASK[next]); lightBtn.title = NAMED[next]; }
function moveOn(quick) {                                       // start toward the look after this one (quick: it was asked for while the last was still turning)
  if (lit.k <= 0) lit = { a: lit.a, b: after(lit.a), k: 0 };
  const go = () => { painting = false; light = { from: lit.k, t0: performance.now(), dur: reduce.matches ? 1 : (quick ? LIGHT.next : LIGHT.ms) * (1 - lit.k) }; setLightLabel(); kick(); };
  if (sheets[lit.b]) { go(); return; }
  painting = true; setLightLabel(); bake(lit.b, go);   // not painted yet (a phone keeps one light at a time): paint it, then turn
}
// each light's sheets are tens of megabytes: keep the one showing and, where there is room, the one after it
const roomy = !touchy && (navigator.deviceMemory || 8) >= 4;
function tidy() { const keep = [lit.a, lit.b]; if (roomy) keep.push(after(lit.k > 0 ? lit.b : lit.a)); Object.keys(sheets).forEach((n) => { if (!keep.includes(n)) delete sheets[n]; }); const n = keep[2]; if (n && !sheets[n]) bake(n); }
let painting = false;
lightBtn.addEventListener('click', () => {
  if (!ready) return; held = true;
  if (painting) { queued = Math.min(queued + 1, 3); return; }   // the next light is still being painted: this press waits its turn
  if (light) { queued = Math.min(queued + 1, 3); const now = performance.now(), u = clamp((now - light.t0) / light.dur, 0, 1); light = { from: lit.k, t0: now, dur: Math.min(light.dur * (1 - u), LIGHT.hurry) }; return; }   // already turning: hurry it, and go on again after
  moveOn();
});
// the clock moves the light on by itself, a little at a time
setInterval(() => {
  if (!ready || held || light) return; const L = lightAt(new Date());
  if (L.a === lit.a && L.b === lit.b) { if (L.k !== lit.k) { lit.k = L.k; film(); } kick(); return; }
  const need = [L.a, L.b].filter((n) => !sheets[n]); if (need.length) { need.forEach((n) => bake(n)); return; }   // paint what the next hour needs first
  lit = L; setLightLabel(); film(); tidy(); kick();
}, 20000);

// ---------- weather: the garden has its own; the button asks for something else ----------
// It keeps the weather of the mountain it looks at, more or less: wet about one day in three in the cold months and hardly
// at all in high summer, as snow from November to March and as rain otherwise, in spells of a few hours.
const WEATHERS = ['clear', 'rain', 'snow'], SAY = { clear: ['Clear the sky', 'Clear'], rain: ['Let it rain', 'Rain'], snow: ['Let it snow', 'Snow'] };
function gardenWeather(d) {
  const day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), m = d.getMonth(), odds = [0.36, 0.34, 0.32, 0.28, 0.2, 0.14, 0.06, 0.06, 0.14, 0.26, 0.34, 0.36][m];
  const h = (a, b) => { let x = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263) ^ Math.imul(d.getFullYear(), 1442695041); x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
  if (h(day, 1) > odds || h(day, 100 + Math.floor(d.getHours() / 3)) > 0.62) return 'clear';
  return m >= 10 || m <= 2 ? 'snow' : 'rain';
}
// data-weather="clear|rain|snow" on the block (or ?weather= in the address) pins it
const wantWeather = () => { const set = new URLSearchParams(location.search).get('weather') || root.dataset.weather; return WEATHERS.includes(set) ? set : gardenWeather(new Date()); };
let weather = wantWeather(), asked = false;
const air = { rain: 0, snow: 0 };
function setWeatherLabel() { const next = WEATHERS[(WEATHERS.indexOf(weather) + 1) % 3]; skyBtn.dataset.next = next; skyBtn.setAttribute('aria-label', SAY[next][0]); skyBtn.title = SAY[next][1]; }
setWeatherLabel();
skyBtn.addEventListener('click', () => { asked = true; weather = WEATHERS[(WEATHERS.indexOf(weather) + 1) % 3]; setWeatherLabel(); kick(); });
setInterval(() => { if (asked) return; const w = wantWeather(); if (w !== weather) { weather = w; setWeatherLabel(); kick(); } }, 60000);   // its own weather comes and goes by the hour

// ---------- input: drag your stone, pan, pinch, wheel, keys ----------
const pointers = new Map();
let pan = null, pinch = null, tap = null, grab = null;
// While the whole garden is in view a vertical swipe scrolls the page; once zoomed in, or holding a stone, the garden takes every drag.
function touchMode() { canvas.style.touchAction = active || (goal || cam).s > ovS() * 1.02 ? 'none' : 'pan-y'; tools(); }
// the corner buttons say what they can do right now (on a phone the way back only shows once there is somewhere to come back from)
function tools() {
  const g = goal || cam, ov = overview(), home = Math.abs(g.s - ov.s) < 1e-4 && Math.abs(g.x - ov.x) < 0.5 && Math.abs(g.y - ov.y) < 0.5;
  zoomOut.setAttribute('aria-disabled', g.s <= ovS() * 1.0001); zoomIn.setAttribute('aria-disabled', g.s >= maxS() * 0.9999); zoomReset.setAttribute('aria-disabled', home); root.classList.toggle('is-home', home);
}
const canPan = () => { const b = bounds(cam.s); return b.x1 > 1 || b.y1 - b.y0 > 1; };
// The first note in the list is the host's. The first time the garden is properly in view it opens by itself for a few
// seconds: a welcome, and it shows what the stones hold. A press, a key, or pointing at another stone takes over.
let hello = null, met = false;
function greet() {
  if (met || reduce.matches || !stones.length || new URLSearchParams(location.search).get('greet') === '0') return; met = true;
  setTimeout(() => {
    if (state !== 'idle' || hover || pan || pinch || !seen) return;
    const s = stones[0]; hover = hello = s; showBubble(s); kick();
    setTimeout(() => { if (hello === s) { hello = null; if (hover === s) { hover = null; showBubble(null); kick(); } } }, GREET.stay);
  }, GREET.wait);
}
['pointerdown', 'keydown'].forEach((t) => canvas.addEventListener(t, () => { met = true; hello = null; }));
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* a pointer that is already gone */ }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const p = toWorld(e);
  if (pointers.size === 2 && !drag) { const [a, b] = [...pointers.values()]; pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y), s0: cam.s }; pan = tap = null; return; }
  if (active && ['holding', 'falling', 'gliding'].includes(state) && hit(active, p)) {
    e.preventDefault(); setStatic(active.body, true); glide = null;
    drag = { dx: active.x - p.x, dy: active.y - p.y, vx: 0, vy: 0, tx: active.x, ty: active.y, t: performance.now() }; state = 'dragging'; showBubble(null); canvas.style.cursor = 'grabbing'; kick(); return;
  }
  tap = { x: e.clientX, y: e.clientY, p };
  const own = !active && state === 'idle' ? stoneAt(p) : null;
  if (own && own.own && own.saved) { grab = { st: own, x: e.clientX, y: e.clientY }; return; }   // their own stone: a drag picks it up again, a tap still reads it
  pan = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, vx: 0, vy: 0, t: performance.now(), lx: e.clientX, ly: e.clientY };
  goal = { ...cam }; if (canPan()) canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const r = canvas.getBoundingClientRect();
  if (pinch && pointers.size === 2) { const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); zoomAt((pinch.s0 * d / pinch.d0) / (goal || cam).s, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, true); touchMode(); return; }
  const p = toWorld(e);
  if (grab) {
    if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 6) return;
    const st = grab.st; grab = null; tap = null; if (!pickUp(st)) return;
    drag = { dx: st.x - p.x, dy: st.y - p.y, vx: 0, vy: 0, tx: st.x, ty: st.y, t: performance.now() }; state = 'dragging'; canvas.style.cursor = 'grabbing';
  }
  if (drag) {                                                  // one to one from where it was grabbed
    const now = performance.now(), b = active.body, was = { ...b.position }, tx = clamp(p.x + drag.dx, 30, W - 30), ty = Math.min(p.y + drag.dy, lowest(tx));
    rideOver(b, tx, ty);
    // pushed up over something, or let down off it: the stone is there at once, its picture gets there in a few frames
    const reach = Math.hypot(tx - drag.tx, ty - drag.ty) * 1.6 + 3, dy = b.position.y - was.y, step = clamp(dy, -reach, reach);
    if (!reduce.matches) lag.y -= dy - step;
    drag.tx = tx; drag.ty = ty; sync(active);
    const dt = Math.max(1, now - drag.t); drag.vx = lerp(drag.vx, (b.position.x - was.x) / dt * STEP, 0.5); drag.vy = lerp(drag.vy, step / dt * STEP, 0.5); drag.t = now; kick(); return;
  }
  if (pan) {
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 6) tap = null;
    const now = performance.now(), dt = Math.max(1, now - pan.t), b = bounds(cam.s);
    pan.vx = lerp(pan.vx, (e.clientX - pan.lx) / dt, 0.4); pan.vy = lerp(pan.vy, (e.clientY - pan.ly) / dt, 0.4); pan.lx = e.clientX; pan.ly = e.clientY; pan.t = now;
    cam = { s: cam.s, x: band(pan.cx - (e.clientX - pan.x) / cam.s, 0, b.x1, vw / cam.s), y: band(pan.cy - (e.clientY - pan.y) / cam.s, Math.min(b.y0, b.y1), b.y1, vh / cam.s) }; goal = { ...cam }; kick(); return;
  }
  if (e.pointerType === 'mouse') {
    const overMine = active && hit(active, p), over = overMine ? null : stoneAt(p);
    if (hello && (!over || over === hello)) return;            // the welcome stays up for its time, unless another stone is pointed at
    hello = null; hover = over;
    canvas.style.cursor = overMine || (hover && hover.own && hover.saved && !active) ? 'grab' : hover ? 'default' : canPan() ? 'grab' : 'default';
    showBubble(hover);
  }
});
const end = (e) => {
  const cancelled = e.type === 'pointercancel'; pointers.delete(e.pointerId);
  if (drag) { const d = drag; canvas.style.cursor = 'grab'; release(d.vx * 0.35, d.vy * 0.35); }
  else if (tap && !cancelled) { hover = stoneAt(tap.p); showBubble(hover); if (hover && hover.own && hover.saved && !active) { mine = hover; disarm(); showMine(false); } }   // tap or click to read; one of their own becomes the one the buttons act on
  else if (pan && !cancelled) { tau = CAM.coast; goal = clampCam({ s: cam.s, x: cam.x - pan.vx * CAM.carry / cam.s, y: cam.y - pan.vy * CAM.carry / cam.s }); kick(); } // coast, then settle inside the edges
  if (cancelled) goal = clampCam(cam);
  if (pointers.size < 2) pinch = null;
  pan = null; tap = null; grab = null; if (!drag && !(active && state === 'falling')) canvas.style.cursor = canPan() ? 'grab' : 'default'; touchMode();
};
canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !drag && !pan && !hello) { hover = null; showBubble(null); } });
canvas.addEventListener('dblclick', (e) => { const r = canvas.getBoundingClientRect(); zoomAt((goal || cam).s > ovS() * 2.6 ? 0.01 : 1.8, e.clientX - r.left, e.clientY - r.top); });
// trackpad pinch arrives as ctrl+wheel; a plain wheel keeps scrolling the page
canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = canvas.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top, true); touchMode(); }, { passive: false });
canvas.addEventListener('keydown', (e) => {
  const k = e.key, arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (active && ['holding', 'dragging'].includes(state)) {
    const b = active.body;
    if (arrow) { e.preventDefault(); const was = { ...b.position }, x = clamp(was.x + arrow[0] * 14, 30, W - 30); rideOver(b, x, Math.min(was.y + arrow[1] * 12, lowest(x))); if (!reduce.matches) { lag.x += was.x - b.position.x; lag.y += was.y - b.position.y; } sync(active); kick(); }
    else if (/^[qe]$/i.test(k)) { e.preventDefault(); turn(k.toLowerCase() === 'q' ? -0.08 : 0.08); }
    else if (k === ' ' || k === 'Enter') { e.preventDefault(); release(); }
    else if (k === 'Escape') discard();
    return;
  }
  if (arrow) { e.preventDefault(); const c = goal || cam; goal = clampCam({ s: c.s, x: c.x + arrow[0] * 90 / c.s, y: c.y + arrow[1] * 90 / c.s }); tau = CAM.zoom; if (reduce.matches) cam = { ...goal }; touchMode(); kick(); }
  else if (k === '+' || k === '=') zoomAt(1.5, vw / 2, vh * 0.76);
  else if (k === '-') zoomAt(1 / 1.5, vw / 2, vh * 0.76);
  else if (k === '0') { goal = overview(); tau = CAM.reset; if (reduce.matches) cam = { ...goal }; touchMode(); kick(); }
});
function showBubble(s) {
  if (!s) { bubble.classList.remove('is-open'); return; }
  bubble.hidden = false; bubble.querySelector('p').textContent = s.note; bubble.querySelector('small').textContent = `${s.name} · ${s.date}`; bubble.querySelector('.zg-seal').textContent = s.name.trim().charAt(0).toUpperCase();
  placeBubble(s); void bubble.offsetWidth; bubble.classList.add('is-open');
}
function placeBubble(s) {
  const GAP = 10, p = toScreen({ x: s.x, y: topOf(s) }), bw = bubble.offsetWidth, bh = bubble.offsetHeight, left = clamp(p.x - bw / 2, 8, Math.max(8, vw - bw - 8)), below = p.y - bh - GAP < 8;   // the tail's tip stops 3px short of the stone
  bubble.style.left = left + 'px'; bubble.style.top = (below ? (toScreen({ x: s.x, y: s.floor }).y + GAP) : p.y - bh - GAP) + 'px';
  bubble.classList.toggle('is-below', below); bubble.style.setProperty('--tail', clamp(p.x - left, 18, bw - 18) + 'px');
}

// ---------- drawing ----------
// The scenery never changes while you watch, so each light is painted once into four sheets (far, mid, and the garden
// either side of the water's surface) at the size of the whole-garden view; a frame only lays the sheets down, slides
// them at different speeds, and adds what moves. Zoomed in and at rest, the part in view is repainted sharp.
const PL = scene.PLANES, sheets = {}, jobs = [];
const mixCam = (a, b, f) => ({ s: lerp(a.s, b.s, f), x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) });
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const idle = (f) => (painting ? setTimeout(f, 0) : window.requestIdleCallback ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(f, 30));   // in idle moments, unless someone is waiting for it
let sharp = null, pumping = false, raf = 0, last = 0, acc = 0, seen = false, ready = false, restFrames = 0, lastKey = '';
// painting a sheet can take longer than a frame, so it waits while a hand is on the garden or the sky is changing
const inUse = () => ready && (pan || pinch || drag || light || state === 'falling' || state === 'gliding' || (goal && cam.s !== goal.s));
function pump() { if (pumping || !jobs.length) return; pumping = true; idle(() => { pumping = false; if (inUse()) { setTimeout(pump, 240); return; } const j = jobs.shift(); if (j) j(); pump(); }); }
const KEYS = ['far', 'mid', 'nearA', ...scene.SWAYS, 'nearB'];
function bakeSheet(name, key, into) {                          // paint one plane of one light
  const ov = overview(), base = ov.s * dpr, pl = PL[key], r = pl.sway ? base * 1.6 : base;   // what sways is kept finer: it cannot be repainted sharp when the view closes in
  const left = pl.x0 == null ? -90 : pl.x0, right = pl.x1 == null ? W + 90 : pl.x1, x0 = ov.x - Math.ceil((ov.x - left) * r) / r, y0 = ov.y - Math.ceil((ov.y - pl.y0) * r) / r;
  const cv = mk((right - x0) * r, (pl.y1 - y0) * r), c = cv.getContext('2d'), keep = scene.look;
  scene.setLight(name); c.setTransform(r, 0, 0, r, -x0 * r, -y0 * r); scene[key](c);
  if (key === 'nearB') stones.forEach((s) => { if (!s.own) scene.drawStone(c, s, { font: FONT, name: false }); });   // names are cut live, over the sheet (see render)
  scene.setLight(keep.a, keep.b, keep.k); into[key] = { cv, x0, y0, r }; into.r = base;
}
const underway = {};
function bake(name, then) {                                    // every plane of one light, spread over idle moments
  if (underway[name]) { if (then) underway[name].push(then); return; }   // already being painted: join it
  const into = {}, callers = underway[name] = [then];
  jobs.push(() => scene.prepare(name));                        // the mountain takes a moment to cut; it gets a turn of its own
  KEYS.forEach((k) => jobs.push(() => bakeSheet(name, k, into)));
  jobs.push(() => { delete underway[name]; sheets[name] = into; sharp = null; callers.forEach((f) => f && f()); kick(); });
  pump();
}
function film() {                                              // vignette and paper grain are CSS layers over the canvas; they only need the current tones
  scene.setLight(lit.a, lit.b, lit.k); const P = scene.P, [r, g, b] = [1, 3, 5].map((i) => parseInt(P.vignette.slice(i, i + 2), 16));
  garden.style.setProperty('--zg-vig', `${r} ${g} ${b}`); garden.style.setProperty('--zg-vig-a', P.vignetteA.toFixed(3)); garden.style.setProperty('--zg-grain-a', P.grain.toFixed(3));
}
function drawTag(st, alpha = 1) {                              // a small "You" over the visitor's own stone
  const k = 1 / Math.max(cam.s, 0.6), x = st.x, y = topOf(st) - 16 * k;
  ctx.globalAlpha = alpha; ctx.fillStyle = '#a8c69a'; ctx.beginPath(); ctx.roundRect(x - 17 * k, y - 9 * k, 34 * k, 18 * k, 9 * k); ctx.fill();
  ctx.fillStyle = '#0f1a16'; ctx.font = `800 ${11 * k}px Manrope, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('You', x, y + 0.5 * k); ctx.globalAlpha = 1;
}
function drawActive(now) {
  const s = active; if (state === 'retry' && s.sink == null) return;
  const moving = !reduce.matches, age = now - born;
  if (landing != null && s.sink == null) {                     // its shadow, on whatever is below: where it will come down
    const gap = clamp((landing - s.floor) / 260, 0, 1), rw = s.w * (0.5 + gap * 0.25);
    ctx.save(); ctx.translate(s.x, landing); ctx.scale(1, 0.16); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rw); g.addColorStop(0, rgba(scene.P.key, 0.42 - gap * 0.26)); g.addColorStop(1, rgba(scene.P.key, 0)); ctx.fillStyle = g; ctx.fillRect(-rw, -rw, rw * 2, rw * 2); ctx.restore();
  }
  let scale = 1, alpha = 1, dx = 0, dy = 0, extra = 0;
  if (moving) {
    if (state === 'holding') { const o = OUT(clamp(age / ARRIVE.ms, 0, 1)); scale = lerp(ARRIVE.from, 1, o); alpha *= o; dy = (1 - o) * -ARRIVE.drop + Math.sin(age / BREATHE.period * 6.283) * BREATHE.rise * o; }
    scale *= 1 + LIFT.scale * lift;
    dx = lag.x; dy += lag.y; extra = tilt + lag.a;
  }
  ctx.save();
  if (s.sink != null) {                                        // into the pond: it goes down behind the waterline, slowing as water slows it; without motion it fades where it is
    if (moving) { dy += s.sink * (2 - s.sink) * (s.wy - topOf(s) + 6); ctx.beginPath(); ctx.rect(s.x - 400, s.wy - 2000, 800, 2000); ctx.clip(); } else alpha = 1 - s.sink;
  }
  const keep = { x: s.x, y: s.y, angle: s.angle }; s.x += dx; s.y += dy; s.angle += extra;
  if (squash > 0.01 && moving) { ctx.translate(s.x, s.floor); ctx.scale(1 + squash * LAND.wide, 1 - squash * LAND.flat); ctx.translate(-s.x, -s.floor); }
  scene.drawStone(ctx, s, { font: FONT, scale, alpha, noShadow: true });
  ctx.restore();
  if (s.sink == null) drawTag(s, alpha);
  Object.assign(s, keep);
}
function render(now) {
  const ov = overview(), K = lit.k, still2 = reduce.matches, A = sheets[lit.a], B = sheets[lit.b], px = cam.s * dpr;
  const at = scene.look; if (at.a !== lit.a || at.b !== lit.b || at.k !== lit.k) scene.setLight(lit.a, lit.b, lit.k);
  const world = (c) => ctx.setTransform(c.s * dpr, 0, 0, c.s * dpr, -c.x * c.s * dpr, -c.y * c.s * dpr);
  // one plane: the sheet for this light (both, cross-faded, while the light is changing), or the sharp repaint if there is one
  const plane = (key) => {
    const c = mixCam(ov, cam, PL[key].f), put = (sh, a) => { if (!sh || !sh[key]) return; const s = sh[key], k = (c.s * dpr) / s.r; ctx.globalAlpha = a; ctx.setTransform(k, 0, 0, k, (s.x0 - c.x) * c.s * dpr, (s.y0 - c.y) * c.s * dpr); ctx.drawImage(s.cv, 0, 0); };
    const crisp = sharp && sharp[key] && sharp.key === lastKey ? clamp((now - sharp.t[key]) / 140, 0, 1) : 0;
    if (crisp < 1) { if (K < 1 || !B) put(A || B, 1); if (K > 0 && B) put(B, K < 1 && A ? K : 1); }
    if (crisp > 0) { ctx.globalAlpha = still2 ? 1 : crisp; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sharp[key], 0, 0); }
    ctx.globalAlpha = 1; return c;
  };
  // a swaying sheet goes down in thin rows, each pushed over as far as the breeze has it at that height
  const lay = (key) => {
    const pl = PL[key]; if (pl.x1 + 30 < cam.x || pl.x0 - 30 > cam.x + vw / cam.s) return;
    const put = (sh, a) => {
      if (!sh || !sh[key]) return; const s = sh[key], k = px / s.r, rows = 12, top = Math.max(0, Math.floor((cam.y - s.y0) * s.r)), end = Math.min(s.cv.height, Math.ceil((cam.y + vh / cam.s - s.y0) * s.r));
      ctx.globalAlpha = a; ctx.setTransform(k, 0, 0, k, (s.x0 - cam.x) * px, (s.y0 - cam.y) * px);
      if (still2) { ctx.drawImage(s.cv, 0, 0); return; }
      for (let y = top - (top % rows); y < end; y += rows) ctx.drawImage(s.cv, 0, y, s.cv.width, rows + 1, scene.swayAt(key, s.y0 + (y + rows / 2) / s.r, now) * s.r, y, s.cv.width, rows + 1);
    };
    if (K < 1 || !B) put(A || B, 1); if (K > 0 && B) put(B, K < 1 && A ? K : 1);
    ctx.globalAlpha = 1;
  };
  const wet = !still2 && scene.weather.rain + scene.weather.snow > 0.01, frameT = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
  world(plane('far')); scene.moons(ctx, hourNow(), held); const flying = scene.birds(ctx, now);
  if (wet) { frameT(); scene.veil(ctx, vw, vh, 1); scene.precip(ctx, 'back', now, vw, vh); }
  plane('mid'); if (wet) { frameT(); scene.veil(ctx, vw, vh, 0.5); }
  plane('nearA'); scene.SWAYS.forEach(lay);
  world(cam); scene.water(ctx, now, still2, ripples); scene.mist(ctx, now, still2);
  plane('nearB'); world(cam); scene.ink(now, still2);
  stones.forEach((s) => { if (!s.own) scene.drawStone(ctx, s, { font: FONT, nameOnly: true }); });   // while one light fades into another a name stays whole: it does not fade with the sheets
  scene.reeds(ctx, now, still2);
  stones.forEach((s) => { if (s.own && s !== active) { scene.drawStone(ctx, s, { font: FONT }); if (s !== hover) drawTag(s); } });
  if (pulse) {                                                 // the garden takes the stone: one ring, widening and gone
    const u = (now - pulse.t0) / TAKE.ring, s = pulse.st, k = 1 + OUT(clamp(u, 0, 1)) * TAKE.grow;
    if (u >= 1 || still2) pulse = null; else { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle); ctx.scale(k, k); ctx.strokeStyle = `rgba(168,198,154,${(1 - u) * 0.85})`; ctx.lineWidth = 2.2 / (cam.s * k); ctx.stroke(s.path); ctx.restore(); }
  }
  if (hover && hover !== active && hover.path) { ctx.save(); ctx.translate(hover.x, hover.y); ctx.rotate(hover.angle); ctx.strokeStyle = 'rgba(255,255,255,0.62)'; ctx.lineWidth = 1.5 / cam.s; ctx.stroke(hover.path); ctx.restore(); }
  // dust off the gravel goes behind the stone that raised it; drops off the pond jump in front
  const bits = (wet) => { particles.forEach((p) => { if (!p.wet !== !wet) return; ctx.globalAlpha = wet ? Math.min(1, p.life * 2.5) * 0.9 : p.life * 0.8; ctx.fillStyle = wet ? scene.P.waterLine : scene.P.rakeLight; ctx.beginPath(); ctx.arc(p.x, p.y, wet ? 1.5 : 1.6 + (1 - p.life) * 1.6, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; };
  bits(false);
  if (active) drawActive(now);
  bits(true);
  scene.leaves(ctx, now, still2);
  scene.fxNear(ctx, now, still2);
  if (wet) { frameT(); scene.precip(ctx, 'front', now, vw, vh); }
  if (hover && bubble.classList.contains('is-open')) placeBubble(hover);
  return flying;
}
// once the view has come to rest zoomed in, repaint what is in view at full sharpness, one plane per frame
function sharpen(now) {
  const key = `${cam.s.toFixed(5)},${cam.x.toFixed(2)},${cam.y.toFixed(2)},${lit.a}${lit.b}${lit.k},${canvas.width}x${canvas.height}`;
  if (key !== lastKey) { lastKey = key; restFrames = 0; return; }
  if (++restFrames < 3 || light || pan || pinch || cam.s <= ovS() * 1.01) return;
  if (!sharp || sharp.key !== key) sharp = { key, t: {} };
  const next = ['mid', 'nearA', 'nearB'].find((k) => !sharp[k]); if (!next) return;
  const cv = mk(canvas.width, canvas.height), c = cv.getContext('2d'), pc = mixCam(overview(), cam, PL[next].f);
  c.setTransform(pc.s * dpr, 0, 0, pc.s * dpr, -pc.x * pc.s * dpr, -pc.y * pc.s * dpr); scene[next](c);
  if (next === 'nearB') stones.forEach((s) => { if (!s.own) scene.drawStone(c, s, { font: FONT, name: false }); });
  sharp[next] = cv; sharp.t[next] = now;
}

// ---------- loop: runs only while the garden is on screen and something is moving ----------
function tick() {
  M.Engine.update(engine, STEP);
  const b = active.body; sync(active);
  if (b.speed < 1) M.Body.setAngularVelocity(b, b.angularVelocity * 0.85);
  const inPond = b.position.x > POND.x0 && b.position.x < POND.x1 && b.bounds.min.y > GRAVEL - 30 && b.position.y > archY(b.position.x) + 20;
  if (inPond) {                                                // the waterline is just under the stone as it arrives; it goes down behind that line
    const s = active, reach = pondReach(s.x); s.sink = 0; s.wy = clamp(s.floor + 3, POND.cy - reach + 10, POND.cy + reach - 4); setStatic(b, true);
    ripples.push({ x: s.x, y: s.wy, w: s.w * 0.5, life: 1 }); buzz(12);
    if (!reduce.matches) for (let i = 0; i < 8; i++) particles.push({ x: s.x + (Math.random() - 0.5) * s.w * 0.8, y: s.wy, vx: (Math.random() - 0.5) * 2.6, vy: -1.2 - Math.random() * 2, g: 0.17, ms: SINK.drops, life: 1, wet: s.wy });
    state = 'retry'; setStatus('Plop. It sank into the pond. Try again?'); setTimeout(() => { if (active === s) { s.sink = null; hold(true); } }, SINK.back);
  }
  else if (b.position.y > H + 120 || b.position.x < -60 || b.position.x > W + 60) retry('It rolled out of the garden. Try again?');
  else if (b.speed < 0.15 && Math.abs(b.angularVelocity) < 0.01) { still += STEP; if (still >= SETTLE) success(); }
  else still = 0;
}
let flying = false, skip = false, landKey = '';
function frame(now) {
  raf = 0;
  // with nothing going on but koi and lamplight, every other frame is plenty
  const quiet = !(active || light || flying || pulse || pan || pinch || particles.length || ripples.length || air.rain + air.snow > 0.01 || restFrames < 8 || (goal && (cam.s !== goal.s || cam.x !== goal.x || cam.y !== goal.y)));
  if (quiet && (skip = !skip)) { kick(); return; }
  const dt = Math.min(now - last || 16, 50); last = now;
  if (goal) { const k = reduce.matches ? 1 : 1 - Math.exp(-dt / (tau * 1000)); cam = { s: lerp(cam.s, goal.s, k), x: lerp(cam.x, goal.x, k), y: lerp(cam.y, goal.y, k) }; if (Math.abs(cam.s - goal.s) < 1e-4 && Math.abs(cam.x - goal.x) < 0.05 && Math.abs(cam.y - goal.y) < 0.05) cam = { ...goal }; }
  if (light) {
    const u = clamp((now - light.t0) / light.dur, 0, 1); lit.k = lerp(light.from, 1, SOFT(u)); film();
    if (u >= 1) { lit = { a: lit.b, b: lit.b, k: 0 }; light = null; film(); if (queued) { queued--; moveOn(true); } else { setLightLabel(); tidy(); } }
  }
  if (active) {
    if (state === 'gliding' && glide) { const u = clamp((now - glide.t0) / glide.dur, 0, 1), e = EASE(u); M.Body.setPosition(active.body, { x: lerp(glide.x0, glide.x1, e), y: lerp(glide.y0, glide.y1, e) - Math.sin(Math.PI * e) * GLIDE.arc }); sync(active); if (u >= 1) release(); }
    if (state === 'falling') { acc += dt; while (acc >= STEP && state === 'falling') { tick(); acc -= STEP; } } else acc = 0;
    if (active) {
      const want = drag ? clamp(drag.vx * LEAN.per, -LEAN.max, LEAN.max) : 0; tilt += (want - tilt) * Math.min(1, dt / LEAN.ms); if (drag) { drag.vx *= 0.9; drag.vy *= 0.9; }
      lift += ((drag ? 1 : 0) - lift) * Math.min(1, dt / LIFT.ms);
      if (state === 'retry') landing = null;
      else { const k = `${active.x.toFixed(1)},${active.y.toFixed(1)},${active.angle.toFixed(3)}`; if (k !== landKey) { landKey = k; const y = dropPoint(active.body, active.x, active.y); landing = y == null ? null : y + (active.floor - active.y); } }   // where its shadow falls; only worked out when it has moved
      if (active.sink != null) active.sink = Math.min(1, active.sink + dt / SINK.under);
      const close = reduce.matches ? 0 : Math.exp(-dt / FOLLOW); lag.x *= close; lag.y *= close; lag.a *= close;
    }
  }
  squash += (0 - squash) * Math.min(1, dt / LAND.ms);
  { const still = reduce.matches, ease = Math.min(1, dt / 900); air.rain += ((weather === 'rain' && !still ? 1 : 0) - air.rain) * ease; air.snow += ((weather === 'snow' && !still ? 1 : 0) - air.snow) * ease; if (air.rain < 0.004) air.rain = 0; if (air.snow < 0.004) air.snow = 0; scene.setWeather(air.rain, air.snow); }
  const f = dt / STEP; particles.forEach((p) => { p.x += p.vx * f; p.y += p.vy * f; p.vy += p.g * f; p.life -= dt / p.ms; if (p.wet && p.vy > 0 && p.y > p.wet) p.life = 0; }); particles = particles.filter((p) => p.life > 0);
  ripples.forEach((r) => { r.life -= dt / SINK.rings; }); ripples = ripples.filter((r) => r.life > 0);
  sharpen(now);
  flying = render(now);
  if (busy()) kick();
}
// in reduced motion the garden is a still picture: it repaints only when something actually changes
const busy = () => seen && ready && (!reduce.matches || active || light || flying || pulse || particles.length || ripples.length || restFrames < 8 || (goal && (cam.s !== goal.s || cam.x !== goal.x || cam.y !== goal.y)));
function kick() { if (!raf && seen && ready) raf = requestAnimationFrame(frame); }

// ---------- start: paint the scenery when the garden is about to scroll into view ----------
let started = false;
const waiting = [], whenReady = (f) => { if (ready) f(); else { waiting.push(f); start(); } };
function start() {
  if (started) return; started = true;
  lit = wantLight(); setLightLabel(); film();
  garden.style.setProperty('--zg-grain', `url(${scene.grain.toDataURL()})`);
  Promise.all([document.fonts.load(FONT, 'Justin'), document.fonts.load('800 11px Manrope', 'You')]).catch(() => {}).then(() => {
    measure();
    const go = () => { ready = true; garden.classList.add('is-ready'); waiting.splice(0).forEach((f) => f()); setTimeout(tidy, 1200); };   // then, where there is room, the light after this one, ready before anyone asks for it
    bake(lit.a, () => { if (lit.k > 0) bake(lit.b, go); else go(); });
  });
}
let resizeTimer = 0;
new ResizeObserver(() => { if (!started) return; measure(); kick(); clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { const r = ovS() * dpr; [lit.a, lit.b].concat(Object.keys(sheets)).filter((n, i, all) => all.indexOf(n) === i).forEach((n) => { if (!sheets[n]) return; if (n !== lit.a && n !== lit.b) { delete sheets[n]; return; } if (Math.abs(sheets[n].r - r) > 1e-4) bake(n); }); }, 200); }).observe(garden);   // repaint what is showing at the new size; anything else is painted again when it is asked for
reduce.addEventListener('change', kick);
if ('IntersectionObserver' in window) {
  new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) start(); }, { rootMargin: '900px 0px' }).observe(garden);
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) { last = 0; kick(); } }).observe(garden);
  new IntersectionObserver((es, io) => { if (es.some((e) => e.intersectionRatio >= 0.6)) { io.disconnect(); whenReady(greet); } }, { threshold: 0.6 }).observe(garden);
} else { seen = true; start(); }
}
