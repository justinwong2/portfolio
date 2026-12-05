'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { heroSlides } from '@/data/photos';
import { profile } from '@/data/profile';
import { ArrowDown } from './icons';

const HOLD = 7500, FADE = 1200; // hold each photo, then crossfade (the 1.04 → 1 settle is CSS)

/** Glass name card over a rotating park panorama.
    The slideshow pauses on its button (WCAG 2.2.2), while the pointer is over or focus is inside the card, and
    while the tab is hidden. It never advances before the next photo is decoded. Reduced motion: first photo only. */
export function Hero() {
  const [cur, setCur] = useState(0);
  const [fading, setFading] = useState<number | null>(null); // outgoing photo, kept under the incoming one for the fade
  const [userPaused, setUserPaused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [started, setStarted] = useState(false); // later photos wait for the page to finish loading
  const imgs = useRef<(HTMLImageElement | null)[]>([]);
  const show = useRef({ cur: 0, timer: 0, off: 0, startedAt: 0, remaining: HOLD + FADE, running: false, switching: false, user: false, hover: false, focus: false });
  const sync = useRef(() => {});

  useEffect(() => {
    const s = show.current;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const isPaused = () => s.user || s.hover || s.focus || document.hidden;

    const arm = (ms: number) => {
      clearTimeout(s.timer); s.timer = 0; s.remaining = ms; s.startedAt = performance.now();
      if (s.running && !isPaused()) s.timer = window.setTimeout(advance, ms);
    };
    async function advance() {
      s.timer = 0;
      const n = (s.cur + 1) % heroSlides.length;
      s.switching = true;
      try { await imgs.current[n]?.decode(); } catch { /* show it anyway once it has loaded */ }
      s.switching = false;
      if (!s.running) return;
      if (isPaused()) { s.remaining = 0; return; } // advance as soon as playback resumes
      const prev = s.cur;
      s.cur = n; setCur(n); setFading(prev);
      clearTimeout(s.off); s.off = window.setTimeout(() => setFading(null), FADE);
      arm(FADE + HOLD);
    }
    sync.current = () => {
      setPaused(s.running && isPaused());
      if (!s.running || s.switching) return;
      if (isPaused()) {
        if (s.timer) { clearTimeout(s.timer); s.timer = 0; s.remaining = Math.max(0, s.remaining - (performance.now() - s.startedAt)); }
      } else if (!s.timer) { s.startedAt = performance.now(); s.timer = window.setTimeout(advance, s.remaining); }
    };
    const start = () => { if (reduce.matches || heroSlides.length < 2) return; s.running = true; arm(FADE + HOLD); sync.current(); };
    const stop = () => { s.running = false; clearTimeout(s.timer); clearTimeout(s.off); s.timer = 0; s.cur = 0; setCur(0); setFading(null); setPaused(false); };
    const onMotion = () => (reduce.matches ? stop() : start());
    const onVisibility = () => sync.current();

    const onLoad = () => setStarted(true);
    if (document.readyState === 'complete') onLoad(); else window.addEventListener('load', onLoad, { once: true });
    document.addEventListener('visibilitychange', onVisibility);
    reduce.addEventListener('change', onMotion);
    start();
    return () => {
      window.removeEventListener('load', onLoad);
      document.removeEventListener('visibilitychange', onVisibility);
      reduce.removeEventListener('change', onMotion);
      s.running = false; clearTimeout(s.timer); clearTimeout(s.off); s.timer = 0;
    };
  }, []);

  const hold = (key: 'hover' | 'focus', on: boolean) => { show.current[key] = on; sync.current(); };

  return (
    <section className={`hero${paused ? ' is-paused' : ''}`} id="top" aria-labelledby="hero-title" data-slide={cur}>
      <div className="hero-photo">
        {/* only the photo on show, the one fading out and the next one up are in the page, so six photos never load at once */}
        {heroSlides.map((slide, i) => (i === 0 || (started && (i === cur || i === fading || i === (cur + 1) % heroSlides.length))) && (
          <Image
            key={slide.src}
            ref={(el) => { imgs.current[i] = el; }}
            className={`slide s${i + 1}${i === cur || i === fading ? ' is-on' : ''}${i === cur ? ' is-front' : ''}`}
            src={slide.src}
            alt={slide.alt}
            width={2048}
            height={1536}
            sizes="(max-width: 639px) 1200px, 100vw"
            priority={i === 0}
            aria-hidden={i === cur ? undefined : true}
          />
        ))}
      </div>
      <div className="wrap hero-inner">
        <div
          className="glass"
          onPointerEnter={() => hold('hover', true)}
          onPointerLeave={() => hold('hover', false)}
          onFocus={() => hold('focus', true)}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) hold('focus', false); }}
        >
          <div className="id-row">
            <Image className="avatar" src={profile.headshot} alt="" width={96} height={96} />
            <div className="id-text">
              <p className="status"><span className="dot" aria-hidden="true" />{profile.status}</p>
              <h1 id="hero-title">{profile.name}</h1>
              <p className="subtitle">{profile.subtitle}</p>
            </div>
          </div>
          <p className="intro">{profile.intro}</p>
          <div className="cta-row">
            <a className="btn btn-primary" href="#story">Read my story<ArrowDown /></a>
            <a className="btn btn-ghost" href="#field-notes">Field notes</a>
          </div>
        </div>
      </div>
      <p className="hero-caption" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
        <span className="cap-stack">
          {heroSlides.map((slide, i) => <span key={slide.src} className={`cap${i === cur ? ' is-on' : ''}`}>{slide.caption}</span>)}
        </span>
      </p>
      {/* the name stays "Pause…": aria-pressed carries the state */}
      <button
        className="slide-toggle"
        type="button"
        aria-label="Pause background slideshow"
        aria-pressed={userPaused}
        onClick={() => { show.current.user = !show.current.user; setUserPaused(show.current.user); sync.current(); }}
      >
        <svg className="i-pause" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.5" y="2.5" width="3" height="11" rx="1" /><rect x="9.5" y="2.5" width="3" height="11" rx="1" /></svg>
        <svg className="i-play" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.5 2.8v10.4a.8.8 0 0 0 1.2.7l8.3-5.2a.8.8 0 0 0 0-1.4L5.7 2.1a.8.8 0 0 0-1.2.7Z" /></svg>
      </button>
    </section>
  );
}
