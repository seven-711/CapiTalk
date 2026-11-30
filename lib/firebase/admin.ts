import { cert, getApps, initializeApp, App } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';

let adminApp: App | null = null;
let adminDbInstance: Firestore | null = null;

function parseServiceAccount(): Record<string, any> | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.private_key && typeof parsed.private_key === 'string') {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }
      return parsed;
    } catch (e) {
      console.warn('[Firebase Admin] Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY JSON.');
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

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

export const isFirebaseAdminConfigured = Boolean(
  process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
  (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) ||
  process.env.GOOGLE_APPLICATION_CREDENTIALS
);
