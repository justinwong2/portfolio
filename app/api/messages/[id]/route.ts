import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { and, eq, gt, isNotNull, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { EDIT_WINDOW_MINUTES, tokenMatches } from '@/lib/edit-token';
import { clientIp, isRateLimited } from '@/lib/rate-limit';
import { messages } from '@/lib/schema';
import { parsePlace } from '@/lib/stones';

const RATE_LIMIT_MAX = 20; // moves and removals per minute

type Row = typeof messages.$inferSelect;
type Outcome = { row: Row } | { error: NextResponse };

const refuse = (error: string, status: number) => ({ error: NextResponse.json({ error }, { status }) });

/** The stone this request may change: it exists, the token is the one handed out when it was placed, it is still
    inside the editing window, and no later stone is resting on it. */
async function ownStone(request: NextRequest, idParam: string, token: unknown): Promise<Outcome> {
  if (isRateLimited(`edit:${clientIp(request)}`, RATE_LIMIT_MAX)) return refuse('Too many changes at once. Wait a minute and try again.', 429);

  const id = Number(idParam);
  if (!Number.isInteger(id) || id < 1) return refuse('That stone could not be found.', 404);
  const [found] = await db
    .select({ row: messages, fresh: sql<boolean>`${messages.createdAt} > now() - make_interval(mins => ${EDIT_WINDOW_MINUTES})` })   // the database's own clock: it stamped the note
    .from(messages)
    .where(eq(messages.id, id));
  const row = found?.row;
  // one answer for "no such stone" and "not yours", so the reply does not reveal which ids exist
  if (!row || !tokenMatches(token, row.editToken)) return refuse('This stone can no longer be changed from here.', 403);
  if (!found.fresh) return refuse('This stone has settled in for good, so it can no longer be changed.', 403);

  // Placed stones do not fall: one with a later stone resting on it has to stay, or that stone would hang in the air.
  if (row.stoneX != null && row.stoneY != null && row.stoneW != null && row.stoneH != null) {
    const later = await db
      .select({ x: messages.stoneX, y: messages.stoneY, w: messages.stoneW, h: messages.stoneH })
      .from(messages)
      .where(and(gt(messages.id, id), isNotNull(messages.stoneX)));
    const top = row.stoneY - row.stoneH / 2;
    const pinned = later.some((o) => {
      if (o.x == null || o.y == null || o.w == null || o.h == null) return false;
      const foot = o.y + o.h / 2;
      return Math.abs(o.x - row.stoneX!) < (o.w + row.stoneW!) * 0.45 && o.y < row.stoneY! && foot > top - 6 && foot < row.stoneY! + 4;
    });
    if (pinned) return refuse('Someone has stacked a stone on yours, so it stays where it is.', 409);
  }
  return { row };
}

/** Move a stone the caller placed earlier in this visit. */
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }): Promise<NextResponse> {
  try {
    const body = await request.json().catch(() => ({}));
    const place = parsePlace(body);
    if (!place) return NextResponse.json({ error: 'That spot could not be saved. Put your stone somewhere else.' }, { status: 400 });

    const found = await ownStone(request, params.id, body?.token);
    if ('error' in found) return found.error;

    await db.update(messages).set(place).where(eq(messages.id, found.row.id));
    revalidatePath('/');
    return NextResponse.json({ id: found.row.id });
  } catch (error) {
    console.error('Failed to move stone:', error);
    return NextResponse.json({ error: 'Your stone could not be moved. Try again in a moment.' }, { status: 500 });
  }
}

/** Remove a note, and its stone, that the caller placed earlier in this visit. */
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }): Promise<NextResponse> {
  try {
    const body = await request.json().catch(() => ({}));
    const found = await ownStone(request, params.id, body?.token);
    if ('error' in found) return found.error;

    await db.delete(messages).where(eq(messages.id, found.row.id));
    revalidatePath('/');
    return NextResponse.json({ id: found.row.id });
  } catch (error) {
    console.error('Failed to remove stone:', error);
    return NextResponse.json({ error: 'Your stone could not be removed. Try again in a moment.' }, { status: 500 });
  }
}
