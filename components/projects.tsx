'use client';

/* eslint-disable @next/next/no-img-element -- pre-sized .webp screenshots, shown whole at their own aspect ratio */
import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { projects, type Project } from '@/data/projects';
import { useDetail } from './detail-dialog';
import { ArrowLeft, ArrowOut, ArrowRight, NewTab } from './icons';
import { SectionHead } from './section-head';
import { Swap } from './swap';

const pad = (n: number) => String(n).padStart(2, '0');
const HUES = [150, 200, 30, 260, 95, 340]; // card tint behind each screenshot

/** Spotlight carousel (picture, text, prev/next, swipe, arrow keys) with an index of every project below. */
export function Projects() {
  const [at, setAt] = useState(0);
  const [dir, setDir] = useState(0);
  const swipeFrom = useRef<number | null>(null);
  const openDetail = useDetail();

  const go = (i: number, hint?: number) => {
    const next = (i + projects.length) % projects.length;
    if (next === at) return;
    setDir(hint ?? Math.sign(i - at));
    setAt(next);
  };
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('a,input,textarea')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
  };

  const pane = (p: Project, i: number) => (
    <>
      <p className="kicker"><span>{pad(i + 1)} / {pad(projects.length)}</span><span>{p.year}</span><span>{p.kind}</span></p>
      <h3>{p.title}</h3>
      <p className="sub">{p.subtitle}</p>
      <p className="desc">{p.description}</p>
      <p className="learnt"><strong>What I learnt:</strong> {p.learnt}</p>
      <ul className="tags" aria-label="Tags">{p.tags.map((t) => <li key={t}>{t}</li>)}</ul>
      <div className="links">
        <button
          className="text-link"
          type="button"
          onClick={(e) => openDetail({
            meta: [p.subtitle, p.year, p.role],
            title: p.title,
            writeup: p.writeup,
            tags: p.tags,
            links: [...(p.githubUrl ? [{ href: p.githubUrl, label: 'GitHub repo' }] : []), ...(p.demoUrl ? [{ href: p.demoUrl, label: 'Live demo' }] : [])],
          }, e.currentTarget)}
        >
          <span>Read the writeup</span><ArrowRight />
        </button>
        {p.githubUrl && (
          <a className="text-link" href={p.githubUrl} target="_blank" rel="noopener noreferrer"><span>GitHub</span><NewTab /><ArrowOut /></a>
        )}
      </div>
    </>
  );

  return (
    <section className="block" id="projects" aria-labelledby="proj-title">
      <div className="wrap">
        <SectionHead id="proj-title" waypoint="Waypoint 03" title="Projects" />
        <div className="spot reveal" role="region" aria-roledescription="carousel" aria-label="Projects" onKeyDown={onKey}>
          <div>
            <div
              className="spot-visual"
              onPointerDown={(e) => { swipeFrom.current = e.clientX; }}
              onPointerUp={(e) => {
                if (swipeFrom.current == null) return;
                const dx = e.clientX - swipeFrom.current; swipeFrom.current = null;
                if (Math.abs(dx) > 48) go(at + (dx < 0 ? 1 : -1));
              }}
              onPointerCancel={() => { swipeFrom.current = null; }}
            >
              {projects.map((p, i) => (
                <div key={p.id} className={`ph${i === at ? ' is-on' : ''}${p.image ? ' has-img' : ''}`} style={{ '--h': HUES[i % HUES.length] } as CSSProperties} aria-hidden="true">
                  {p.image
                    ? <img src={p.image} alt="" loading="lazy" decoding="async" />
                    : <><span className="num">{pad(i + 1)}</span><span className="soon">Screenshot coming soon</span></>}
                </div>
              ))}
            </div>
            <div className="spot-ctrl">
              <button className="round" type="button" aria-label="Previous project" onClick={() => go(at - 1, -1)}><ArrowLeft /></button>
              <button className="round" type="button" aria-label="Next project" onClick={() => go(at + 1, 1)}><ArrowRight /></button>
              <div className="dots" aria-hidden="true">{projects.map((p, i) => <span key={p.id} className={i === at ? 'on' : undefined} />)}</div>
            </div>
          </div>
          <Swap className="spot-text" active={at} dir={dir} panes={projects.map(pane)} />
          <p className="visually-hidden" role="status">{`Project ${at + 1} of ${projects.length}: ${projects[at].title}`}</p>
        </div>
        <p className="index-head reveal">All projects</p>
        <ul className="index reveal">
          {projects.map((p, i) => (
            <li key={p.id}>
              <button type="button" aria-current={i === at} onClick={() => go(i)}>
                <span className="n">{pad(i + 1)}</span>
                <span className="t">{p.title}</span>
                <span className="s">{p.indexSubtitle ?? p.subtitle}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
