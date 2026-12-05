'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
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

/** One marquee row. The second copy makes the loop seamless; it is hidden from assistive tech and under reduced motion. */
function DriftRow({ photos, row, focusable }: { photos: Photo[]; row: number; focusable: boolean }) {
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
      className={`drift${row % 2 ? ' rev' : ''}`}
      role="group"
      aria-label={`More photos, ${row ? 'second' : 'first'} row`}
      // under reduced motion the row scrolls sideways instead of drifting: keep it reachable by keyboard
      tabIndex={focusable ? 0 : undefined}
      style={{ '--drift-dur': row ? '140s' : '120s' } as CSSProperties}
    >
      <div className="drift-track">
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
          <h3 className="more-head">More from the trail</h3>
          {/* WCAG 2.2.2: anything that moves for more than 5s gets a pause. The label carries the state. */}
          <button className="chip-btn" type="button" id="drift-toggle" onClick={() => setPaused((p) => !p)}>{paused ? 'Play' : 'Pause'}</button>
        </div>
        <div id="drifts" className={paused ? 'drifting-paused' : undefined}>
          {driftRows.map((photos, row) => <DriftRow key={row} photos={photos} row={row} focusable={still} />)}
        </div>
      </div>
    </section>
  );
}
