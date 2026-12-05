import { NextResponse } from 'next/server';
import {
  FREEDOM_WALL_SETTINGS_DOC,
  getActiveFreedomNotesCount,
  getAdminDb,
  getRequireNoteApproval,
  invalidateActiveFreedomNotesCountCache,
} from '@/lib/firebase/admin';
import { db as clientDb, isFirebaseConfigured, COLLECTIONS } from '@/lib/firebase/client';
import { validatePostBody, validatePostTitle } from '@/lib/utils/textLimits';
import { verifyAdminToken } from '@/lib/auth/adminCrypto';
import { collection, doc, getCountFromServer, getDoc, getDocs, limit, orderBy, query, setDoc, where } from 'firebase/firestore';

export const dynamic = 'force-dynamic';

async function readRequireNoteApprovalFromServer(): Promise<boolean> {
  const adminDb = getAdminDb();
  return getRequireNoteApproval(
    adminDb,
    isFirebaseConfigured && clientDb
      ? async () => {
          const snap = await getDoc(doc(clientDb!, COLLECTIONS.APP_SETTINGS, FREEDOM_WALL_SETTINGS_DOC));
          const val = snap.exists() ? snap.data()?.require_note_approval : undefined;
          return typeof val === 'boolean' ? val : undefined;
        }
      : undefined
  );
}

async function readActiveFreedomNotesCountFromServer(): Promise<number | null> {
  const adminDb = getAdminDb();
  return getActiveFreedomNotesCount(
    adminDb,
    isFirebaseConfigured && clientDb
      ? async () => {
          const snap = await getCountFromServer(
            query(collection(clientDb!, COLLECTIONS.FREEDOM_POSTS), where('status', '==', 'approved'))
          );
          return snap.data().count;
        }
      : undefined
  );
}

export async function GET() {
  const [requireNoteApproval, activeNotesCount] = await Promise.all([
    readRequireNoteApprovalFromServer(),
    readActiveFreedomNotesCountFromServer(),
  ]);
  return NextResponse.json(
    { success: true, requireNoteApproval, activeNotesCount },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}

// Simple in-memory rate limiter for serverless edge cases
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 5; // 5 requests per minute per IP

export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
    const deviceId = req.headers.get('x-device-id') || 'unknown';
    const adminToken = req.headers.get('x-admin-token') || req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

    // LAYER 1: Basic Rate Limiting
    const now = Date.now();
    const rateRecord = rateLimitStore.get(ip) || { count: 0, resetAt: now + 60000 };
    if (now > rateRecord.resetAt) {
      rateRecord.count = 0;
      rateRecord.resetAt = now + 60000;
    }
    rateRecord.count += 1;
    rateLimitStore.set(ip, rateRecord);

    if (rateRecord.count > RATE_LIMIT) {
      return NextResponse.json({ success: false, error: 'Rate limit exceeded. Please try again later.' }, { status: 429 });
    }

    const body = await req.json();
    const { honeypot, postData } = body;

    // Verify Admin Status via Cryptographic Server Token
    let isVerifiedAdmin = false;
    if (adminToken) {
      const verification = verifyAdminToken(adminToken);
      if (verification.valid) {
        isVerifiedAdmin = true;
      }
    }

    // LAYER 8: Strict 60-second Server Cooldown Check per Device / IP
    const cooldownKey = `cooldown_${ip}_${deviceId}`;
    const lastPostTime = rateLimitStore.get(cooldownKey)?.resetAt || 0;
    const secondsSinceLast = (now - lastPostTime) / 1000;
    const isAdminMode = isVerifiedAdmin && postData?.is_admin === true;

    if (!isAdminMode && lastPostTime > 0 && secondsSinceLast < 60) {
      const waitSec = Math.ceil(60 - secondsSinceLast);
      return NextResponse.json({
        success: false,
        error: `⏳ Cooldown active. Please wait ${waitSec}s before publishing your next note.`
      }, { status: 429 });
    }

    // LAYER 9: Honeypot Fields
    if (honeypot && honeypot.trim().length > 0) {
      console.warn(`[BOT DETECTED] Honeypot filled by IP ${ip}, Device ${deviceId}`);
      return NextResponse.json({ success: true, message: 'Post created successfully.' }, { status: 200 });
    }

    if (!postData || !postData.id || (!postData.message && !postData.song_title)) {
      return NextResponse.json({ success: false, error: 'Invalid post data.' }, { status: 400 });
    }

    // LAYER 10: Server-side validation (20 words title, 1000 words message)
    const rawTitle = typeof postData.title === 'string' ? postData.title.trim() : '';
    const titleCheck = validatePostTitle(rawTitle);
    if (!titleCheck.valid) {
      return NextResponse.json({ success: false, error: titleCheck.error }, { status: 400 });
    }

    const rawMessage = typeof postData.message === 'string' ? postData.message.trim() : '';
    const messageCheck = validatePostBody(rawMessage, { allowEmpty: Boolean(postData.song_title) });
    if (!messageCheck.valid) {
      return NextResponse.json({ success: false, error: messageCheck.error }, { status: 400 });
    }

    const message = rawMessage || (postData.song_title ? `🎵 ${postData.song_title}${postData.song_artist ? ` - ${postData.song_artist}` : ''}` : '');

    // Reject uploaded/base64 images to conserve Firestore Spark storage
    const incomingImageUrl = typeof postData.image_url === 'string' ? postData.image_url.trim() : '';
    const isExternalGif = Boolean(
      incomingImageUrl &&
      postData.image_type === 'gif' &&
      incomingImageUrl.startsWith('https://') &&
      !incomingImageUrl.startsWith('data:')
    );
    const finalImageUrl = isExternalGif ? incomingImageUrl : null;
    const finalImageType = isExternalGif ? 'gif' : null;

    const adminDb = getAdminDb();
    if (!adminDb && (!isFirebaseConfigured || !clientDb)) {
      return NextResponse.json({ success: false, error: 'Firebase configuration error.' }, { status: 500 });
    }

    // LAYER 3: Check Firestore banned_users collection
    try {
      const authorId = postData.author_id;
      const authorAliasLower = (postData.author_alias || '').trim().toLowerCase();
      let isUserBanned = false;

      if (adminDb) {
        const bansRef = adminDb.collection(COLLECTIONS.BANNED_USERS);
        const checks: Promise<FirebaseFirestore.QuerySnapshot>[] = [];
        if (deviceId !== 'unknown') checks.push(bansRef.where('device_id', '==', deviceId).limit(1).get());
        if (ip && ip !== 'unknown') checks.push(bansRef.where('ip_address', '==', ip).limit(1).get());
        if (authorId) checks.push(bansRef.where('user_id', '==', authorId).limit(1).get());
        if (authorAliasLower) checks.push(bansRef.where('username_lower', '==', authorAliasLower).limit(1).get());
        const snaps = await Promise.all(checks);
        isUserBanned = snaps.some((s) => !s.empty);
      } else if (clientDb) {
        const bansRef = collection(clientDb, COLLECTIONS.BANNED_USERS);
        const checks: Promise<any>[] = [];
        if (deviceId !== 'unknown') checks.push(getDocs(query(bansRef, where('device_id', '==', deviceId), limit(1))));
        if (ip && ip !== 'unknown') checks.push(getDocs(query(bansRef, where('ip_address', '==', ip), limit(1))));
        if (authorId) checks.push(getDocs(query(bansRef, where('user_id', '==', authorId), limit(1))));
        if (authorAliasLower) checks.push(getDocs(query(bansRef, where('username_lower', '==', authorAliasLower), limit(1))));
        const snaps = await Promise.all(checks);
        isUserBanned = snaps.some((s) => !s.empty);
      }

      if (isUserBanned) {
        console.warn(`[SHADOW BAN] Blocked post from banned user/device/IP ${ip} (${deviceId})`);
        return NextResponse.json({ success: true, message: 'Post created successfully.' }, { status: 200 });
      }
    } catch (e) {}

    // LAYER 3 cont: Device Fingerprinting & LAYER 11: Temporary Bans
    let riskScore = 0;
    let isBanned = false;
    let deviceSession: Record<string, any> | null = null;

    if (deviceId !== 'unknown' && adminDb) {
      try {
        const sessionSnap = await adminDb.collection(COLLECTIONS.DEVICE_SESSIONS).doc(deviceId).get();
        if (sessionSnap.exists) {
          deviceSession = sessionSnap.data() || null;
          isBanned = Boolean(deviceSession?.is_banned);
          riskScore = Number(deviceSession?.risk_score || 0);

          if (isBanned) {
            console.warn(`[SHADOW BAN] Blocked post from banned device ${deviceId}`);
            return NextResponse.json({ success: true, message: 'Post created successfully.' }, { status: 200 });
          }

          if (!isAdminMode && deviceSession?.last_post_at) {
            const secondsSinceLastPost = (now - new Date(deviceSession.last_post_at).getTime()) / 1000;
            if (secondsSinceLastPost < 60) {
              return NextResponse.json({
                success: false,
                error: `Cooldown active. Please wait ${Math.ceil(60 - secondsSinceLastPost)}s.`
              }, { status: 429 });
            }
          }
        }
      } catch (e) {}
    }

    // LAYER 6: Content Heuristics
    const urlCount = (message.match(/https?:\/\/[^\s]+/g) || []).length;
    if (urlCount > 2) riskScore += 20;

    const alphaOnly = message.replace(/[^a-zA-Z]/g, '');
    const allCapsRatio = alphaOnly.length > 0 ? message.replace(/[^A-Z]/g, '').length / alphaOnly.length : 0;
    if (allCapsRatio > 0.8 && message.length > 20) riskScore += 10;

    const repeatedChars = /(.)\1{10,}/.test(message);
    if (repeatedChars) riskScore += 20;

    if (riskScore >= 60) {
      isBanned = true;
    }

    // LAYER 7: Duplicate Detection (check last 10 posts)
    try {
      let recentMessages: string[] = [];
      if (adminDb) {
        const recentSnap = await adminDb
          .collection(COLLECTIONS.FREEDOM_POSTS)
          .orderBy('created_at', 'desc')
          .limit(10)
          .get();
        recentMessages = recentSnap.docs.map((d) => String(d.data().message || ''));
      } else if (clientDb) {
        const recentSnap = await getDocs(
          query(collection(clientDb, COLLECTIONS.FREEDOM_POSTS), orderBy('created_at', 'desc'), limit(10))
        );
        recentMessages = recentSnap.docs.map((d) => String(d.data().message || ''));
      }

      const isDuplicate = !isAdminMode && recentMessages.some((m) => m.trim().toLowerCase() === message.toLowerCase());
      if (isDuplicate) {
        riskScore += 30;
        if (riskScore >= 60) isBanned = true;
        else return NextResponse.json({ success: false, error: 'Duplicate content detected.' }, { status: 400 });
      }
    } catch (e) {}

    // Update or Create Device Session (Admin SDK only)
    if (deviceId !== 'unknown' && adminDb) {
      try {
        const nowIso = new Date().toISOString();
        await adminDb.collection(COLLECTIONS.DEVICE_SESSIONS).doc(deviceId).set({
          id: deviceSession?.id || deviceId,
          device_id: deviceId,
          ip_address: ip,
          post_count: (deviceSession?.post_count || 0) + 1,
          risk_score: riskScore,
          is_banned: isBanned,
          last_post_at: nowIso,
          created_at: deviceSession?.created_at || nowIso,
          updated_at: nowIso,
        }, { merge: true });
      } catch (e) {}
    }

    if (isBanned) {
      return NextResponse.json({ success: true, message: 'Post created successfully.' }, { status: 200 });
    }

    const requireNoteApproval = await readRequireNoteApprovalFromServer();
    const finalStatus = isAdminMode || !requireNoteApproval ? 'approved' : 'pending';
    const finalColor = isAdminMode ? '#701a31' : (postData.color || '#ffc900');

    const safeAuthorAlias = isVerifiedAdmin && postData.is_admin === true
      ? (postData.author_alias || 'Admin')
      : (postData.author_alias === 'Admin' || postData.author_alias?.toLowerCase().startsWith('admin')
          ? 'Student'
          : (postData.author_alias || 'Anon Student'));

    const safeDepartment = isVerifiedAdmin && postData.is_admin === true
      ? 'Admin'
      : (postData.department?.toLowerCase() === 'admin' ? 'General' : (postData.department || 'General'));

    const createdAtIso = new Date().toISOString();
    const insertPayload: Record<string, any> = {
      id: postData.id,
      title: rawTitle || null,
      author_alias: safeAuthorAlias,
      department: safeDepartment,
      message,
      color: finalColor,
      likes_count: 0,
      liked_by_users: [],
      liked_by_profiles: {},
      comments_count: 0,
      is_admin: Boolean(isVerifiedAdmin && postData.is_admin === true),
      is_pinned: Boolean(isVerifiedAdmin && postData.is_admin === true && postData.is_pinned),
      pinned_at: isVerifiedAdmin && postData.is_admin === true && postData.is_pinned ? createdAtIso : null,
      status: finalStatus,
      author_id: postData.author_id || null,
      author_avatar: postData.author_avatar || null,
      author_bio: postData.author_bio || null,
      image_url: finalImageUrl,
      image_type: finalImageType,
      dedicated_to: postData.dedicated_to || null,
      poll_question: postData.poll_question || null,
      poll_options: Array.isArray(postData.poll_options) ? postData.poll_options : [],
      song_title: postData.song_title || null,
      song_artist: postData.song_artist || null,
      song_image_url: postData.song_image_url || null,
      song_preview_url: postData.song_preview_url || null,
      song_link: postData.song_link || null,
      created_at: createdAtIso,
    };

    if (adminDb) {
      await adminDb.collection(COLLECTIONS.FREEDOM_POSTS).doc(postData.id).set(insertPayload);
    } else if (clientDb) {
      // Note: Requires firestore.rules to allow create or Firebase Admin SDK configured
      await setDoc(doc(clientDb, COLLECTIONS.FREEDOM_POSTS, postData.id), insertPayload);
    }

    if (finalStatus === 'approved') {
      invalidateActiveFreedomNotesCountCache();
    }

    if (!isAdminMode) {
      rateLimitStore.set(cooldownKey, { count: 1, resetAt: now });
    }

    return NextResponse.json({
      success: true,
      message: 'Post created successfully.',
      post: insertPayload,
      requireNoteApproval,
      imageUrl: finalImageUrl,
    }, { status: 200 });
  } catch (error: any) {
    console.error('Error in freedom-wall/post:', error);
    return NextResponse.json({ success: false, error: error?.message || 'Internal server error.' }, { status: 500 });
  }
}
