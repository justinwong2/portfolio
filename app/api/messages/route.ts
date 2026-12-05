import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { Filter } from 'bad-words';
import { db } from '@/lib/db';
import { messages } from '@/lib/schema';
import { newEditToken } from '@/lib/edit-token';
import { clientIp, isRateLimited } from '@/lib/rate-limit';
import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH, parseStone } from '@/lib/stones';

const filter = new Filter();
const RATE_LIMIT_MAX = 3; // notes per minute

// The old post-it columns are still NOT NULL in the database (see lib/schema.ts).
const LEGACY_POST_IT = { authorEmail: '', positionX: 50, positionY: 50, rotation: 0 };

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    if (isRateLimited(`note:${clientIp(request)}`, RATE_LIMIT_MAX)) {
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

    const edit = newEditToken();
    const [saved] = await db
      .insert(messages)
      .values({ authorName: name, content: note, ...stone, editToken: edit.hash, ...LEGACY_POST_IT })
      .returning({ id: messages.id });

    revalidatePath('/'); // the page is cached; show the new stone to the next visitor
    // the token lets this visitor move or remove the stone until they leave the page (app/api/messages/[id])
    return NextResponse.json({ id: saved.id, token: edit.token }, { status: 201 });
  } catch (error) {
    console.error('Failed to save note:', error);
    return NextResponse.json(
      { error: 'Your note could not be saved. Try again in a moment.' },
      { status: 500 }
    );
  }
}
