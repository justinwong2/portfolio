'use client';

import { useEffect, useRef } from 'react';

interface PlacedStone { name: string; note: string; x: number; y: number; angle: number; w: number; h: number; seed: number }

/** Loads the garden (scene painter, stones, physics) once the guestbook is near the viewport and mounts it on the
    surrounding .zg block. A stone the visitor places is saved through the messages API. */
export function GardenMount() {
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = anchor.current?.closest('.zg') as HTMLElement | null;
    if (!root || root.dataset.mounted) return; // the garden has no teardown: mount it once per page
    const status = root.querySelector('.zg-status');

    const save = async (stone: PlacedStone) => {
      try {
        const res = await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(stone) });
        if (res.ok) return;
        const { error } = await res.json().catch(() => ({ error: '' }));
        if (status) status.textContent = `${error || 'Your note could not be saved.'} Your stone is only on this screen for now.`;
      } catch {
        if (status) status.textContent = 'Your note could not be saved. Check your connection, refresh and place it again.';
      }
    };

    const mount = async () => {
      if (root.dataset.mounted) return;
      root.dataset.mounted = 'true';
      const [{ mountZenGarden }, matter] = await Promise.all([import('@/lib/garden/zen-garden'), import('matter-js')]);
      mountZenGarden(root, { Matter: (matter as { default?: unknown }).default ?? matter, onPlaced: save });
    };

    if (!('IntersectionObserver' in window)) { mount(); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { io.disconnect(); mount(); } }, { rootMargin: '1500px 0px' });
    io.observe(root);
    return () => io.disconnect();
  }, []);

  return <span ref={anchor} hidden />;
}
