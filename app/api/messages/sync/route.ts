import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase/admin';
import { COLLECTIONS } from '@/lib/firebase/client';

export const dynamic = 'force-dynamic';

function isNonEmptyId(val: unknown): val is string {
  return typeof val === 'string' && val.length >= 1 && val.length <= 128 && !val.includes('/');
}

function isValidHttpUrl(val: unknown): val is string {
  return (
    typeof val === 'string' &&
    val.length > 0 &&
    val.length <= 2048 &&
    !val.startsWith('data:') &&
    (val.startsWith('https://') || val.startsWith('http://'))
  );
}

/**
 * Fallback persistence endpoint for client chat messages when deployed Firestore
 * security rules reject a schema-valid payload (e.g. pending rule deployment for game_data).
 */
export async function POST(req: Request) {
  try {
    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json({ error: 'Server persistence unavailable' }, { status: 503 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const {
      id,
      room_id,
      sender_id,
      sender_username,
      message,
      image_url,
      reply_to_id,
      reply_to,
      reactions,
      game_data,
      created_at,
    } = body as Record<string, unknown>;

    if (!isNonEmptyId(id) || !isNonEmptyId(room_id) || !isNonEmptyId(sender_id)) {
      return NextResponse.json({ error: 'Invalid message identifiers' }, { status: 400 });
    }

    const safeUsername = typeof sender_username === 'string' ? sender_username.trim() : '';
    if (safeUsername.length < 1 || safeUsername.length > 50) {
      return NextResponse.json({ error: 'Invalid sender username' }, { status: 400 });
    }

    const safeMessage =
      message == null
        ? ''
        : typeof message === 'string' && message.length <= 12000
          ? message
          : null;
    if (safeMessage === null) {
      return NextResponse.json({ error: 'Invalid message body' }, { status: 400 });
    }

    if (image_url != null && !isValidHttpUrl(image_url)) {
      return NextResponse.json({ error: 'Invalid image URL' }, { status: 400 });
    }

    if (reply_to_id != null && !isNonEmptyId(reply_to_id)) {
      return NextResponse.json({ error: 'Invalid reply_to_id' }, { status: 400 });
    }

    let safeReplyTo: Record<string, string | null> | null = null;
    if (reply_to != null) {
      if (typeof reply_to !== 'object' || Array.isArray(reply_to)) {
        return NextResponse.json({ error: 'Invalid reply_to' }, { status: 400 });
      }
      const r = reply_to as Record<string, unknown>;
      const rUser = typeof r.sender_username === 'string' ? r.sender_username.trim() : '';
      if (!isNonEmptyId(r.id) || rUser.length < 1 || rUser.length > 50) {
        return NextResponse.json({ error: 'Invalid reply_to metadata' }, { status: 400 });
      }
      if (r.message != null && (typeof r.message !== 'string' || r.message.length > 12000)) {
        return NextResponse.json({ error: 'Invalid reply_to message' }, { status: 400 });
      }
      safeReplyTo = {
        id: r.id,
        sender_username: rUser,
        message: (r.message as string | null | undefined) ?? null,
      };
    }

    if (
      reactions != null &&
      (typeof reactions !== 'object' || Array.isArray(reactions) || Object.keys(reactions).length > 20)
    ) {
      return NextResponse.json({ error: 'Invalid reactions' }, { status: 400 });
    }

    let safeGameData: Record<string, unknown> | null = null;
    if (game_data != null) {
      if (typeof game_data !== 'object' || Array.isArray(game_data)) {
        return NextResponse.json({ error: 'Invalid game_data' }, { status: 400 });
      }
      const g = game_data as Record<string, unknown>;
      const validStatuses = ['invited', 'accepted', 'declined', 'completed'];
      if (
        typeof g.game_id !== 'string' ||
        g.game_id.length < 1 ||
        g.game_id.length > 64 ||
        typeof g.game_name !== 'string' ||
        g.game_name.length < 1 ||
        g.game_name.length > 120 ||
        typeof g.game_emoji !== 'string' ||
        g.game_emoji.length > 16 ||
        typeof g.session_id !== 'string' ||
        g.session_id.length < 1 ||
        g.session_id.length > 128 ||
        typeof g.status !== 'string' ||
        !validStatuses.includes(g.status)
      ) {
        return NextResponse.json({ error: 'Invalid game_data fields' }, { status: 400 });
      }
      safeGameData = {
        game_id: g.game_id,
        game_name: g.game_name,
        game_emoji: g.game_emoji,
        session_id: g.session_id,
        status: g.status,
        ...(g.scores !== undefined ? { scores: g.scores } : {}),
        ...(g.state !== undefined ? { state: g.state } : {}),
        ...(g.game_state !== undefined ? { game_state: g.game_state } : {}),
        ...(g.winner_id !== undefined ? { winner_id: g.winner_id } : {}),
      };
    }

    const safeCreatedAt =
      typeof created_at === 'string' && !Number.isNaN(Date.parse(created_at))
        ? created_at
        : new Date().toISOString();

    const docData: Record<string, unknown> = {
      id,
      room_id,
      sender_id,
      sender_username: safeUsername,
      message: safeMessage,
      image_url: (image_url as string | null | undefined) ?? null,
      reply_to_id: (reply_to_id as string | null | undefined) ?? null,
      reply_to: safeReplyTo,
      reactions: (reactions as Record<string, unknown> | null | undefined) ?? null,
      created_at: safeCreatedAt,
      ...(safeGameData ? { game_data: safeGameData } : {}),
    };

    try {
      await adminDb.collection(COLLECTIONS.MESSAGES).doc(id).create(docData);
    } catch (createErr: unknown) {
      const code = (createErr as { code?: number | string })?.code;
      if (code === 6 || code === 'already-exists') {
        return NextResponse.json({ error: 'Message already exists' }, { status: 409 });
      }
      throw createErr;
    }

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error('[Messages Sync Error]', err);
    return NextResponse.json({ error: 'Failed to sync message' }, { status: 500 });
  }
}
