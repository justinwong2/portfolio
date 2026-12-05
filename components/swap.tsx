'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

const EASE_IO = 'cubic-bezier(0.65,0,0.35,1)';
const EASE_IN = 'cubic-bezier(0.4,0,1,1)';

/** Shows one of several panes. All of them stay in the DOM, stacked in one grid cell, so the box is always as
    tall as its tallest pane and switching never moves the page. The old pane blurs out fast while the new one
    rises in from the direction of travel (dir -1 / 0 / 1). */
export function Swap({ active, dir = 0, panes, className = '' }: { active: number; dir?: number; panes: ReactNode[]; className?: string }) {
  const els = useRef<(HTMLDivElement | null)[]>([]);
  const shown = useRef(active);

  useLayoutEffect(() => {
    const from = shown.current;
    if (from === active) return;
    shown.current = active;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const out = els.current[from], into = els.current[active], dx = dir * 16;
    [out, into].forEach((el) => el?.getAnimations().forEach((a) => a.cancel()));
    out?.animate(
      [
        { opacity: 1, transform: 'none', filter: 'blur(0px)', visibility: 'visible' },
        { opacity: 0, transform: `translate(${-dx}px,-4px)`, filter: 'blur(2px)', visibility: 'visible' },
      ],
      { duration: 200, easing: EASE_IN },
    );
    into?.animate(
      [
        { opacity: 0, transform: `translate(${dx}px,8px)`, filter: 'blur(2px)' },
        { opacity: 1, transform: 'none', filter: 'blur(0px)' },
      ],
      { duration: 360, delay: 90, easing: EASE_IO, fill: 'backwards' },
    );
  }, [active, dir]);

  return (
    <div className={`swap ${className}`.trim()}>
      {panes.map((pane, i) => (
        <div
          key={i}
          ref={(el) => { els.current[i] = el; }}
          className={i === active ? 'pane' : 'pane is-off'}
          aria-hidden={i === active ? undefined : true}
          // inert keeps hidden panes out of the tab order (React 18 passes the attribute through as a string)
          {...(i === active ? {} : ({ inert: '' } as object))}
        >
          {pane}
        </div>
      ))}
    </div>
  );
}
