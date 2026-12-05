'use client';

import { useEffect } from 'react';

/* The ambient layer: the dotted trail draws with scroll (SVG mask, pathLength=1), waypoints arrive as it reaches
   them, contours surface and the relief drifts. Layout (section offsets, path length lookup) is measured only on
   load / resize / content change; the per-frame work reads scrollY and writes styles.
   Reduced motion: a static map, fully drawn. Margins under 120px: no trail, relief and contours only. */

const SECTIONS = ['story', 'experience', 'projects', 'field-notes', 'guestbook'];
const WAYPOINTS = [
  { m: '1,651 m', name: 'Paradise', k: 'start' },
  { m: '2,073 m', name: 'Panorama Point' },
  { m: '2,195 m', name: 'Pebble Creek' },
  { m: '3,105 m', name: 'Camp Muir' },
  { m: '4,392 m', name: 'Columbia Crest', k: 'summit' },
];
const MIN_MARGIN = 120;

type Point = [x: number, y: number, k: number];
interface Mark { x: number; y: number; lab: 'l' | 'r'; lw: number }
interface Geometry { W: number; H: number; tTop: number; ok: boolean; d: string; marks: Mark[] }

const f = (n: number) => n.toFixed(1);
const docTop = (el: HTMLElement | null) => { let y = 0; for (let e = el; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop; return y; };

/* Geometry in terrain-container px (PLACEHOLDER ROUTE, not a surveyed line).
   Order: Story → Experience → Projects → Field notes → Guestbook.
     Paradise (L, hugging content) → early crossing in the Story/Experience gap → spur from the right margin
     to the Panorama Point viewpoint beside the Experience heading and back → right margin down Experience
     and Projects (two sections on one side) → Pebble Creek → five tight switchbacks beside Projects (the
     steep 2,195 → 3,105 m climb) → late crossing in the Projects/Field-notes gap → Camp Muir (L) →
     crossing between the polaroid stacks and "More from the trail" → crossing below the drifting rows →
     left margin into the Guestbook → Columbia Crest. 4 crossings, only 2 of them at section boundaries.
   Distance from the content edge follows seeded low-frequency value noise (deterministic).
   Every joint has a vertical tangent and every segment is monotonic in x and y, so no curve bulges
   sideways into content and path length is a monotonic function of height (progress mapping stays valid). */
function geometry(W: number, terrain: HTMLElement, hero: HTMLElement, secs: HTMLElement[]): Geometry {
  const q = (el: HTMLElement, sel: string) => el.querySelector(sel) as HTMLElement;
  const wraps = secs.map((s) => q(s, '.wrap'));
  const tTop = docTop(hero) + hero.offsetHeight;
  const m = (W - wraps[0].offsetWidth) / 2, cL = m, cR = W - m;
  const dMin = 24, dMax = Math.max(dMin, m - 22);
  const X = (side: 'L' | 'R', d: number) => (side === 'L' ? cL - d : cR + d);
  const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (y: number) => { const c = y / 430 + 0.37, i = Math.floor(c), t = c - i, s = t * t * (3 - 2 * t); return hash(i) * (1 - s) + hash(i + 1) * s; };
  const dN = (y: number) => dMin + (dMax - dMin) * noise(y);
  const top = (el: HTMLElement) => docTop(el) - tTop, bot = (el: HTMLElement) => top(el) + el.offsetHeight;
  const head = secs.map((s) => { const h = q(s, 'h2'); return top(h) + h.offsetHeight / 2; });
  const pts: Point[] = [], marks: Mark[] = [];
  const go = (x: number, y: number, k = 0.5) => pts.push([x, y, k]);
  const lastY = () => pts[pts.length - 1][1];
  const walk = (side: 'L' | 'R', toY: number, endX?: number) => {
    const y0 = lastY(); if (toY <= y0 + 1) return;
    const n = Math.max(1, Math.round((toY - y0) / 170));
    for (let i = 1; i <= n; i++) { const y = y0 + ((toY - y0) * i) / n; go(i === n && endX != null ? endX : X(side, dN(y)), y); }
  };
  // label sits left ('l') or right ('r') of the dot, in whichever free space is preferred / big enough
  const label = (side: 'L' | 'R', x: number, prefer: 'l' | 'r', minLeft?: number) => {
    const roomL = side === 'L' ? x - 24 : x - 16 - (minLeft != null ? minLeft : cR + 12);
    const roomR = side === 'L' ? cL - 12 - (x + 16) : W - 8 - (x + 16);
    let s = prefer; if ((s === 'l' ? roomL : roomR) < 70) s = roomL > roomR ? 'l' : 'r';
    return { lab: s, lw: Math.floor(Math.min(130, s === 'l' ? roomL : roomR)) };
  };
  const mark = (x: number, y: number, side: 'L' | 'R', prefer: 'l' | 'r', minLeft?: number) => marks.push({ x, y, ...label(side, x, prefer, minLeft) });
  const toMark = (side: 'L' | 'R', y: number, x: number) => { walk(side, y - 60, x); go(x, y); };

  // Paradise (Story): left margin, hugging the content edge; label out toward the viewport edge
  const dHug = Math.max(dMin, Math.min(40, m - 96)); // hug content but leave >=72px for an outward label
  const dFar = Math.min(dMax, Math.max(dMax - 36, 100)); // far out, room for a label on the content side
  const xP = X('L', dHug);
  go(xP, head[0]); mark(xP, head[0], 'L', 'l'); go(xP, head[0] + 60);
  // crossing 1: early in the Story / Experience gap
  const sB = bot(wraps[0]), eT = top(wraps[1]), g1 = eT - sB;
  walk('L', sB + g1 * 0.12);
  go(X('R', dN(sB + g1 * 0.42)), sB + g1 * 0.42);
  // Panorama Point spur: out from the right margin to a viewpoint beside the Experience heading, and back
  const eHead = q(secs[1], '.sec-head');
  const headR = cL + eHead.offsetWidth;
  const tipX = Math.min(cR - 80, headR + 180), yT = head[1];
  go(X('R', dN(eT - 40)), eT - 40);
  go(tipX, yT, 0.5); mark(tipX, yT, 'R', 'l', headR + 12);
  go(X('R', dN(yT + 64)), yT + 64, 0.5);
  // right margin down Experience and on into Projects (no crossing at that boundary); Pebble Creek far out
  const xE = X('R', dFar);
  toMark('R', head[2], xE); mark(xE, head[2], 'R', 'l'); go(xE, head[2] + 64);
  // switchbacks alongside Projects: the steep 2,195 -> 3,105 m climb, tight legs with rounded turns
  const pB = bot(wraps[2]), s0 = head[2] + 64, s1 = pB - 8;
  const legs = Math.max(0, Math.min(5, Math.floor((s1 - s0) / 120)));
  const xIn = cR + dMin + 2, xOut = cR + dMax - 2;
  for (let i = 1; i <= legs; i++) go(i % 2 ? xIn : xOut, s0 + ((s1 - s0) * i) / legs, 0.28);
  // crossing 2: late in the Projects / Field-notes gap
  const fT = top(wraps[3]), g2 = fT - pB;
  walk('R', pB + g2 * 0.5);
  go(X('L', dN(fT)), pB + g2 * 0.86);
  // Camp Muir (Field notes): left margin hugging content, label out
  const xM = X('L', dHug);
  toMark('L', head[3], xM); mark(xM, head[3], 'L', 'l'); go(xM, head[3] + 60);
  // crossing 3: between the polaroid stacks and "More from the trail"
  const stB = bot(q(secs[3], '.stacks')), mT = top(q(secs[3], '.more-row')), g3 = mT - stB;
  walk('L', stB + g3 * 0.2);
  go(X('R', dN(mT)), stB + g3 * 0.8);
  // crossing 4: below the drifting rows (they run edge to edge; the trail passes behind them), before the Guestbook
  const dB = bot(q(secs[3], '#drifts')), gT = top(wraps[4]), g4 = gT - dB;
  walk('R', dB + g4 * 0.3);
  go(X('L', dN(gT)), dB + g4 * 0.75);
  // left margin past the tiles and into the Guestbook -> Columbia Crest (far out, label inside)
  const xC = X('L', dFar);
  toMark('L', head[4], xC); mark(xC, head[4], 'L', 'r');

  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1, k] = pts[i], h = (y1 - y0) * k;
    d += `C${f(x0)} ${f(y0 + h)} ${f(x1)} ${f(y1 - h)} ${f(x1)} ${f(y1)}`;
  }
  return { W, H: Math.max(terrain.offsetHeight, 1), tTop, ok: m >= MIN_MARGIN, d, marks };
}

function markup(g: Geometry) {
  return `<svg class="trail-svg" width="${g.W}" height="${f(g.H)}" viewBox="0 0 ${g.W} ${f(g.H)}" focusable="false">` +
    `<defs><mask id="trail-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="${g.W}" height="${f(g.H)}">` +
    `<path id="trail-reveal" d="${g.d}" pathLength="1" fill="none" stroke="#fff" stroke-width="12" stroke-linejoin="round" stroke-dasharray="1 1" stroke-dashoffset="0"/></mask></defs>` +
    `<path id="trail-path" class="trail" d="${g.d}" mask="url(#trail-mask)"/></svg>` +
    g.marks.map((p, i) => `<div class="wp lab-${p.lab}${WAYPOINTS[i].k ? ' wp-' + WAYPOINTS[i].k : ''}" style="left:${f(p.x)}px;top:${f(p.y)}px;--lw:${p.lw}px">` +
      `<span class="wp-dot"></span><span class="wp-label"><span class="wp-elev">${WAYPOINTS[i].m}</span><span class="wp-name">${WAYPOINTS[i].name}</span></span></div>`).join('');
}

export function Trail() {
  useEffect(() => {
    const terrain = document.getElementById('terrain'), trailWrap = document.getElementById('trailwrap'), hero = document.getElementById('top');
    const secs = SECTIONS.map((id) => document.getElementById(id));
    if (!terrain || !trailWrap || !hero || secs.some((s) => !s)) return;
    const relief = terrain.querySelector('.relief') as HTMLElement, contours = terrain.querySelector('.contours') as HTMLElement;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const off = new AbortController();

    let built = false, G: Geometry | null = null, total = 1;
    let ys: number[] = [], ls: number[] = [], wpLen: number[] = [], wps: Element[] = [], state: (boolean | null)[] = [];
    let reveal: SVGPathElement | null = null;
    let vh = innerHeight, maxS = 1, lastFog: number | null = null, lastRel: string | null = null;
    let sy = scrollY, raf = 0, last = 0, lay = 0;

    const lenAtY = (y: number) => {
      if (!ys.length || y <= ys[0]) return 0;
      if (y >= ys[ys.length - 1]) return total;
      let lo = 0, hi = ys.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ys[mid] < y) lo = mid; else hi = mid; }
      const t = ys[hi] === ys[lo] ? 0 : (y - ys[lo]) / (ys[hi] - ys[lo]);
      return ls[lo] + (ls[hi] - ls[lo]) * t;
    };

    function apply() {
      if (reduce.matches) { // static map: fully drawn, all arrived, no parallax
        if (reveal) reveal.style.strokeDashoffset = '0';
        wps.forEach((w) => w.classList.add('arrived'));
        state = wps.map(() => true);
        relief.style.transform = ''; lastRel = null;
        return;
      }
      if (G && G.ok && reveal) {
        const p = sy >= maxS - 2 ? 1 : lenAtY(sy + vh * 0.62 - G.tTop) / total;
        reveal.style.strokeDashoffset = (1 - p).toFixed(4);
        const drawn = p * total;
        wps.forEach((w, i) => {
          const on = drawn > 0.5 && drawn >= wpLen[i] - 1;
          if (on !== state[i]) { state[i] = on; w.classList.toggle('arrived', on); }
        });
      }
      const fog = Math.round(sy + vh - (G ? G.tTop : 0) + 80);
      if (fog !== lastFog) { contours.style.setProperty('--fog', fog + 'px'); lastFog = fog; }
      // very slow drift: -40px at the top of the page to +40px at the bottom (~0.015× scroll)
      const rel = (-40 + 80 * Math.min(1, Math.max(0, sy / maxS))).toFixed(1);
      if (rel !== lastRel) { relief.style.transform = `translate3d(0,${rel}px,0)`; lastRel = rel; }
    }

    function layout() {
      const W = document.documentElement.clientWidth;
      terrain!.style.top = docTop(hero) + hero!.offsetHeight + 'px';
      vh = innerHeight;
      maxS = Math.max(1, document.documentElement.scrollHeight - vh);
      G = geometry(W, terrain!, hero!, secs as HTMLElement[]);
      terrain!.classList.toggle('trail-on', G.ok);
      if (G.ok) {
        trailWrap!.innerHTML = markup(G);
        const path = trailWrap!.querySelector('#trail-path') as SVGPathElement;
        total = path.getTotalLength() || 1;
        ys = []; ls = [];
        for (let k = 0; k <= 900; k++) { const l = (total * k) / 900; ys.push(path.getPointAtLength(l).y); ls.push(l); }
        wpLen = G.marks.map((p) => lenAtY(p.y));
        reveal = trailWrap!.querySelector('#trail-reveal');
        wps = Array.from(trailWrap!.querySelectorAll('.wp'));
        state = wps.map(() => null);
        // a rebuild must not replay the waypoint arrivals
        if (built) { trailWrap!.classList.add('instant'); requestAnimationFrame(() => requestAnimationFrame(() => trailWrap!.classList.remove('instant'))); }
        built = true;
      } else { trailWrap!.innerHTML = ''; wps = []; reveal = null; }
      lastFog = lastRel = null;
      sy = scrollY;
      apply();
    }

    function tick(now: number) {
      const dt = last ? Math.min(64, now - last) : 16; last = now;
      const tgt = scrollY;
      sy += (tgt - sy) * (1 - Math.exp(-dt / 90)); // short critically-damped lerp, no overshoot
      if (Math.abs(tgt - sy) < 0.5) sy = tgt;
      apply();
      if (sy !== tgt) raf = requestAnimationFrame(tick); else { raf = 0; last = 0; }
    }
    const relayout = () => { if (!lay) lay = requestAnimationFrame(() => { lay = 0; layout(); }); };

    addEventListener('scroll', () => { if (!raf && !reduce.matches) raf = requestAnimationFrame(tick); }, { passive: true, signal: off.signal });
    addEventListener('resize', relayout, { signal: off.signal });
    addEventListener('load', relayout, { signal: off.signal });
    reduce.addEventListener('change', layout, { signal: off.signal });
    const ro = 'ResizeObserver' in window ? new ResizeObserver(relayout) : null;
    ro?.observe(document.body);
    document.fonts?.ready.then(() => { if (!off.signal.aborted) relayout(); });
    layout();

    return () => { off.abort(); ro?.disconnect(); cancelAnimationFrame(raf); cancelAnimationFrame(lay); trailWrap.innerHTML = ''; };
  }, []);
  return null;
}
