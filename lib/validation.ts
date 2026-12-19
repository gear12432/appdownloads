import { z } from 'zod';
import { APK_CATEGORIES } from './types';

export const SAFE_URL_REGEX = /^(https?:\/\/.+|\/(images|api\/uploads|api\/download)\/.+)$/i;
export const VERSION_REGEX = /^v?[0-9a-zA-Z._-]+$/;
export const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.length > 500) return false;
  return SAFE_URL_REGEX.test(trimmed);
}

export const apkPayloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'APK name must be at least 2 characters.')
    .max(100, 'APK name must be under 100 characters.'),
  packageName: z
    .string()
    .trim()
    .max(140, 'Package name must be under 140 characters.')
    .optional()
    .default(''),
  developer: z
    .string()
    .trim()
    .max(80, 'Developer name must be under 80 characters.')
    .optional()
    .default('Independent'),
  version: z
    .string()
    .trim()
    .min(1, 'Version is required.')
    .max(32, 'Version must be under 32 characters.')
    .regex(VERSION_REGEX, 'Use letters, numbers, dots, underscores, or hyphens.'),
  sizeMb: z
    .number({ message: 'Enter a valid file size in MB.' })
    .min(0.1, 'File size must be at least 0.1 MB.')
    .max(20000, 'File size must be under 20,000 MB.'),
  category: z.enum(APK_CATEGORIES),
  bannerUrl: z
    .string()
    .trim()
    .min(1, 'Select or upload a banner image.')
    .max(500, 'Banner URL is too long.')
    .refine(isSafeUrl, 'Banner URL must start with https://, http://, or a valid local path.'),
  downloadUrl: z
    .string()
    .trim()
    .max(500, 'Download URL is too long.')
    .optional()
    .default('')
    .refine((val) => val === '' || isSafeUrl(val), 'Download URL must start with https:// or http://.'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(800, 'Description must be under 800 characters.'),
  changelog: z
    .string()
    .trim()
    .max(500, 'Changelog must be under 500 characters.')
    .optional()
    .default(''),
  minAndroid: z
    .string()
    .trim()
    .max(30, 'Minimum Android text is too long.')
    .optional()
    .default('Android 9.0+'),
  isSlider: z.boolean().default(false),
  sliderOrder: z.number().int().min(0).max(1000).default(10),
  isFeatured: z.boolean().default(false),
});

export type ApkPayloadInput = z.infer<typeof apkPayloadSchema>;

export const authCredentialsSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});
