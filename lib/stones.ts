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

/* Resting places for notes that predate the garden: each is a stone lying flat on open ground, clear of the
   others, so later stones can be stacked on top. Assigned in the order the notes were written. */
const LEGACY_SPOTS: Omit<Stone, 'id' | 'name' | 'note' | 'date'>[] = [
  { x: 840.0, y: 676.6, angle: -0.009, w: 98, h: 44, seed: 25 },
  { x: 336.0, y: 711.0, angle: 0.004, w: 138, h: 50, seed: 87 },
  { x: 542.0, y: 746.5, angle: 0.014, w: 120, h: 52, seed: 8 },
  { x: 1122.0, y: 749.6, angle: -0.005, w: 108, h: 44, seed: 78 },
  { x: 1304.0, y: 712.4, angle: -0.025, w: 118, h: 50, seed: 13 },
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
