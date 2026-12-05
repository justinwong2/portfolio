'use client';

import { useEffect, useRef } from 'react';

interface PlacedStone { name: string; note: string; x: number; y: number; angle: number; w: number; h: number; seed: number }
/** What the server hands back for a saved stone. It lives only in this page's memory: reload, and the stone is fixed. */
interface Saved { id: number; token: string }

const OFFLINE = 'Check your connection and try again.';

/** Sends one change to the messages API. Resolves to the reply, or to a sentence saying why it failed. */
async function send(url: string, method: string, body: unknown, fallback: string): Promise<{ data: Record<string, unknown> } | { why: string }> {
  try {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { data } : { why: typeof data.error === 'string' && data.error ? data.error : fallback };
  } catch {
    return { why: `${fallback} ${OFFLINE}` };
  }
}

/** Loads the garden (scene painter, stones, physics) once the guestbook is near the viewport and mounts it on the
    surrounding .zg block. A stone the visitor places is saved through the messages API, and can be moved or
    removed through it until the page is reloaded. */
export function GardenMount() {
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = anchor.current?.closest('.zg') as HTMLElement | null;
    if (!root || root.dataset.mounted) return; // the garden has no teardown: mount it once per page
    const status = root.querySelector('.zg-status');

    const onPlaced = async (stone: PlacedStone): Promise<Saved | null> => {
      const res = await send('/api/messages', 'POST', stone, 'Your note could not be saved.');
      if ('why' in res) {
        if (status) status.textContent = `${res.why} Your stone is only on this screen for now.`;
        return null;
      }
      return { id: Number(res.data.id), token: String(res.data.token) };
    };
    const onMoved = async ({ id, token, x, y, angle }: Saved & { x: number; y: number; angle: number }) => {
      const res = await send(`/api/messages/${id}`, 'PATCH', { token, x, y, angle }, 'Your stone could not be moved.');
      return 'why' in res ? res.why : '';
    };
    const onRemoved = async ({ id, token }: Saved) => {
      const res = await send(`/api/messages/${id}`, 'DELETE', { token }, 'Your stone could not be removed.');
      return 'why' in res ? res.why : '';
    };

    const mount = async () => {
      if (root.dataset.mounted) return;
      root.dataset.mounted = 'true';
      const [{ mountZenGarden }, matter] = await Promise.all([import('@/lib/garden/zen-garden'), import('matter-js')]);
      mountZenGarden(root, { Matter: (matter as { default?: unknown }).default ?? matter, onPlaced, onMoved, onRemoved });
    };

    if (!('IntersectionObserver' in window)) { mount(); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { io.disconnect(); mount(); } }, { rootMargin: '1500px 0px' });
    io.observe(root);
    return () => io.disconnect();
  }, []);

  return <span ref={anchor} hidden />;
}
