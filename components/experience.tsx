'use client';

/* eslint-disable @next/next/no-img-element -- tiny local logos; nothing for the image optimizer to do */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { experiences, formatPeriod, formatYearMonth, monthName, type Experience as Job, type YearMonth } from '@/data/experiences';
import { useDetail } from './detail-dialog';
import { ArrowLeft, ArrowRight } from './icons';
import { SectionHead } from './section-head';
import { Swap } from './swap';

// The timeline is measured in months since January of the first job's year.
const BASE_YEAR = Math.min(...experiences.map((j) => j.start.y));
const months = ({ y, m }: YearMonth) => (y - BASE_YEAR) * 12 + (m - 1);
const span = (j: Job) => ({ s: months(j.start), e: months(j.end) + 1 });
const LAST = Math.max(...experiences.map((j) => span(j).e));
const ALL: [number, number] = [0, LAST];
const TICKS = Array.from({ length: LAST + 2 }, (_, k) => k); // one per month, one month past the end
const pct = (m: number, [a, b]: [number, number]) => `${(((m - a) / (b - a)) * 100).toFixed(3)}%`;

function Logo({ job }: { job: Job }) {
  return (
    <span className={`logo${job.logoWide ? ' wide' : ''}`} aria-hidden="true">
      <img src={job.logo} alt="" width={48} height={48} />
    </span>
  );
}

/** A timeline that zooms into a job: the track above, an overview list or one job's detail below. */
export function Experience() {
  const [job, setJob] = useState<number | null>(null); // null = all time
  const [dir, setDir] = useState(0);
  const [now, setNow] = useState<number | null>(null); // set after mount, so server and client render the same
  const spans = useRef<(HTMLButtonElement | null)[]>([]);
  const openDetail = useDetail();

  useEffect(() => { const d = new Date(); setNow(months({ y: d.getFullYear(), m: d.getMonth() + 1 }) + d.getDate() / 31); }, []);

  const zoomed = job != null;
  const range: [number, number] = zoomed ? [span(experiences[job]).s - 1, span(experiences[job]).e + 1] : ALL;
  const go = (i: number | null) => { setDir(i != null && job != null ? Math.sign(i - job) : 0); setJob(i); };
  const nowAt = now == null ? null : (now - range[0]) / (range[1] - range[0]);

  const overview = (
    <ul className="tl-overview">
      {experiences.map((j, i) => (
        <li key={j.id}>
          {/* the row's own job button on the track takes focus, since this list is about to be hidden */}
          <button type="button" onClick={() => { go(i); spans.current[i]?.focus({ preventScroll: true }); }}>
            <Logo job={j} />
            <span className="co">{j.company}</span>
            <span className="pd">{formatPeriod(j)}</span>
            <span className="ro">{j.role}</span>
            <span className="go"><ArrowRight /></span>
          </button>
        </li>
      )).reverse()}
    </ul>
  );

  const jobPane = (j: Job) => (
    <div className="job">
      <div>
        <p className="kicker"><span>{formatPeriod(j)}</span><span>{j.location}</span></p>
        <div className="job-title"><Logo job={j} /><h3>{j.company}</h3></div>
        <p className="role">{j.role}</p>
        <p className="desc">{j.summary}</p>
        <ul className="tags" aria-label="Tags">{j.tags.map((t) => <li key={t}>{t}</li>)}</ul>
        <div className="links">
          <button
            className="text-link"
            type="button"
            onClick={(e) => openDetail({ meta: [formatPeriod(j), j.location], title: j.company, role: j.role, writeup: j.writeup, links: [{ href: j.url, label: 'Company site' }] }, e.currentTarget)}
          >
            <span>Read the writeup</span><ArrowRight />
          </button>
        </div>
      </div>
      <div>
        <p className="hl-head">Highlights</p>
        {j.highlights.length
          ? <ul className="hl">{j.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
          : <p className="desc">{j.note ?? 'Writeup in progress.'}</p>}
      </div>
    </div>
  );

  return (
    <section className="block" id="experience" aria-labelledby="exp-title">
      <div className="wrap">
        <SectionHead id="exp-title" waypoint="Waypoint 02" title="Experience" />
        <div className="reveal">
          <div className={`tl${zoomed ? ' zoomed' : ''}`}>
            <div className="tl-head">
              <p className="tl-range">
                {zoomed ? formatPeriod(experiences[job]) : `${monthName(1)} ${BASE_YEAR} – ${formatYearMonth(experiences[experiences.length - 1].end)}`}
              </p>
              <div className="tl-nav">
                <button className="chip-btn" type="button" disabled={!zoomed} onClick={() => go(null)}>All time</button>
                <button className="round" type="button" aria-label="Earlier job" disabled={job === 0} onClick={() => go(zoomed ? job - 1 : experiences.length - 1)}><ArrowLeft /></button>
                <button className="round" type="button" aria-label="Later job" disabled={job === experiences.length - 1} onClick={() => go(zoomed ? job + 1 : 0)}><ArrowRight /></button>
              </div>
            </div>
            <div className="tl-track">
              <div className="tl-line" />
              {TICKS.map((k) => {
                const year = k % 12 === 0, edgeL = k === range[0], edgeR = k === range[1];
                // labels at the very ends would be clipped: pin them inward, or hide the padding months when zoomed
                const cls = `tl-tick${year ? ' year' : ''}${edgeL ? ' edge-l' : ''}${edgeR ? ' edge-r' : ''}${zoomed && (edgeL || edgeR) ? ' off' : ''}`;
                return (
                  <div key={k} className={cls} style={{ left: pct(k, range), opacity: k < range[0] - 0.01 || k > range[1] + 0.01 ? 0 : 1 }}>
                    <b>{year ? `${monthName(1)} ${BASE_YEAR + k / 12}` : monthName(k + 1)}</b>
                  </div>
                );
              })}
              {experiences.map((j, i) => {
                const { s, e } = span(j);
                return (
                  <button
                    key={j.id}
                    ref={(el) => { spans.current[i] = el; }}
                    className="tl-span"
                    type="button"
                    aria-pressed={job === i}
                    style={{ left: pct(s, range), width: `calc(${pct(e, range)} - ${pct(s, range)})` }}
                    onClick={() => go(job === i ? null : i)}
                  >
                    <span className="nm">
                      {j.abbr ? <><span className="full">{j.company}</span><span className="abbr" aria-hidden="true">{j.abbr}</span></> : j.company}
                    </span>
                    <span className="dur">{j.duration}</span>
                    <span className="visually-hidden">, {formatPeriod(j)}. Zoom in</span>
                  </button>
                );
              })}
              {nowAt != null && (
                // the label hides where the track edge would cut it
                <div className={`tl-now${nowAt < 0.06 || nowAt > 0.94 ? ' edge' : ''}`} style={{ left: `${(nowAt * 100).toFixed(3)}%` } as CSSProperties}><b>Now</b></div>
              )}
            </div>
            <Swap className="tl-detail" active={zoomed ? job + 1 : 0} dir={dir} panes={[overview, ...experiences.map(jobPane)]} />
            <p className="visually-hidden" role="status">{zoomed ? `Showing ${experiences[job].company}, ${formatPeriod(experiences[job])}` : ''}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
