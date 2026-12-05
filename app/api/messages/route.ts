import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { Filter } from 'bad-words';
import { db } from '@/lib/db';
import { messages } from '@/lib/schema';
import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH } from '@/lib/stones';

const filter = new Filter();

// Simple in-memory rate limiting (resets on server restart)
// For production, consider using Redis or Upstash
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 3; // 3 messages per minute

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip);

  if (!record || now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return false;
  }

  if (record.count >= RATE_LIMIT_MAX) {
    return true;
  }

  record.count++;
  return false;
}

// The garden is 1600 × 900 units; stones are cut between these sizes (lib/garden/zen-garden.js).
const inRange = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

/** The stone's resting place and shape come from the visitor's browser, so every number is checked. */
function parseStone(body: Record<string, unknown>) {
  const { x, y, angle, w, h, seed } = body;
  if (!inRange(x, 0, 1600) || !inRange(y, 0, 900) || !inRange(angle, -1000, 1000)) return null;
  if (!inRange(w, 40, 160) || !inRange(h, 20, 70) || !inRange(seed, 1, 2_000_000) || !Number.isInteger(seed)) return null;
  return { stoneX: x, stoneY: y, stoneAngle: angle, stoneW: w, stoneH: h, stoneSeed: seed };
}

// The old post-it columns are still NOT NULL in the database (see lib/schema.ts).
const LEGACY_POST_IT = { authorEmail: '', positionX: 50, positionY: 50, rotation: 0 };

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // The IP is used for rate limiting only; it is never stored.
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0] ||
               request.headers.get('x-real-ip') ||
               'unknown';

    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: 'Too many notes at once. Wait a minute and try again.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const note = typeof body?.note === 'string' ? body.note.trim() : '';

    if (!name) {
      return NextResponse.json({ error: 'Add your name first.' }, { status: 400 });
    }
    if (name.length > MAX_NAME_LENGTH) {
      return NextResponse.json({ error: `Keep your name to ${MAX_NAME_LENGTH} characters or fewer.` }, { status: 400 });
    }
    if (!note) {
      return NextResponse.json({ error: 'Add a short note first.' }, { status: 400 });
    }
    if (note.length > MAX_NOTE_LENGTH) {
      return NextResponse.json({ error: `Keep your note to ${MAX_NOTE_LENGTH} characters or fewer.` }, { status: 400 });
    }
    if (filter.isProfane(note) || filter.isProfane(name)) {
      return NextResponse.json({ error: 'Keep it friendly, then try again.' }, { status: 400 });
    }

    const stone = parseStone(body);
    if (!stone) {
      return NextResponse.json({ error: 'That stone could not be placed. Refresh the page and try again.' }, { status: 400 });
    }

    const [saved] = await db
      .insert(messages)
      .values({ authorName: name, content: note, ...stone, ...LEGACY_POST_IT })
      .returning({ id: messages.id });

    revalidatePath('/'); // the page is cached; show the new stone to the next visitor
    return NextResponse.json({ id: saved.id }, { status: 201 });
  } catch (error) {
    console.error('Failed to save note:', error);
    return NextResponse.json(
      { error: 'Your note could not be saved. Try again in a moment.' },
      { status: 500 }
    );
  }
}
