import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb, invalidateActiveFreedomNotesCountCache } from '@/lib/firebase/admin';
import { COLLECTIONS } from '@/lib/firebase/client';
import { verifyAdminToken } from '@/lib/auth/adminCrypto';

function isFirestoreNotFound(err: any): boolean {
  return err?.code === 5 || err?.code === 'not-found' || String(err?.message || '').includes('NOT_FOUND');
}

export async function POST(req: Request) {
  try {
    const adminToken =
      req.headers.get('x-admin-token') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    const isAdmin = Boolean(adminToken && verifyAdminToken(adminToken).valid);

    const body = await req.json();
    const { action, postId, postIds, userId, pseudonyms, isPinned } = body || {};

    if (!action) {
      return NextResponse.json({ success: false, error: 'Missing moderation action.' }, { status: 400 });
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json(
        { success: false, error: 'Firebase Admin SDK is not configured on the server.' },
        { status: 503 }
      );
    }

    if (action === 'approve_batch') {
      if (!isAdmin) {
        return NextResponse.json({ success: false, error: 'Admin authorization required.' }, { status: 401 });
      }
      const cleanIds: string[] = Array.isArray(postIds)
        ? Array.from(new Set(postIds.map((id: any) => String(id || '').trim()).filter(Boolean)))
        : [];
      if (cleanIds.length === 0) {
        return NextResponse.json({ success: false, error: 'Missing postIds.' }, { status: 400 });
      }

      const cappedIds = cleanIds.slice(0, 100);
      const approvedIds: string[] = [];
      const failedIds: string[] = [];

      const batch = adminDb.batch();
      for (const id of cappedIds) {
        batch.update(adminDb.collection(COLLECTIONS.FREEDOM_POSTS).doc(id), { status: 'approved' });
      }

      try {
        await batch.commit();
        approvedIds.push(...cappedIds);
      } catch (batchErr: any) {
        // Fallback per-doc if one doc was concurrently deleted so remaining valid notes still approve.
        if (!isFirestoreNotFound(batchErr)) {
          throw batchErr;
        }
        const results = await Promise.allSettled(
          cappedIds.map((id) =>
            adminDb.collection(COLLECTIONS.FREEDOM_POSTS).doc(id).update({ status: 'approved' })
          )
        );
        results.forEach((res, idx) => {
          if (res.status === 'fulfilled') approvedIds.push(cappedIds[idx]);
          else failedIds.push(cappedIds[idx]);
        });
      }

      if (approvedIds.length === 0) {
        return NextResponse.json({ success: false, error: 'No matching posts found to approve.' }, { status: 404 });
      }

      invalidateActiveFreedomNotesCountCache();
      return NextResponse.json({ success: true, status: 'approved', approvedIds, failedIds });
    }

    if (!postId) {
      return NextResponse.json({ success: false, error: 'Missing postId.' }, { status: 400 });
    }

    const postRef = adminDb.collection(COLLECTIONS.FREEDOM_POSTS).doc(postId);

    if (action === 'approve') {
      if (!isAdmin) {
        return NextResponse.json({ success: false, error: 'Admin authorization required.' }, { status: 401 });
      }
      try {
        await postRef.update({ status: 'approved' });
        invalidateActiveFreedomNotesCountCache();
        return NextResponse.json({ success: true, status: 'approved' });
      } catch (err: any) {
        if (isFirestoreNotFound(err)) {
          return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
        }
        throw err;
      }
    }

    if (action === 'pin') {
      if (!isAdmin) {
        return NextResponse.json({ success: false, error: 'Admin authorization required.' }, { status: 401 });
      }
      let nextPinned = isPinned;
      if (typeof nextPinned !== 'boolean') {
        const snap = await postRef.get();
        if (!snap.exists) {
          return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
        }
        nextPinned = !Boolean(snap.data()?.is_pinned);
      }
      try {
        await postRef.update({
          is_pinned: nextPinned,
          pinned_at: nextPinned ? new Date().toISOString() : null,
        });
        return NextResponse.json({ success: true, is_pinned: nextPinned });
      } catch (err: any) {
        if (isFirestoreNotFound(err)) {
          return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
        }
        throw err;
      }
    }

    const snap = await postRef.get();
    if (!snap.exists) {
      return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
    }

    const postData = snap.data() || {};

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
      invalidateActiveFreedomNotesCountCache();
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Unsupported moderation action.' }, { status: 400 });
  } catch (err: any) {
    console.error('[freedom-wall/moderate] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Internal error' }, { status: 500 });
  }
}
