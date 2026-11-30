import { NextResponse } from 'next/server';
import { FREEDOM_WALL_SETTINGS_DOC, getAdminDb, getRequireNoteApproval } from '@/lib/firebase/admin';
import { COLLECTIONS } from '@/lib/firebase/client';
import { verifyAdminToken } from '@/lib/auth/adminCrypto';

export const dynamic = 'force-dynamic';

function authorizeAdmin(req: Request): boolean {
  const token =
    req.headers.get('x-admin-token') ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  return Boolean(token && verifyAdminToken(token).valid);
}

export async function GET(req: Request) {
  if (!authorizeAdmin(req)) {
    return NextResponse.json({ success: false, error: 'Admin authorization required.' }, { status: 401 });
  }

  const adminDb = getAdminDb();
  if (!adminDb) {
    return NextResponse.json({
      success: true,
      adminConfigured: false,
      requireNoteApproval: true,
      reports: [],
      feedback: [],
      bannedUsers: [],
    }, { headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const [reportsSnap, feedbackSnap, bansSnap, requireNoteApproval] = await Promise.all([
      adminDb.collection(COLLECTIONS.REPORTS).orderBy('created_at', 'desc').limit(100).get(),
      adminDb.collection(COLLECTIONS.FEEDBACK).orderBy('created_at', 'desc').limit(100).get(),
      adminDb.collection(COLLECTIONS.BANNED_USERS).limit(200).get(),
      getRequireNoteApproval(adminDb),
    ]);

    return NextResponse.json({
      success: true,
      adminConfigured: true,
      requireNoteApproval,
      reports: reportsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      feedback: feedbackSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      bannedUsers: bansSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    console.error('[admin/dashboard GET] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load admin data' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!authorizeAdmin(req)) {
    return NextResponse.json({ success: false, error: 'Admin authorization required.' }, { status: 401 });
  }

  const adminDb = getAdminDb();
  if (!adminDb) {
    return NextResponse.json(
      { success: false, error: 'Firebase Admin SDK is not configured on the server.' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const { action } = body || {};

    if (action === 'resolve_report') {
      const { reportId, resolution, adminRemark, reportedUserId } = body;
      if (!reportId) {
        return NextResponse.json({ success: false, error: 'reportId is required.' }, { status: 400 });
      }
      const nextStatus = resolution === 'ban' || resolution === 'delete_post' ? 'reviewed' : 'dismissed';
      await adminDb.collection(COLLECTIONS.REPORTS).doc(reportId).set(
        {
          status: nextStatus,
          admin_remark: adminRemark || null,
        },
        { merge: true }
      );

      if (resolution === 'ban' && reportedUserId) {
        const nowIso = new Date().toISOString();
        await adminDb.collection(COLLECTIONS.BANNED_USERS).doc(reportedUserId).set(
          {
            user_id: reportedUserId,
            reason: adminRemark || 'Restricted by CapiTalk Administrator.',
            banned_at: nowIso,
          },
          { merge: true }
        );
      }

      return NextResponse.json({ success: true });
    }

    if (action === 'ban' || action === 'unban') {
      const { target, ip, reason } = body;
      const cleanTarget = String(target || '').trim();
      if (!cleanTarget) {
        return NextResponse.json({ success: false, error: 'Target identifier is required.' }, { status: 400 });
      }

      if (action === 'unban') {
        const lower = cleanTarget.toLowerCase();
        const bansRef = adminDb.collection(COLLECTIONS.BANNED_USERS);
        const snaps = await Promise.all([
          bansRef.where('user_id', '==', cleanTarget).get(),
          bansRef.where('username_lower', '==', lower).get(),
          bansRef.where('ip_address', '==', cleanTarget).get(),
          bansRef.where('device_id', '==', cleanTarget).get(),
        ]);
        const batch = adminDb.batch();
        const seen = new Set<string>();
        snaps.forEach((s) => {
          s.docs.forEach((d) => {
            if (!seen.has(d.id)) {
              seen.add(d.id);
              batch.delete(d.ref);
            }
          });
        });
        batch.delete(bansRef.doc(cleanTarget));
        await batch.commit();

        const devRef = adminDb.collection(COLLECTIONS.DEVICE_SESSIONS);
        const devSnaps = await Promise.all([
          devRef.where('device_id', '==', cleanTarget).get(),
          devRef.where('ip_address', '==', cleanTarget).get(),
        ]);
        const devBatch = adminDb.batch();
        devSnaps.forEach((s) => {
          s.docs.forEach((d) => devBatch.set(d.ref, { is_banned: false, risk_score: 0 }, { merge: true }));
        });
        await devBatch.commit();

        return NextResponse.json({ success: true, unbanned: true });
      }

      const isIpFormat = cleanTarget.includes('.') || cleanTarget.includes(':');
      const nowIso = new Date().toISOString();
      const docId = cleanTarget.replace(/[^a-zA-Z0-9_.-]/g, '_');
      const payload: Record<string, any> = {
        reason: reason || 'Restricted by CapiTalk Administrator.',
        banned_at: nowIso,
      };
      if (isIpFormat) {
        payload.ip_address = cleanTarget;
        payload.user_id = docId;
      } else {
        payload.user_id = cleanTarget;
        payload.username = cleanTarget;
        payload.username_lower = cleanTarget.toLowerCase();
        if (ip) payload.ip_address = ip;
      }
      await adminDb.collection(COLLECTIONS.BANNED_USERS).doc(docId).set(payload, { merge: true });
      return NextResponse.json({ success: true, banned: true });
    }

    if (action === 'broadcast') {
      const { id, message } = body;
      const cleanMessage = String(message || '').trim();
      if (!cleanMessage) {
        return NextResponse.json({ success: false, error: 'Broadcast message is required.' }, { status: 400 });
      }
      const nowIso = new Date().toISOString();
      const broadcastId = id || `ann_${Date.now()}`;
      await Promise.all([
        adminDb.collection(COLLECTIONS.BROADCASTS).doc(broadcastId).set({
          id: broadcastId,
          message: cleanMessage,
          created_by: 'admin',
          created_at: nowIso,
        }),
        adminDb.collection(COLLECTIONS.MESSAGES).doc(`msg_ann_${broadcastId}`).set({
          id: `msg_ann_${broadcastId}`,
          room_id: 'global_broadcast',
          sender_id: 'system_announcement',
          sender_username: '📢 Campus Announcement',
          message: cleanMessage,
          created_at: nowIso,
        }),
      ]);
      return NextResponse.json({ success: true, id: broadcastId });
    }

    if (action === 'set_note_approval') {
      const { requireNoteApproval } = body || {};
      if (typeof requireNoteApproval !== 'boolean') {
        return NextResponse.json(
          { success: false, error: 'requireNoteApproval boolean is required.' },
          { status: 400 }
        );
      }
      await adminDb.collection(COLLECTIONS.APP_SETTINGS).doc(FREEDOM_WALL_SETTINGS_DOC).set(
        {
          id: FREEDOM_WALL_SETTINGS_DOC,
          require_note_approval: requireNoteApproval,
          updated_at: new Date().toISOString(),
        },
        { merge: true }
      );
      return NextResponse.json({ success: true, requireNoteApproval });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action.' }, { status: 400 });
  } catch (err: any) {
    console.error('[admin/dashboard POST] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Internal error' }, { status: 500 });
  }
}
