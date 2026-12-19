import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { APK_CATEGORIES, type ApkCategory, type ApkItem } from './types';
import type { ApkPayloadInput } from './validation';
import { handleFirestoreError, OperationType } from './firestoreErrors';

const COLLECTION_NAME = 'apks';
const LOCAL_STORAGE_KEY = 'pakvault_apks_v1';

export function loadLocalApks(): ApkItem[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) =>
        mapDocToApk(
          typeof item?.id === 'string' ? item.id : 'apk',
          item as Record<string, unknown>
        )
      );
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLocalApks(items: ApkItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function normalizeCategory(val: unknown): ApkCategory {
  if (typeof val === 'string' && (APK_CATEGORIES as readonly string[]).includes(val)) {
    return val as ApkCategory;
  }
  return 'Tools';
}

function mapDocToApk(id: string, data: Record<string, unknown>): ApkItem {
  const bannerUrl = typeof data.bannerUrl === 'string' ? data.bannerUrl : '';
  const screenshots = Array.isArray(data.screenshots)
    ? data.screenshots
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(0, 4)
    : [];
  return {
    id,
    name: typeof data.name === 'string' ? data.name : 'Untitled APK',
    packageName: typeof data.packageName === 'string' ? data.packageName : '',
    developer: typeof data.developer === 'string' ? data.developer : 'Independent',
    version: typeof data.version === 'string' ? data.version : 'v1.0.0',
    sizeMb: typeof data.sizeMb === 'number' ? data.sizeMb : 0,
    category: normalizeCategory(data.category),
    bannerUrl,
    logoUrl:
      typeof data.logoUrl === 'string' && data.logoUrl.trim().length > 0
        ? data.logoUrl
        : bannerUrl,
    screenshots,
    rating: typeof data.rating === 'number' ? data.rating : 4.5,
    reviewsLabel: typeof data.reviewsLabel === 'string' ? data.reviewsLabel : '1.2K reviews',
    ageRating: typeof data.ageRating === 'string' ? data.ageRating : '3+',
    downloadUrl: typeof data.downloadUrl === 'string' ? data.downloadUrl : '',
    description: typeof data.description === 'string' ? data.description : '',
    changelog: typeof data.changelog === 'string' ? data.changelog : '',
    minAndroid: typeof data.minAndroid === 'string' ? data.minAndroid : 'Android 9.0+',
    isSlider: Boolean(data.isSlider),
    sliderOrder: typeof data.sliderOrder === 'number' ? data.sliderOrder : 10,
    isFeatured: Boolean(data.isFeatured),
    downloads: typeof data.downloads === 'number' ? data.downloads : 0,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function fetchApksFromFirestore(db: Firestore): Promise<ApkItem[]> {
  try {
    const q = query(collection(db, COLLECTION_NAME), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapDocToApk(d.id, d.data()));
    return items.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

export async function createApkInFirestore(
  db: Firestore,
  adminUid: string,
  input: ApkPayloadInput
): Promise<ApkItem> {
  try {
    const docPayload = {
      name: input.name.slice(0, 100),
      packageName: (
        input.packageName ||
        `com.pakvault.${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'app'}`
      ).slice(0, 140),
      developer: (input.developer || 'Independent').slice(0, 80),
      version: input.version.slice(0, 32),
      sizeMb: Math.round(input.sizeMb * 10) / 10,
      category: input.category,
      bannerUrl: input.bannerUrl,
      logoUrl: input.logoUrl || input.bannerUrl,
      screenshots: (input.screenshots || []).slice(0, 4),
      rating: input.rating ?? 4.5,
      reviewsLabel: (input.reviewsLabel || '1.2K reviews').slice(0, 40),
      ageRating: (input.ageRating || '3+').slice(0, 12),
      downloadUrl: (input.downloadUrl || '').slice(0, 500),
      description: input.description.slice(0, 1200),
      changelog: (input.changelog || 'Initial release package.').slice(0, 500),
      minAndroid: (input.minAndroid || 'Android 9.0+').slice(0, 30),
      isSlider: Boolean(input.isSlider),
      sliderOrder: Math.max(0, Math.min(1000, Math.floor(input.sliderOrder ?? 10))),
      isFeatured: Boolean(input.isFeatured),
      downloads: 0,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const ref = await addDoc(collection(db, COLLECTION_NAME), docPayload);
    const nowIso = new Date().toISOString();
    return {
      ...docPayload,
      id: ref.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME);
  }
}

export async function updateApkInFirestore(
  db: Firestore,
  id: string,
  input: Partial<ApkPayloadInput>
): Promise<void> {
  const path = `${COLLECTION_NAME}/${id}`;
  try {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (input.name !== undefined) patch.name = input.name.slice(0, 100);
    if (input.packageName !== undefined) patch.packageName = input.packageName.slice(0, 140);
    if (input.developer !== undefined) {
      patch.developer = (input.developer || 'Independent').slice(0, 80);
    }
    if (input.version !== undefined) patch.version = input.version.slice(0, 32);
    if (input.sizeMb !== undefined) patch.sizeMb = Math.round(input.sizeMb * 10) / 10;
    if (input.category !== undefined) patch.category = input.category;
    if (input.bannerUrl !== undefined) patch.bannerUrl = input.bannerUrl;
    if (input.logoUrl !== undefined) patch.logoUrl = input.logoUrl;
    if (input.screenshots !== undefined) patch.screenshots = input.screenshots.slice(0, 4);
    if (input.rating !== undefined) patch.rating = input.rating;
    if (input.reviewsLabel !== undefined) patch.reviewsLabel = input.reviewsLabel.slice(0, 40);
    if (input.ageRating !== undefined) patch.ageRating = input.ageRating.slice(0, 12);
    if (input.downloadUrl !== undefined) patch.downloadUrl = input.downloadUrl.slice(0, 500);
    if (input.description !== undefined) patch.description = input.description.slice(0, 1200);
    if (input.changelog !== undefined) patch.changelog = input.changelog.slice(0, 500);
    if (input.minAndroid !== undefined) {
      patch.minAndroid = (input.minAndroid || 'Android 9.0+').slice(0, 30);
    }
    if (input.isSlider !== undefined) patch.isSlider = Boolean(input.isSlider);
    if (input.sliderOrder !== undefined) {
      patch.sliderOrder = Math.max(0, Math.min(1000, Math.floor(input.sliderOrder)));
    }
    if (input.isFeatured !== undefined) patch.isFeatured = Boolean(input.isFeatured);

    await updateDoc(doc(db, COLLECTION_NAME, id), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteApkInFirestore(db: Firestore, id: string): Promise<void> {
  const path = `${COLLECTION_NAME}/${id}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function incrementApkDownloadQuietly(
  db: Firestore,
  id: string
): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      downloads: increment(1),
    });
  } catch {
    // Public download succeeds even when Firestore rules restrict anonymous updates
  }
}
