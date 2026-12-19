import fs from 'node:fs/promises';
import path from 'node:path';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  databaseURL?: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  databaseId?: string;
}

interface GoogleServicesJson {
  project_info?: {
    project_number?: string;
    firebase_url?: string;
    project_id?: string;
    storage_bucket?: string;
  };
  client?: Array<{
    client_info?: {
      mobilesdk_app_id?: string;
      android_client_info?: {
        package_name?: string;
      };
    };
    api_key?: Array<{
      current_key?: string;
    }>;
  }>;
}

const GOOGLE_SERVICES_PATHS = [
  path.join(process.cwd(), 'public', 'assets', 'aistudio', 'google-services__1__5d2377d2.json'),
  path.join(process.cwd(), 'google-services.json'),
];

async function readGoogleServicesFile(): Promise<GoogleServicesJson | null> {
  for (const filePath of GOOGLE_SERVICES_PATHS) {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      return JSON.parse(raw) as GoogleServicesJson;
    } catch {
      // try next path
    }
  }
  return null;
}

export async function getFirebaseClientConfig(): Promise<FirebaseClientConfig | null> {
  const gs = await readGoogleServicesFile();
  const firstClient = gs?.client?.[0];

  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    gs?.project_info?.project_id?.trim() ||
    '';

  const apiKey =
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() ||
    firstClient?.api_key?.[0]?.current_key?.trim() ||
    '';

  const appId =
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() ||
    firstClient?.client_info?.mobilesdk_app_id?.trim() ||
    '';

  if (!projectId || !apiKey || !appId) {
    return null;
  }

  const messagingSenderId =
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    gs?.project_info?.project_number?.trim() ||
    '';

  const storageBucket =
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
    gs?.project_info?.storage_bucket?.trim() ||
    `${projectId}.firebasestorage.app`;

  const authDomain =
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`;

  const databaseURL = gs?.project_info?.firebase_url?.trim() || undefined;
  const databaseId = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID?.trim() || undefined;

  return {
    apiKey,
    authDomain,
    ...(databaseURL ? { databaseURL } : {}),
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
    ...(databaseId ? { databaseId } : {}),
  };
}
