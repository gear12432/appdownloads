'use client';

import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, type Firestore } from 'firebase/firestore';

export interface PublicFirebaseConfig {
  apiKey: string;
  authDomain: string;
  databaseURL?: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  databaseId?: string;
}

export interface FirebaseClientBundle {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  projectId: string;
}

let cachedBundle: FirebaseClientBundle | null = null;
let connectionTested = false;

export function getFirebaseClient(
  config: PublicFirebaseConfig | null
): FirebaseClientBundle | null {
  if (!config || !config.apiKey || !config.projectId || !config.appId) {
    return null;
  }
  if (typeof window === 'undefined') {
    return null;
  }

  if (cachedBundle && cachedBundle.projectId === config.projectId) {
    return cachedBundle;
  }

  const firebaseOptions = {
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    ...(config.databaseURL ? { databaseURL: config.databaseURL } : {}),
    projectId: config.projectId,
    storageBucket: config.storageBucket,
    messagingSenderId: config.messagingSenderId,
    appId: config.appId,
  };

  const app = getApps().length ? getApp() : initializeApp(firebaseOptions);
  const auth = getAuth(app);
  const db = config.databaseId ? getFirestore(app, config.databaseId) : getFirestore(app);

  cachedBundle = { app, auth, db, projectId: config.projectId };

  if (!connectionTested) {
    connectionTested = true;
    void testFirestoreConnection(db);
  }

  return cachedBundle;
}

export function getActiveAuth(): Auth | null {
  return cachedBundle?.auth ?? null;
}

export async function testFirestoreConnection(db: Firestore): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
