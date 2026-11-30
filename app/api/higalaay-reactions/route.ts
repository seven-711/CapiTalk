import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase/admin';
import { db as clientDb, isFirebaseConfigured, COLLECTIONS } from '@/lib/firebase/client';
import { collection, deleteDoc, doc, getDocs, query, setDoc, where } from 'firebase/firestore';

const POST_ID = 'higalaay_banner_post_1';

function mapReactions(rows: any[]) {
  return rows
    .map((row) => ({
      id: row.user_id,
      username: row.user_name || 'Capitolian',
      department: 'CU Student',
      avatarUrl: '/avatars/coin-left.jpg',
      reactedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
    }))
    .sort((a, b) => b.reactedAt - a.reactedAt);
}

export async function GET() {
  try {
    const adminDb = getAdminDb();
    let rows: any[] = [];

    if (adminDb) {
      const snap = await adminDb
        .collection(COLLECTIONS.MIDTERM_REACTIONS)
        .where('post_id', '==', POST_ID)
        .get();
      rows = snap.docs.map((d) => d.data());
    } else if (clientDb && isFirebaseConfigured) {
      const snap = await getDocs(
        query(collection(clientDb, COLLECTIONS.MIDTERM_REACTIONS), where('post_id', '==', POST_ID))
      );
      rows = snap.docs.map((d) => d.data());
    }

    const users = mapReactions(rows);
    return NextResponse.json({
      success: true,
      count: users.length,
      users,
    });
  } catch (err: any) {
    console.error('Error fetching reactions:', err);
    return NextResponse.json({ success: false, count: 0, users: [] }, { status: 200 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { userId, username, action } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: 'User ID is required' }, { status: 400 });
    }

    const docId = `${POST_ID}__${userId}`;
    const nowIso = new Date().toISOString();
    const adminDb = getAdminDb();

    if (adminDb) {
      const ref = adminDb.collection(COLLECTIONS.MIDTERM_REACTIONS).doc(docId);
      if (action === 'remove') {
        await ref.delete();
      } else {
        await ref.set({
          id: docId,
          post_id: POST_ID,
          user_id: userId,
          user_name: username || 'Capitolian',
          reaction_type: 'heart',
          created_at: nowIso,
          updated_at: nowIso,
        }, { merge: true });
      }

      const snap = await adminDb
        .collection(COLLECTIONS.MIDTERM_REACTIONS)
        .where('post_id', '==', POST_ID)
        .get();
      const users = mapReactions(snap.docs.map((d) => d.data()));
      return NextResponse.json({ success: true, count: users.length, users });
    } else if (clientDb && isFirebaseConfigured) {
      const ref = doc(clientDb, COLLECTIONS.MIDTERM_REACTIONS, docId);
      if (action === 'remove') {
        await deleteDoc(ref);
      } else {
        await setDoc(ref, {
          id: docId,
          post_id: POST_ID,
          user_id: userId,
          user_name: username || 'Capitolian',
          reaction_type: 'heart',
          created_at: nowIso,
          updated_at: nowIso,
        }, { merge: true });
      }

      const snap = await getDocs(
        query(collection(clientDb, COLLECTIONS.MIDTERM_REACTIONS), where('post_id', '==', POST_ID))
      );
      const users = mapReactions(snap.docs.map((d) => d.data()));
      return NextResponse.json({ success: true, count: users.length, users });
    }

    return NextResponse.json({ success: true, count: 0, users: [] });
  } catch (err: any) {
    console.error('Error updating reaction:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
