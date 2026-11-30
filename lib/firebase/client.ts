import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.appId &&
  !firebaseConfig.projectId.includes('your-project-id')
);

let firebaseApp: FirebaseApp | null = null;
let firestoreDb: Firestore | null = null;

if (isFirebaseConfigured) {
  try {
    firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    firestoreDb = getFirestore(firebaseApp);
  } catch (err) {
    console.warn('[Firebase Client] Initialization failed:', err);
  }
}

export { firebaseApp };
export const db = firestoreDb;

export const COLLECTIONS = {
  APP_SETTINGS: 'app_settings',
  BANNED_USERS: 'banned_users',
  BLOCKS: 'blocks',
  BROADCASTS: 'broadcasts',
  CHAT_ROOMS: 'chat_rooms',
  DEPARTMENTS: 'departments',
  DEVICE_SESSIONS: 'device_sessions',
  FEEDBACK: 'feedback',
  FREEDOM_COMMENTS: 'freedom_comments',
  FREEDOM_POSTS: 'freedom_posts',
  LOUDSPEAKER_BOOKINGS: 'loudspeaker_bookings',
  MESSAGES: 'messages',
  MIDTERM_COMMENT_REPLIES: 'midterm_comment_replies',
  MIDTERM_COMMENTS: 'midterm_comments',
  MIDTERM_REACTIONS: 'midterm_reactions',
  NOTIFICATIONS: 'notifications',
  QUEUE: 'queue',
  REPORTS: 'reports',
  USERS: 'users',
} as const;
