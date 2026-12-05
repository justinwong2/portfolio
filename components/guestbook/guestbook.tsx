import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH, type Stone } from '@/lib/stones';
import { SectionHead } from '../section-head';
import { GardenMount } from './garden-mount';

const countText = (n: number) => (n ? `${n} ${n === 1 ? 'stone' : 'stones'} in the garden` : 'No stones yet');

/** The guestbook: a zen garden where each note is a stone. This renders the garden's frame and every note as a
    plain list; lib/garden/zen-garden.js (mounted by GardenMount) reads the list and draws the stones. */
export function Guestbook({ stones }: { stones: Stone[] }) {
  return (
    <section className="block" id="guestbook" aria-labelledby="gb-title">
      <div className="wrap">
        <SectionHead id="gb-title" waypoint="Summit log" title="Guestbook" />
        <div className="zg" data-light="auto" data-weather="auto">
          <div className="zg-bar">
            <span className="zg-countwrap"><span className="zg-count">{countText(stones.length)}</span><span className="zg-plus" aria-hidden="true">+1</span></span>
            <span className="zg-tip" />
          </div>

          <div className="zg-garden">
            <canvas tabIndex={0} role="application" aria-label="Zen garden. Each stone carries a visitor's name; their notes are in the list under the garden." aria-describedby="zg-status zg-hint" />
            <noscript><p className="zg-nojs"><span>This garden is drawn with JavaScript, which is off.</span> <span>Every note is still in the list below.</span></p></noscript>
            <div className="zg-bubble" role="tooltip" hidden><span className="zg-seal" aria-hidden="true" /><p /><small /></div>
            <div className="zg-tools">
              <div className="zg-grp zg-turn" hidden>
                <button type="button" className="zg-rotl" aria-label="Turn stone left" title="Turn left"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 4v6h6" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" /></svg></button>
                <button type="button" className="zg-rotr" aria-label="Turn stone right" title="Turn right"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 4v6h-6" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg></button>
              </div>
              <div className="zg-grp">
                <button type="button" className="zg-light" data-next="day" aria-label="Let the day in" title="Day">
                  <svg className="i-dawn" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 17a5 5 0 0 0-10 0" /><path d="M12 8V4.5M4.9 9.9l1.8 1.8M19.1 9.9l-1.8 1.8M2 17h2.5M19.5 17H22M4 21h16" /></svg>
                  <svg className="i-day" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></svg>
                  <svg className="i-dusk" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 17a5 5 0 0 0-10 0" /><path d="M12 3.5v6M9.5 7 12 9.5 14.5 7M2 17h2.5M19.5 17H22M4 21h16" /></svg>
                  <svg className="i-night" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
                </button>
                <button type="button" className="zg-sky" data-next="rain" aria-label="Let it rain" title="Rain">
                  <svg className="i-rain" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 15.5a4 4 0 0 1-.4-7.98 5.5 5.5 0 0 1 10.63 1.2A3.5 3.5 0 0 1 17 15.5" /><path d="M8.5 18.5l-.8 2M12.4 17.5l-.8 2M16.3 18.5l-.8 2" /></svg>
                  <svg className="i-snow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" /><path d="M9.8 4.8 12 7l2.2-2.2M9.8 19.2 12 17l2.2 2.2" /></svg>
                  <svg className="i-clear" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 17a4 4 0 0 1-.4-7.98 5.5 5.5 0 0 1 10.63 1.2A3.5 3.5 0 0 1 17 17z" /><path d="M4 4l16 16" /></svg>
                </button>
              </div>
              <div className="zg-grp zg-zoom">
                <button type="button" className="zg-zoomout" aria-label="Zoom out" title="Zoom out"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg></button>
                <button type="button" className="zg-zoomin" aria-label="Zoom in" title="Zoom in"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg></button>
                <button type="button" className="zg-zoomreset" aria-label="Show the whole garden" title="Whole garden"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M3 16v3a2 2 0 0 0 2 2h3" /></svg></button>
              </div>
            </div>
          </div>

          <p className="zg-status" id="zg-status" role="status" aria-live="polite">Hover a stone to read its note.</p>
          {/* Shown once the visitor has a stone of their own. It lasts until the page is reloaded. */}
          <div className="zg-mine" hidden>
            <button type="button" className="zg-move">Move my stone</button>
            <button type="button" className="zg-remove">Remove my stone</button>
          </div>

          {/* One stage, two acts: write the note, then (with the stone in hand) place it. Both share the space, so nothing below moves. */}
          <div className="zg-stage">
            <form className="zg-form">
              <div><label htmlFor="zg-name">Your name</label><input className="zg-name" id="zg-name" maxLength={MAX_NAME_LENGTH} autoComplete="given-name" enterKeyHint="next" placeholder="What should we call you?" required /></div>
              <div><div className="zg-lrow"><label htmlFor="zg-message">Your note</label><span className="zg-chars" id="zg-chars">0 / {MAX_NOTE_LENGTH}</span></div><input className="zg-message" id="zg-message" maxLength={MAX_NOTE_LENGTH} autoComplete="off" enterKeyHint="go" placeholder={`Say hi in ${MAX_NOTE_LENGTH} characters or less`} required aria-describedby="zg-chars" /></div>
              <button className="zg-make" type="submit">Make my stone</button>
            </form>
            <div className="zg-place">
              <p className="zg-hint" id="zg-hint" />
              <div className="zg-acts">
                <button className="zg-auto" type="button">Place it for me</button>
                <button className="zg-redo" type="button">Change my note</button>
              </div>
            </div>
          </div>

          {/* Every note, as text. data-stone is where its stone rests: x, y, angle, width, height, seed (garden units). */}
          <details>
            <summary>Read every note as a list</summary>
            <ul className="zg-list">
              {stones.map((s) => (
                <li key={s.id} data-stone={[s.x, s.y, s.angle, s.w, s.h, s.seed].join(',')} data-date={s.date}><b>{s.name}</b> <q>{s.note}</q></li>
              ))}
            </ul>
          </details>
          <GardenMount />
        </div>
      </div>
    </section>
  );
}
