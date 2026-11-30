import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase/admin';
import { db as clientDb, isFirebaseConfigured, COLLECTIONS } from '@/lib/firebase/client';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';

export async function GET(req: Request) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      req.headers.get('x-real-ip') ||
      '127.0.0.1';

    const url = new URL(req.url);
    const userId = url.searchParams.get('userId') || '';
    const username = url.searchParams.get('username') || '';
    const usernameLower = username.trim().toLowerCase();
    const deviceId = url.searchParams.get('deviceId') || '';

    const adminDb = getAdminDb();

    if (!adminDb && (!isFirebaseConfigured || !clientDb)) {
      return NextResponse.json({
        success: true,
        ip,
        deviceId,
        isBanned: false,
      });
    }

    let matchedBan: Record<string, any> | null = null;
    let isAdminFromDb = false;

    if (adminDb) {
      const bansRef = adminDb.collection(COLLECTIONS.BANNED_USERS);
      const checks: Promise<FirebaseFirestore.QuerySnapshot>[] = [];
      if (ip && ip !== 'unknown') checks.push(bansRef.where('ip_address', '==', ip).limit(1).get());
      if (userId) checks.push(bansRef.where('user_id', '==', userId).limit(1).get());
      if (deviceId) checks.push(bansRef.where('device_id', '==', deviceId).limit(1).get());
      if (usernameLower) checks.push(bansRef.where('username_lower', '==', usernameLower).limit(1).get());

      const snapshots = await Promise.all(checks);
      for (const snap of snapshots) {
        if (!snap.empty) {
          matchedBan = snap.docs[0].data();
          break;
        }
      }

      if (userId) {
        try {
          const userDoc = await adminDb.collection(COLLECTIONS.USERS).doc(userId).get();
          if (userDoc.exists && userDoc.data()?.is_admin) {
            isAdminFromDb = true;
          }
        } catch (e) {}
      }
    } else if (clientDb) {
      const bansRef = collection(clientDb, COLLECTIONS.BANNED_USERS);
      const checks: Promise<any>[] = [];
      if (ip && ip !== 'unknown') checks.push(getDocs(query(bansRef, where('ip_address', '==', ip), limit(1))));
      if (userId) checks.push(getDocs(query(bansRef, where('user_id', '==', userId), limit(1))));
      if (deviceId) checks.push(getDocs(query(bansRef, where('device_id', '==', deviceId), limit(1))));
      if (usernameLower) checks.push(getDocs(query(bansRef, where('username_lower', '==', usernameLower), limit(1))));

      const snapshots = await Promise.all(checks);
      for (const snap of snapshots) {
        if (!snap.empty) {
          matchedBan = snap.docs[0].data();
          break;
        }
      }

      if (userId) {
        try {
          const userSnap = await getDoc(doc(clientDb, COLLECTIONS.USERS, userId));
          if (userSnap.exists() && userSnap.data()?.is_admin) {
            isAdminFromDb = true;
          }
        } catch (e) {}
      }
    }

    if (matchedBan) {
      return NextResponse.json({
        success: true,
        ip,
        deviceId,
        isBanned: true,
        isAdmin: isAdminFromDb,
        banReason: matchedBan.reason || 'Account or IP address restricted by CapiTalk Administrator.',
      });
    }

    return NextResponse.json({
      success: true,
      ip,
      deviceId,
      isBanned: false,
      isAdmin: isAdminFromDb,
    });
  } catch (error) {
    console.error('[ban-check] Internal Error:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
