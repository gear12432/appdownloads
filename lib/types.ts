export const APK_CATEGORIES = [
  'Games',
  'Tools',
  'Media',
  'Productivity',
  'Utilities',
  'Photography',
] as const;

export type ApkCategory = (typeof APK_CATEGORIES)[number];

export interface ApkItem {
  id: string;
  name: string;
  packageName: string;
  developer: string;
  version: string;
  sizeMb: number;
  category: ApkCategory;
  bannerUrl: string;
  logoUrl: string;
  screenshots: string[];
  rating: number;
  reviewsLabel: string;
  ageRating: string;
  downloadUrl: string;
  description: string;
  changelog: string;
  minAndroid: string;
  isSlider: boolean;
  sliderOrder: number;
  isFeatured: boolean;
  downloads: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface BannerPreset {
  id: string;
  label: string;
  category: ApkCategory;
  url: string;
}

export const BANNER_PRESETS: BannerPreset[] = [
  {
    id: 'neon-racer',
    label: 'Coastal Highway Racer',
    category: 'Games',
    url: '/images/banner-neon-racer.jpg',
  },
  {
    id: 'photo-studio',
    label: 'Optical Lens Studio',
    category: 'Photography',
    url: '/images/banner-photo-studio.jpg',
  },
  {
    id: 'sound-wave',
    label: 'Studio Audio Console',
    category: 'Media',
    url: '/images/banner-sound-wave.jpg',
  },
  {
    id: 'cloud-vault',
    label: 'Glass Archive Vault',
    category: 'Utilities',
    url: '/images/banner-cloud-vault.jpg',
  },
  {
    id: 'video-editor',
    label: 'Cinema Grading Desk',
    category: 'Media',
    url: '/images/banner-video-editor.jpg',
  },
  {
    id: 'fitness-tracker',
    label: 'Alpine Ridge Trail',
    category: 'Productivity',
    url: '/images/banner-fitness-tracker.jpg',
  },
];

export function formatSizeMb(sizeMb: number): string {
  if (!Number.isFinite(sizeMb) || sizeMb < 0) return '0.0 MB';
  if (sizeMb >= 1024) {
    return `${(sizeMb / 1024).toFixed(2)} GB`;
  }
  return `${sizeMb.toFixed(1)} MB`;
}

export function formatDownloads(count: number): string {
  if (!Number.isFinite(count) || count < 0) return '0';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(Math.floor(count));
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recently updated';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
