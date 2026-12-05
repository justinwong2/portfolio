'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { chapters, driftRows, type Chapter, type Photo } from '@/data/photos';
import { SectionHead } from './section-head';

const dims = (o: Photo['orientation']) => (o === 'portrait' ? { width: 480, height: 640, ar: '3/4' } : { width: 640, height: 480, ar: '4/3' });
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A pile of three polaroids: select a back one to bring it forward, or the top one to send it back. */
function Stack({ chapter }: { chapter: Chapter }) {
  const [slots, setSlots] = useState([0, 1, 2]);                          // slot of each print; 2 is on top
  const [move, setMove] = useState<{ print: number; cls: string } | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const shuffle = (print: number) => {
    if (move) return;
    const k = slots[print], front = k === 2;
    const reorder = () => setSlots((s) => s.map((slot, q) => (q === print ? (front ? 0 : 2) : front ? slot + 1 : slot > k ? slot - 1 : slot)));
    if (reduced()) { reorder(); return; }
    setMove({ print, cls: front ? 'toss' : 'pull' });                      // anticipation: flick the top print aside / draw a back one out
    timers.current.push(window.setTimeout(() => {
      reorder();                                                           // z-order changes while the print is clear of the pile
      setMove({ print, cls: 'settle' });                                   // then it lands in its new slot
      timers.current.push(window.setTimeout(() => setMove(null), 700));
    }, front ? 385 : 260));
  };

  return (
    <div className={`stack${move ? ' busy' : ''}`} role="group" aria-label={`${chapter.place.split(',')[0]} photos`}>
      {chapter.prints.map((p, i) => {
        const d = dims(p.orientation);
        return (
          <button
            key={p.src}
            className={`print${move?.print === i ? ` ${move.cls}` : ''}`}
            type="button"
            data-slot={slots[i]}
            style={{ '--w': p.width, '--ar': d.ar } as CSSProperties}
            onClick={() => shuffle(i)}
          >
            <span className="pf">
              <Image src={p.src} alt={p.alt} width={d.width} height={d.height} sizes="(min-width: 900px) 330px, 62vw" />
              <span className="pcap">{p.caption}</span>
            </span>
            <span className="visually-hidden">{slots[i] === 2 ? ', on top. Send it to the back' : '. Bring it to the front'}</span>
          </button>
        );
      })}
    </div>
  );
}

const TILT = [-3, 2, -1.5, 3, -2, 1.5, -2.5];

const DRIFT = { speed: [-14, 12], settle: 0.6, fling: 3000, nudge: 900 }; // px/s per row (left, right); seconds to ease back; caps

/** One row of prints that drifts on its own and can be pushed along: drag or swipe it either way (or use the
    arrow keys while it has focus) and it follows, then eases back to its own slow drift once let go.
    The second copy of the photos makes the loop seamless; it is hidden from assistive tech.
    Reduced motion: nothing drifts, and the row is a plain sideways scroller. */
function DriftRow({ photos, row, paused, still }: { photos: Photo[]; row: number; paused: boolean; still: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const motion = useRef({ x: 0, v: 0, paused, drag: null as null | { id: number; x: number; t: number } });
  motion.current.paused = paused;
  const base = DRIFT.speed[row % 2];

  useEffect(() => {
    const el = track.current, box = host.current, m = motion.current;
    if (!el || !box) return;
    if (still) { el.style.transform = ''; return; }
    let raf = 0, last = 0, visible = false, period = el.scrollWidth / 2; // one copy of the photos
    m.v = m.paused ? 0 : base;
    const frame = (now: number) => {
      const dt = last ? Math.min(64, now - last) / 1000 : 0; last = now;
      if (!m.drag) {
        m.v += ((m.paused ? 0 : base) - m.v) * (1 - Math.exp(-dt / DRIFT.settle)); // ease back to the row's own pace
        m.x += m.v * dt;
      }
      if (period > 0) m.x = ((m.x % period) - period) % period; // wrap: the second copy is always there to fill in
      el.style.transform = `translate3d(${m.x.toFixed(2)}px,0,0)`;
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    }, { rootMargin: '200px 0px' });
    io.observe(box);
    const ro = new ResizeObserver(() => { period = el.scrollWidth / 2; });
    ro.observe(el);
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, [still, base]);

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    const m = motion.current;
    if (!m.drag || m.drag.id !== e.pointerId) return;
    if (e.timeStamp - m.drag.t > 80) m.v = 0;                              // held still before letting go: no fling
    m.v = Math.max(-DRIFT.fling, Math.min(DRIFT.fling, m.v));
    m.drag = null;
    e.currentTarget.classList.remove('is-dragging');
  };

  const card = (p: Photo, k: number, dup: boolean) => {
    const d = dims(p.orientation);
    const style = { '--w': `${p.orientation === 'portrait' ? 170 : 262}px`, '--ar': d.ar, '--r': `${TILT[(k + row) % TILT.length]}deg` } as CSSProperties;
    return (
      <figure key={`${p.src}${dup ? '-dup' : ''}`} className={`print${dup ? ' dup' : ''}`} style={style} aria-hidden={dup || undefined}>
        <Image src={p.src} alt={dup ? '' : p.alt} width={d.width} height={d.height} sizes="262px" draggable={false} />
        <figcaption>{p.caption}</figcaption>
      </figure>
    );
  };
  return (
    <div
      ref={host}
      className={`drift${row % 2 ? ' rev' : ''}`}
      role="group"
      aria-label={`More photos, ${row ? 'second' : 'first'} row${still ? '' : '. Left and right arrow keys move it'}`}
      tabIndex={0}
      onPointerDown={(e) => {
        if (still || e.button !== 0) return;
        motion.current.drag = { id: e.pointerId, x: e.clientX, t: e.timeStamp };
        motion.current.v = 0;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.classList.add('is-dragging');
      }}
      onPointerMove={(e) => {
        const m = motion.current;
        if (!m.drag || m.drag.id !== e.pointerId) return;
        const dx = e.clientX - m.drag.x, dt = (e.timeStamp - m.drag.t) / 1000;
        m.x += dx;                                                          // the row follows the finger
        if (dt > 0) m.v = m.v * 0.7 + (dx / dt) * 0.3;                      // smoothed speed, kept for the fling
        m.drag.x = e.clientX; m.drag.t = e.timeStamp;
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={(e) => {
        if (still || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
        e.preventDefault();
        motion.current.v = e.key === 'ArrowLeft' ? -DRIFT.nudge : DRIFT.nudge;
      }}
    >
      <div className="drift-track" ref={track}>
        {photos.map((p, k) => card(p, k, false))}
        {photos.map((p, k) => card(p, k, true))}
      </div>
    </div>
  );
}

export function FieldNotes() {
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false); // reduced motion
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setStill(mq.matches);
    on(); mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  return (
    <section className="block" id="field-notes" aria-labelledby="fn-title">
      <div className="wrap">
        <SectionHead id="fn-title" waypoint="Waypoint 04" title="Field notes" />
        <div className="stacks">
          {chapters.map((c, i) => (
            <article key={c.id} className="chapter reveal" style={{ '--i': i } as CSSProperties} aria-labelledby={`ch-${c.id}`}>
              <Stack chapter={c} />
              <div className="ch-text">
                <p className="ch-meta"><span className="place">{c.place}</span><span>{c.date}</span></p>
                <h3 id={`ch-${c.id}`}>{c.title}</h3>
                <p>{c.text}</p>
                <p className="hint">Select a photo to bring it to the front.</p>
              </div>
            </article>
          ))}
        </div>

        <div className="more-row reveal">
          <div>
            <h3 className="more-head">More from the trail</h3>
            <p className="more-hint">Drag a row to move it along.</p>
          </div>
          {/* WCAG 2.2.2: anything that moves for more than 5s gets a pause. The label carries the state. */}
          <button className="chip-btn" type="button" id="drift-toggle" onClick={() => setPaused((p) => !p)}>{paused ? 'Play' : 'Pause'}</button>
        </div>
        <div id="drifts">
          {driftRows.map((photos, row) => <DriftRow key={row} photos={photos} row={row} paused={paused} still={still} />)}
        </div>
      </div>
    </section>
  );
}
