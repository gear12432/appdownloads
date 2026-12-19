import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type { ApkItem } from '../types';
import type { ApkPayloadInput } from '../validation';

const DATA_DIR = path.join(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'apks.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

const INITIAL_APKS: ApkItem[] = [
  {
    id: 'apex-drift-gt',
    name: 'Apex Drift GT',
    packageName: 'com.nordline.apexdrift',
    developer: 'Nordline Interactive',
    version: 'v3.8.2',
    sizeMb: 412.6,
    category: 'Games',
    bannerUrl: '/images/banner-neon-racer.jpg',
    downloadUrl: '',
    description:
      'High-framerate coastal mountain racing with dynamic wet-asphalt physics, offline time trials, and custom controller mapping.',
    changelog: 'Added dusk coastal track, improved 90fps frame pacing, and reduced APK bundle size by 18 MB.',
    minAndroid: 'Android 10.0+',
    isSlider: true,
    sliderOrder: 1,
    isFeatured: true,
    downloads: 18420,
    createdBy: 'seed',
    createdAt: '2026-12-10T08:00:00.000Z',
    updatedAt: '2026-12-17T11:30:00.000Z',
  },
  {
    id: 'luma-raw-camera',
    name: 'Luma RAW Studio',
    packageName: 'studio.luma.rawcam',
    developer: 'Luma Optics Lab',
    version: 'v2.14.0',
    sizeMb: 64.2,
    category: 'Photography',
    bannerUrl: '/images/banner-photo-studio.jpg',
    downloadUrl: '',
    description:
      'Manual shutter, focus peaking, DNG capture, and precision color grading curves designed for mobile photographers.',
    changelog: 'New optical prism LUT pack, faster HDR merge pipeline, and histogram clipping warnings.',
    minAndroid: 'Android 11.0+',
    isSlider: true,
    sliderOrder: 2,
    isFeatured: true,
    downloads: 12950,
    createdBy: 'seed',
    createdAt: '2026-12-09T09:15:00.000Z',
    updatedAt: '2026-12-16T14:20:00.000Z',
  },
  {
    id: 'framecut-pro',
    name: 'FrameCut Editor',
    packageName: 'io.framecut.mobile',
    developer: 'FrameCut Tools',
    version: 'v5.1.4',
    sizeMb: 128.5,
    category: 'Media',
    bannerUrl: '/images/banner-video-editor.jpg',
    downloadUrl: '',
    description:
      'Multi-track 4K timeline editor with hardware-accelerated exports, keyframe curves, and clean offline project backups.',
    changelog: 'Added magnetic ripple trim, 10-bit export preset, and improved proxy scrubbing speed.',
    minAndroid: 'Android 10.0+',
    isSlider: true,
    sliderOrder: 3,
    isFeatured: true,
    downloads: 9410,
    createdBy: 'seed',
    createdAt: '2026-12-08T10:00:00.000Z',
    updatedAt: '2026-12-15T16:45:00.000Z',
  },
  {
    id: 'mono-deck-audio',
    name: 'MonoDeck Player',
    packageName: 'com.monodeck.audio',
    developer: 'MonoDeck Acoustics',
    version: 'v1.9.7',
    sizeMb: 24.8,
    category: 'Media',
    bannerUrl: '/images/banner-sound-wave.jpg',
    downloadUrl: '',
    description:
      'Lossless FLAC and WAV audio player featuring a 10-band parametric equalizer, gapless playback, and zero background telemetry.',
    changelog: 'Updated USB DAC exclusive driver and refined rotary gain control response.',
    minAndroid: 'Android 9.0+',
    isSlider: false,
    sliderOrder: 4,
    isFeatured: true,
    downloads: 7630,
    createdBy: 'seed',
    createdAt: '2026-12-06T12:00:00.000Z',
    updatedAt: '2026-12-14T08:10:00.000Z',
  },
  {
    id: 'glass-archive-files',
    name: 'GlassFile Vault',
    packageName: 'org.glassfile.manager',
    developer: 'GlassFile Open',
    version: 'v4.0.3',
    sizeMb: 18.4,
    category: 'Utilities',
    bannerUrl: '/images/banner-cloud-vault.jpg',
    downloadUrl: '',
    description:
      'Lightweight dual-pane file manager supporting encrypted ZIP/7z archives, LAN transfers, and SHA-256 package checksums.',
    changelog: 'Added instant APK signature inspector and batch archive extraction queue.',
    minAndroid: 'Android 8.1+',
    isSlider: false,
    sliderOrder: 5,
    isFeatured: true,
    downloads: 15280,
    createdBy: 'seed',
    createdAt: '2026-12-04T07:30:00.000Z',
    updatedAt: '2026-12-12T17:00:00.000Z',
  },
  {
    id: 'ridge-gps-pace',
    name: 'RidgeTrack GPS',
    packageName: 'com.ridgetrack.pace',
    developer: 'Alpine Trail Systems',
    version: 'v2.6.0',
    sizeMb: 46.9,
    category: 'Productivity',
    bannerUrl: '/images/banner-fitness-tracker.jpg',
    downloadUrl: '',
    description:
      'Offline topographic route recorder with elevation profiles, GPX import/export, and battery-optimized GPS polling for long hikes.',
    changelog: 'Improved barometric elevation smoothing and added dark trail map contrast mode.',
    minAndroid: 'Android 9.0+',
    isSlider: false,
    sliderOrder: 6,
    isFeatured: false,
    downloads: 5890,
    createdBy: 'seed',
    createdAt: '2026-12-02T11:00:00.000Z',
    updatedAt: '2026-12-11T09:40:00.000Z',
  },
];

async function ensureDataDirs(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

async function atomicWrite(filePath: string, content: string): Promise<void> {
  await ensureDataDirs();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tmpPath, content, 'utf8');
  await fs.rename(tmpPath, filePath);
}

export async function readApks(): Promise<ApkItem[]> {
  await ensureDataDirs();
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as ApkItem[];
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') {
      console.error('Failed to read APK store:', err);
    }
  }
  await atomicWrite(STORE_PATH, JSON.stringify(INITIAL_APKS, null, 2));
  return INITIAL_APKS;
}

export async function writeApks(items: ApkItem[]): Promise<void> {
  await atomicWrite(STORE_PATH, JSON.stringify(items, null, 2));
}

export async function listApks(): Promise<ApkItem[]> {
  const items = await readApks();
  return [...items].sort((a, b) => {
    const tA = new Date(a.updatedAt).getTime();
    const tB = new Date(b.updatedAt).getTime();
    return tB - tA;
  });
}

export async function getApkById(id: string): Promise<ApkItem | null> {
  const items = await readApks();
  return items.find((item) => item.id === id) ?? null;
}

function slugifyId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'apk'}-${suffix}`;
}

export async function createApk(input: ApkPayloadInput, adminEmail: string): Promise<ApkItem> {
  const items = await readApks();
  const now = new Date().toISOString();
  const newItem: ApkItem = {
    id: slugifyId(input.name),
    name: input.name,
    packageName: input.packageName || `com.pakvault.${slugifyId(input.name).replace(/-/g, '.')}`,
    developer: input.developer || 'Independent',
    version: input.version,
    sizeMb: Math.round(input.sizeMb * 10) / 10,
    category: input.category,
    bannerUrl: input.bannerUrl,
    downloadUrl: input.downloadUrl || '',
    description: input.description,
    changelog: input.changelog || 'Initial release package.',
    minAndroid: input.minAndroid || 'Android 9.0+',
    isSlider: Boolean(input.isSlider),
    sliderOrder: input.sliderOrder ?? 10,
    isFeatured: Boolean(input.isFeatured),
    downloads: 0,
    createdBy: adminEmail,
    createdAt: now,
    updatedAt: now,
  };
  await writeApks([newItem, ...items]);
  return newItem;
}

export async function updateApk(id: string, input: Partial<ApkPayloadInput>): Promise<ApkItem | null> {
  const items = await readApks();
  const idx = items.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  const current = items[idx];
  const updated: ApkItem = {
    ...current,
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.packageName !== undefined ? { packageName: input.packageName } : {}),
    ...(input.developer !== undefined ? { developer: input.developer || 'Independent' } : {}),
    ...(input.version !== undefined ? { version: input.version } : {}),
    ...(input.sizeMb !== undefined ? { sizeMb: Math.round(input.sizeMb * 10) / 10 } : {}),
    ...(input.category !== undefined ? { category: input.category } : {}),
    ...(input.bannerUrl !== undefined ? { bannerUrl: input.bannerUrl } : {}),
    ...(input.downloadUrl !== undefined ? { downloadUrl: input.downloadUrl } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.changelog !== undefined ? { changelog: input.changelog } : {}),
    ...(input.minAndroid !== undefined ? { minAndroid: input.minAndroid || 'Android 9.0+' } : {}),
    ...(input.isSlider !== undefined ? { isSlider: Boolean(input.isSlider) } : {}),
    ...(input.sliderOrder !== undefined ? { sliderOrder: input.sliderOrder } : {}),
    ...(input.isFeatured !== undefined ? { isFeatured: Boolean(input.isFeatured) } : {}),
    updatedAt: new Date().toISOString(),
  };
  items[idx] = updated;
  await writeApks(items);
  return updated;
}

export async function deleteApk(id: string): Promise<boolean> {
  const items = await readApks();
  const filtered = items.filter((item) => item.id !== id);
  if (filtered.length === items.length) return false;
  await writeApks(filtered);
  return true;
}

export async function incrementApkDownloads(id: string): Promise<ApkItem | null> {
  const items = await readApks();
  const idx = items.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  items[idx] = {
    ...items[idx],
    downloads: (items[idx].downloads || 0) + 1,
  };
  await writeApks(items);
  return items[idx];
}
