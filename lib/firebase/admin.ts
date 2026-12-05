import { cert, getApps, initializeApp, App } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';

let adminApp: App | null = null;
let adminDbInstance: Firestore | null = null;

function stripOuterQuotes(val?: string): string | undefined {
  if (!val) return undefined;
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function normalizePrivateKey(val?: string): string | undefined {
  const unquoted = stripOuterQuotes(val);
  if (!unquoted) return undefined;
  return unquoted.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r\n/g, '\n');
}

function parseServiceAccount(): Record<string, any> | null {
  const rawJson = stripOuterQuotes(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.private_key && typeof parsed.private_key === 'string') {
        parsed.private_key = normalizePrivateKey(parsed.private_key);
      }
      return parsed;
    } catch (e) {
      console.warn('[Firebase Admin] Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY JSON.');
    }
  }

  const projectId = stripOuterQuotes(process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
  const clientEmail = stripOuterQuotes(process.env.FIREBASE_CLIENT_EMAIL);
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey,
    };
  }

  return null;
}

export function getAdminDb(): Firestore | null {
  if (adminDbInstance) return adminDbInstance;

  try {
    if (getApps().length > 0) {
      adminApp = getApps()[0];
      adminDbInstance = getFirestore(adminApp);
      return adminDbInstance;
    }

    const serviceAccount = parseServiceAccount();
    if (serviceAccount) {
      adminApp = initializeApp({
        credential: cert(serviceAccount as any),
        projectId: serviceAccount.project_id || serviceAccount.projectId || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      });
      adminDbInstance = getFirestore(adminApp);
      return adminDbInstance;
    }

    // If GOOGLE_APPLICATION_CREDENTIALS is set in environment, use ADC
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      adminApp = initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      });
      adminDbInstance = getFirestore(adminApp);
      return adminDbInstance;
    }
  } catch (err) {
    console.warn('[Firebase Admin] Initialization failed:', err);
  }

  return null;
}

export const FREEDOM_WALL_SETTINGS_DOC = 'freedom_wall';

const ACTIVE_NOTES_COUNT_TTL_MS = 60_000;
let cachedActiveNotesCount: { value: number; expiresAt: number } | null = null;

export function invalidateActiveFreedomNotesCountCache(): void {
  cachedActiveNotesCount = null;
}

export async function getActiveFreedomNotesCount(
  adminDb: Firestore | null,
  fallbackRead?: () => Promise<number | null>
): Promise<number | null> {
  const now = Date.now();
  if (cachedActiveNotesCount && now < cachedActiveNotesCount.expiresAt) {
    return cachedActiveNotesCount.value;
  }

  try {
    let count: number | null = null;
    if (adminDb) {
      const snap = await adminDb
        .collection('freedom_posts')
        .where('status', '==', 'approved')
        .count()
        .get();
      count = snap.data().count;
    } else if (fallbackRead) {
      count = await fallbackRead();
    }

    if (typeof count === 'number' && Number.isFinite(count) && count >= 0) {
      cachedActiveNotesCount = { value: count, expiresAt: now + ACTIVE_NOTES_COUNT_TTL_MS };
      return count;
    }
  } catch (e) {}

  return cachedActiveNotesCount?.value ?? null;
}

export async function getRequireNoteApproval(
  adminDb: Firestore | null,
  fallbackRead?: () => Promise<boolean | undefined>
): Promise<boolean> {
  try {
    if (adminDb) {
      const snap = await adminDb.collection('app_settings').doc(FREEDOM_WALL_SETTINGS_DOC).get();
      if (snap.exists) {
        const val = snap.data()?.require_note_approval;
        if (typeof val === 'boolean') return val;
      }
      return true;
    }
    if (fallbackRead) {
      const val = await fallbackRead();
      if (typeof val === 'boolean') return val;
    }
  } catch (e) {}
  return true;
}

export const isFirebaseAdminConfigured = Boolean(
  process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
  (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) ||
  process.env.GOOGLE_APPLICATION_CREDENTIALS
);
