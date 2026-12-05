import { asc } from 'drizzle-orm';
import { db } from './db';
import { messages } from './schema';

/** One guestbook note and the stone that carries it. Geometry is in garden units (1600 × 900). */
export interface Stone {
  id: number;
  name: string;
  note: string;
  /** "Dec 2026" */
  date: string;
  x: number;
  y: number;
  angle: number;
  w: number;
  h: number;
  seed: number;
}

export const MAX_NAME_LENGTH = 30;
export const MAX_NOTE_LENGTH = 50;

// The garden is 1600 × 900 units; stones are cut between these sizes (lib/garden/zen-garden.js).
const inRange = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

/** Where a stone rests. It comes from the visitor's browser, so every number is checked. */
export function parsePlace(body: Record<string, unknown> | null | undefined) {
  const { x, y, angle } = body ?? {};
  if (!inRange(x, 0, 1600) || !inRange(y, 0, 900) || !inRange(angle, -1000, 1000)) return null;
  return { stoneX: x, stoneY: y, stoneAngle: angle };
}

/** A whole new stone: where it rests, how big it is, and the seed its rock and shape come from. */
export function parseStone(body: Record<string, unknown> | null | undefined) {
  const place = parsePlace(body);
  const { w, h, seed } = body ?? {};
  if (!place || !inRange(w, 40, 160) || !inRange(h, 20, 70) || !inRange(seed, 1, 2_000_000) || !Number.isInteger(seed)) return null;
  return { ...place, stoneW: w, stoneH: h, stoneSeed: seed };
}

/* Resting places for notes that predate the garden: each is a stone lying flat on open ground, clear of the
   others, so later stones can be stacked on top. Assigned in the order the notes were written.
   A stone's rock and shape follow from its seed (lib/garden/zen-scene.js), so these were seated for those seeds:
   change the rocks there and they need seating again. */
const LEGACY_SPOTS: Omit<Stone, 'id' | 'name' | 'note' | 'date'>[] = [
  { x: 840.0, y: 675.7, angle: 0.008, w: 98, h: 44, seed: 95 },     // marble, on the crown of the bridge
  { x: 336.0, y: 710.2, angle: -0.006, w: 138, h: 50, seed: 208 },  // sandstone
  { x: 542.0, y: 745.7, angle: 0.009, w: 120, h: 52, seed: 7 },     // granite
  { x: 1122.0, y: 750.1, angle: 0.004, w: 108, h: 44, seed: 26 },   // redrock
  { x: 1304.0, y: 713.4, angle: -0.002, w: 118, h: 50, seed: 38 },  // basalt
];

const formatDate = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'Asia/Singapore' });

/** Every note that has (or can be given) a stone, oldest first. Never throws: the page renders without the
    guestbook's notes rather than failing when the database is unreachable. */
export async function getStones(): Promise<Stone[]> {
  try {
    const rows = await db
      .select({
        id: messages.id, name: messages.authorName, note: messages.content, createdAt: messages.createdAt,
        x: messages.stoneX, y: messages.stoneY, angle: messages.stoneAngle, w: messages.stoneW, h: messages.stoneH, seed: messages.stoneSeed,
      })
      .from(messages)
      .orderBy(asc(messages.createdAt), asc(messages.id));

    let legacy = 0;
    return rows.flatMap((r): Stone[] => {
      const base = { id: r.id, name: r.name, note: r.note, date: formatDate(r.createdAt) };
      if (r.x != null && r.y != null && r.angle != null && r.w != null && r.h != null && r.seed != null) {
        return [{ ...base, x: r.x, y: r.y, angle: r.angle, w: r.w, h: r.h, seed: r.seed }];
      }
      const spot = LEGACY_SPOTS[legacy++];
      return spot ? [{ ...base, ...spot }] : [];
    });
  } catch (error) {
    console.error('Failed to load guestbook notes:', error);
    return [];
  }
}
