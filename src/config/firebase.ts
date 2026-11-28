import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { env } from './env';

// With FIRESTORE_EMULATOR_HOST set, the Admin SDK talks to the local emulator
// and no credentials are needed. Otherwise it uses GOOGLE_APPLICATION_CREDENTIALS.
const app =
  getApps()[0] ??
  initializeApp({
    projectId: env.FIREBASE_PROJECT_ID,
    ...(env.FIRESTORE_EMULATOR_HOST ? {} : { credential: applicationDefault() }),
  });

export const db = getFirestore(app);

// Firestore collection names in one place
export const COLLECTIONS = {
  chats: 'chats',
  messages: 'messages', // chats/{chatId}/messages/{messageId}
  members: 'members', // chats/{chatId}/members/{userId}
} as const;
