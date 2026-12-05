'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowOut, NewTab } from './icons';

export interface Detail {
  /** Small uppercase line above the title; the first item is tinted. */
  meta: string[];
  title: string;
  role?: string;
  /** Blank lines split paragraphs; lines starting with "- " become a list. */
  writeup: string;
  tags?: string[];
  links: { href: string; label: string }[];
}

const DetailContext = createContext<(detail: Detail, trigger: HTMLElement) => void>(() => {});

/** Opens the writeup dialog; focus returns to `trigger` when it closes. */
export const useDetail = () => useContext(DetailContext);

function Writeup({ text }: { text: string }) {
  const blocks: (string | string[])[] = [];
  let list: string[] | null = null;
  for (const line of text.split('\n').map((l) => l.trim())) {
    if (!line) { list = null; continue; }
    if (line.startsWith('- ')) {
      if (!list) { list = []; blocks.push(list); }
      list.push(line.slice(2));
    } else { list = null; blocks.push(line); }
  }
  return (
    <>
      {blocks.map((b, i) => (Array.isArray(b)
        ? <ul key={i}>{b.map((li, k) => <li key={k}>{li}</li>)}</ul>
        : <p key={i}>{b}</p>))}
    </>
  );
}

export function DetailProvider({ children }: { children: ReactNode }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const closing = useRef(false);

  const open = useCallback((d: Detail, from: HTMLElement) => { trigger.current = from; setDetail({ ...d }); }, []);

  useEffect(() => {
    const dlg = dialog.current;
    if (!detail || !dlg) return;
    dlg.classList.remove('closing');
    if (!dlg.open) dlg.showModal();
    if (body.current) body.current.scrollTop = 0;
    closeBtn.current?.focus();
  }, [detail]);

  // the exit animation runs first; the dialog closes when it ends
  const close = useCallback(() => {
    const dlg = dialog.current;
    if (!dlg || !dlg.open || closing.current) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { dlg.close(); return; }
    closing.current = true;
    dlg.classList.add('closing');
    const done = () => { if (!closing.current) return; closing.current = false; dlg.classList.remove('closing'); dlg.close(); };
    dlg.addEventListener('animationend', function end(e) { if (e.target !== dlg) return; dlg.removeEventListener('animationend', end); done(); });
    setTimeout(done, 500); // safety
  }, []);

  const ctx = useMemo(() => open, [open]);

  return (
    <DetailContext.Provider value={ctx}>
      {children}
      <dialog
        className="detail"
        ref={dialog}
        aria-labelledby="dlg-title"
        onCancel={(e) => { e.preventDefault(); close(); }}
        onClick={(e) => { if (e.target === dialog.current) close(); }}
        onClose={() => { trigger.current?.focus(); trigger.current = null; }}
      >
        <div className="dlg">
          <div className="dlg-head">
            <p className="ch-meta">
              {detail?.meta.map((m, i) => <span key={i} className={i === 0 && detail.tags ? 'place' : undefined}>{m}</span>)}
            </p>
            <h2 id="dlg-title">{detail?.title}</h2>
            {detail?.role && <p className="role">{detail.role}</p>}
            <button className="dlg-close" type="button" ref={closeBtn} aria-label="Close details" onClick={close}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 4l10 10M14 4 4 14" /></svg>
            </button>
          </div>
          <div className="dlg-body" ref={body}>
            {detail && <Writeup text={detail.writeup} />}
            {detail?.tags && <ul className="tags" aria-label="Tags">{detail.tags.map((t) => <li key={t}>{t}</li>)}</ul>}
            {detail && detail.links.length > 0 && (
              <div className="dlg-links">
                {detail.links.map((l) => (
                  <a key={l.href} className="btn btn-ghost" href={l.href} target="_blank" rel="noopener noreferrer">{l.label}<NewTab /> <ArrowOut size={14} /></a>
                ))}
              </div>
            )}
          </div>
        </div>
      </dialog>
    </DetailContext.Provider>
  );
}
