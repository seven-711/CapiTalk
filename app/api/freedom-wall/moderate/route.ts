import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase/admin';
import { COLLECTIONS } from '@/lib/firebase/client';
import { verifyAdminToken } from '@/lib/auth/adminCrypto';

export async function POST(req: Request) {
  try {
    const adminToken =
      req.headers.get('x-admin-token') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    const isAdmin = Boolean(adminToken && verifyAdminToken(adminToken).valid);

    const body = await req.json();
    const { action, postId, userId, pseudonyms, isPinned } = body || {};

    if (!postId || !action) {
      return NextResponse.json({ success: false, error: 'Missing postId or action.' }, { status: 400 });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json(
        { success: false, error: 'Firebase Admin SDK is not configured on the server.' },
        { status: 503 }
      );
    }

    const postRef = adminDb.collection(COLLECTIONS.FREEDOM_POSTS).doc(postId);
    const snap = await postRef.get();
    if (!snap.exists) {
      return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
    }

    const postData = snap.data() || {};

    if (action === 'approve' || action === 'pin') {
      if (!isAdmin) {
        return NextResponse.json({ success: false, error: 'Admin authorization required.' }, { status: 401 });
      }
      if (action === 'approve') {
        await postRef.update({ status: 'approved' });
        return NextResponse.json({ success: true, status: 'approved' });
      }
      const nextPinned = typeof isPinned === 'boolean' ? isPinned : !Boolean(postData.is_pinned);
      await postRef.update({
        is_pinned: nextPinned,
        pinned_at: nextPinned ? new Date().toISOString() : null,
      });
      return NextResponse.json({ success: true, is_pinned: nextPinned });
    }

    if (action === 'comment') {
      const { commentData } = body || {};
      if (!commentData || !commentData.id || !commentData.post_id || !commentData.message) {
        return NextResponse.json({ success: false, error: 'Missing comment payload.' }, { status: 400 });
      }
      if (commentData.is_admin && !isAdmin) {
        return NextResponse.json({ success: false, error: 'Admin authorization required for admin comments.' }, { status: 401 });
      }

      const commentRef = adminDb.collection(COLLECTIONS.FREEDOM_COMMENTS).doc(commentData.id);
      await commentRef.set({
        id: commentData.id,
        post_id: commentData.post_id,
        author_id: commentData.author_id || null,
        author_alias: commentData.author_alias || 'Anon Student',
        department: commentData.department || 'General',
        author_avatar: commentData.author_avatar || null,
        author_bio: commentData.author_bio || null,
        message: String(commentData.message).slice(0, 4000),
        reply_to_comment_id: commentData.reply_to_comment_id || null,
        reply_to_alias: commentData.reply_to_alias || null,
        likes_count: 0,
        liked_by_users: [],
        is_admin: Boolean(commentData.is_admin && isAdmin),
        created_at: commentData.created_at || new Date().toISOString(),
      });

      await postRef.update({ comments_count: FieldValue.increment(1) }).catch(() => {});
      return NextResponse.json({ success: true });
    }

    if (action === 'delete') {
      const cleanAliases = Array.isArray(pseudonyms)
        ? pseudonyms.map((a: string) => String(a).replace(/^@/, '').trim().toLowerCase()).filter(Boolean)
        : [];
      const postAlias = String(postData.author_alias || '').replace(/^@/, '').trim().toLowerCase();
      const isOwner =
        Boolean(userId && postData.author_id && postData.author_id === userId) ||
        Boolean(postAlias && cleanAliases.includes(postAlias));

      if (!isAdmin && !isOwner) {
        return NextResponse.json({ success: false, error: 'Unauthorized to delete this post.' }, { status: 403 });
      }

      await postRef.delete();
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Unsupported moderation action.' }, { status: 400 });
  } catch (err: any) {
    console.error('[freedom-wall/moderate] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Internal error' }, { status: 500 });
  }
}
