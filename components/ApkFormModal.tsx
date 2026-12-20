'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Upload, X, ImagePlus } from 'lucide-react';
import {
  APK_CATEGORIES,
  type ApkCategory,
  type ApkItem,
} from '@/lib/types';
import type { ApkPayloadInput } from '@/lib/validation';
import { BannerImage } from './BannerImage';

interface ApkFormModalProps {
  open: boolean;
  editingApk: ApkItem | null;
  onClose: () => void;
  onSubmitPayload: (payload: ApkPayloadInput, editingId: string | null) => Promise<void>;
}

const MAX_INPUT_FILE_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function compressImageToDataUrl(
  file: File,
  maxWidth: number,
  quality: number
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/webp', quality);
    if (!dataUrl.startsWith('data:image/webp;base64,')) {
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function isSafeImageInput(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) {
    return v.length <= 320_000;
  }
  return /^(https?:\/\/.+|\.?\/(images|api\/uploads|public\/images)\/.+)$/i.test(v);
}

function isPresetBannerUrl(url: string): boolean {
  return /\/images\/banner-(neon-racer|photo-studio|sound-wave|cloud-vault|video-editor|fitness-tracker)\.jpg$/i.test(
    url.trim()
  );
}

export function ApkFormModal({
  open,
  editingApk,
  onClose,
  onSubmitPayload,
}: ApkFormModalProps) {
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const multiShotInputRef = useRef<HTMLInputElement | null>(null);
  const slotInputRefs = useRef<Array<HTMLInputElement | null>>([null, null, null, null]);

  const [name, setName] = useState(() => editingApk?.name ?? '');
  const [developer, setDeveloper] = useState(() => editingApk?.developer ?? '');
  const [packageName, setPackageName] = useState(() => editingApk?.packageName ?? '');
  const [version, setVersion] = useState(() => editingApk?.version ?? 'v1.0.0');
  const [sizeMb, setSizeMb] = useState(() => (editingApk ? String(editingApk.sizeMb) : '42.5'));
  const [category, setCategory] = useState<ApkCategory>(() => editingApk?.category ?? 'Tools');
  const [bannerUrl, setBannerUrl] = useState(() =>
    editingApk?.bannerUrl && !isPresetBannerUrl(editingApk.bannerUrl)
      ? editingApk.bannerUrl
      : ''
  );
  const [logoUrl, setLogoUrl] = useState(() =>
    editingApk?.logoUrl && !isPresetBannerUrl(editingApk.logoUrl) ? editingApk.logoUrl : ''
  );
  const [screenshots, setScreenshots] = useState<string[]>(() => {
    const existing = editingApk?.screenshots ?? [];
    return [0, 1, 2, 3].map((i) => existing[i] ?? '');
  });
  const [rating, setRating] = useState(() =>
    editingApk ? String(editingApk.rating ?? 4.5) : '4.5'
  );
  const [reviewsLabel, setReviewsLabel] = useState(
    () => editingApk?.reviewsLabel ?? '1.2K reviews'
  );
  const [ageRating, setAgeRating] = useState(() => editingApk?.ageRating ?? '3+');
  const [downloadUrl, setDownloadUrl] = useState(() => editingApk?.downloadUrl ?? '');
  const [description, setDescription] = useState(() => editingApk?.description ?? '');
  const [changelog, setChangelog] = useState(() => editingApk?.changelog ?? '');
  const [minAndroid, setMinAndroid] = useState(() => editingApk?.minAndroid ?? 'Android 9.0+');
  const [isSlider, setIsSlider] = useState(() => Boolean(editingApk?.isSlider));
  const [sliderOrder, setSliderOrder] = useState(() =>
    editingApk ? String(editingApk.sliderOrder ?? 10) : '10'
  );
  const [isFeatured, setIsFeatured] = useState(() =>
    editingApk ? Boolean(editingApk.isFeatured) : true
  );

  const [processingSlot, setProcessingSlot] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const validateFile = (file: File): string | null => {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return 'Only JPG, PNG, or WebP images are supported.';
    }
    if (file.size === 0 || file.size > MAX_INPUT_FILE_BYTES) {
      return 'Image must be smaller than 8 MB.';
    }
    return null;
  };

  const handleBannerFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const problem = validateFile(file);
    if (problem) {
      setError(problem);
      e.target.value = '';
      return;
    }
    setProcessingSlot('banner');
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 0.76);
      setBannerUrl(dataUrl);
    } catch {
      setError('Could not read banner image.');
    } finally {
      setProcessingSlot(null);
      e.target.value = '';
    }
  };

  const handleLogoFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const problem = validateFile(file);
    if (problem) {
      setError(problem);
      e.target.value = '';
      return;
    }
    setProcessingSlot('logo');
    try {
      const dataUrl = await compressImageToDataUrl(file, 256, 0.82);
      setLogoUrl(dataUrl);
    } catch {
      setError('Could not read app logo image.');
    } finally {
      setProcessingSlot(null);
      e.target.value = '';
    }
  };

  const handleScreenshotSlotPick = async (slotIdx: number, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const problem = validateFile(file);
    if (problem) {
      setError(problem);
      e.target.value = '';
      return;
    }
    setProcessingSlot(`shot-${slotIdx}`);
    try {
      const dataUrl = await compressImageToDataUrl(file, 420, 0.62);
      setScreenshots((prev) => {
        const next = [...prev];
        next[slotIdx] = dataUrl;
        return next;
      });
    } catch {
      setError(`Could not read slider image ${slotIdx + 1}.`);
    } finally {
      setProcessingSlot(null);
      e.target.value = '';
    }
  };

  const handleMultiScreenshotsPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 4);
    if (!files.length) return;
    setError(null);
    setProcessingSlot('multi');
    try {
      const next = [...screenshots];
      let targetIdx = 0;
      for (const file of files) {
        const problem = validateFile(file);
        if (problem) {
          setError(problem);
          continue;
        }
        const dataUrl = await compressImageToDataUrl(file, 420, 0.62);
        while (targetIdx < 4 && next[targetIdx] && files.length < 4) {
          targetIdx++;
        }
        if (targetIdx >= 4) break;
        next[targetIdx] = dataUrl;
        targetIdx++;
      }
      setScreenshots(next);
    } catch {
      setError('Could not read one or more slider images.');
    } finally {
      setProcessingSlot(null);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const numericSize = Number(sizeMb);
    if (!Number.isFinite(numericSize) || numericSize < 0.1) {
      setError('Enter a valid file size in MB (at least 0.1).');
      return;
    }

    const cleanedShots = screenshots.map((s) => s.trim()).filter((s) => s.length > 0).slice(0, 4);
    for (const shot of cleanedShots) {
      if (!isSafeImageInput(shot)) {
        setError('Each slider image must be a valid JPG, PNG, or WebP image.');
        return;
      }
    }

    const trimmedLogo = logoUrl.trim();
    if (trimmedLogo && !isSafeImageInput(trimmedLogo)) {
      setError('App logo must be a valid image file or https:// URL.');
      return;
    }

    const trimmedBanner =
      bannerUrl.trim() || trimmedLogo || cleanedShots[0] || editingApk?.bannerUrl || '';
    if (!trimmedBanner || !isSafeImageInput(trimmedBanner)) {
      setError('Please pick at least an app logo, slider image, or banner image.');
      return;
    }

    const trimmedDownload = downloadUrl.trim();
    if (trimmedDownload && !/^https?:\/\//i.test(trimmedDownload)) {
      setError('Direct APK URL must start with https:// or http://.');
      return;
    }

    const numericRating = Math.max(0, Math.min(5, Number(rating) || 4.5));
    const numericOrder = Math.max(0, Math.min(1000, Math.floor(Number(sliderOrder) || 0)));

    setSubmitting(true);
    try {
      const payload: ApkPayloadInput = {
        name: name.trim(),
        developer: developer.trim() || 'Independent',
        packageName: packageName.trim(),
        version: version.trim(),
        sizeMb: numericSize,
        category,
        bannerUrl: trimmedBanner,
        logoUrl: trimmedLogo || trimmedBanner,
        screenshots: cleanedShots,
        rating: Math.round(numericRating * 10) / 10,
        reviewsLabel: reviewsLabel.trim() || '1.2K reviews',
        ageRating: ageRating.trim() || '3+',
        downloadUrl: trimmedDownload,
        description: description.trim(),
        changelog: changelog.trim(),
        minAndroid: minAndroid.trim() || 'Android 9.0+',
        isSlider,
        sliderOrder: numericOrder,
        isFeatured,
      };

      await onSubmitPayload(payload, editingApk?.id ?? null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save APK entry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="apk-form-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <h2
                id="apk-form-title"
                className="font-display text-xl font-bold tracking-tight text-slate-900"
              >
                {editingApk ? 'Edit APK Listing' : 'Upload New APK'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close form"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6 p-6">
              {/* App Logo Picker */}
              <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-white">
                  {logoUrl || bannerUrl ? (
                    <BannerImage src={logoUrl || bannerUrl} alt="App logo preview" />
                  ) : (
                    <ImagePlus className="h-6 w-6 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <label className="block text-sm font-semibold text-slate-900">
                    App logo
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleLogoFilePick}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      disabled={processingSlot !== null}
                      className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-60"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {processingSlot === 'logo' ? 'Processing...' : 'Pick App Logo'}
                    </button>
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl('')}
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        Reset
                      </button>
                    )}
                    <input
                      type="text"
                      value={logoUrl.startsWith('data:') ? '' : logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder={
                        logoUrl.startsWith('data:')
                          ? 'Logo picked from device'
                          : 'Or paste logo https:// URL'
                      }
                      aria-label="App logo URL"
                      className="h-[36px] min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 4 Slider / Screenshot Images Picker */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block text-sm font-semibold text-slate-900">
                      Slider screenshots (4 images)
                    </label>
                    <p className="text-xs text-slate-500">
                      Shown directly below the Download / Install button on the user website.
                    </p>
                  </div>
                  <input
                    ref={multiShotInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleMultiScreenshotsPick}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => multiShotInputRef.current?.click()}
                    disabled={processingSlot !== null}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {processingSlot === 'multi' ? 'Processing...' : 'Pick 4 images'}
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((idx) => {
                    const shot = screenshots[idx] || '';
                    return (
                      <div key={idx} className="space-y-1.5">
                        <input
                          ref={(el) => {
                            slotInputRefs.current[idx] = el;
                          }}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => handleScreenshotSlotPick(idx, e)}
                          className="hidden"
                        />
                        <div className="relative aspect-[9/14] w-full overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">
                          {shot ? (
                            <>
                              <BannerImage key={shot} src={shot} alt={`Slider image ${idx + 1}`} />
                              <button
                                type="button"
                                onClick={() =>
                                  setScreenshots((prev) => {
                                    const next = [...prev];
                                    next[idx] = '';
                                    return next;
                                  })
                                }
                                aria-label={`Remove slider image ${idx + 1}`}
                                className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-950/75 text-white hover:bg-slate-900"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => slotInputRefs.current[idx]?.click()}
                              className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-2 text-center text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <ImagePlus className="h-5 w-5 text-slate-400" />
                              <span>
                                {processingSlot === `shot-${idx}`
                                  ? 'Loading...'
                                  : `Image ${idx + 1}`}
                              </span>
                            </button>
                          )}
                        </div>
                        {shot && (
                          <button
                            type="button"
                            onClick={() => slotInputRefs.current[idx]?.click()}
                            className="w-full rounded-md border border-slate-200 bg-white py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Replace #{idx + 1}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Optional Custom Homepage Banner Upload (no preset images) */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-semibold text-slate-900">
                    Homepage banner (optional)
                  </label>
                  {bannerUrl && (
                    <button
                      type="button"
                      onClick={() => setBannerUrl('')}
                      className="text-xs font-medium text-red-600 hover:text-red-700"
                    >
                      Remove banner
                    </button>
                  )}
                </div>

                {bannerUrl && (
                  <div className="mt-2 relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    <BannerImage key={bannerUrl} src={bannerUrl} alt={name || 'Banner preview'} />
                  </div>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-2.5">
                  <input
                    ref={bannerInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleBannerFilePick}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => bannerInputRef.current?.click()}
                    disabled={processingSlot !== null}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-60"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {processingSlot === 'banner' ? 'Processing...' : 'Pick banner from device'}
                  </button>

                  <input
                    type="text"
                    value={bannerUrl.startsWith('data:') ? '' : bannerUrl}
                    onChange={(e) => setBannerUrl(e.target.value)}
                    placeholder={
                      bannerUrl.startsWith('data:')
                        ? 'Custom banner picked from device'
                        : 'Optional https:// banner URL (defaults to logo/slider)'
                    }
                    aria-label="Banner image URL"
                    className="h-[38px] min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>
              </div>

              {/* Core Fields */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="apk-name" className="block text-sm font-medium text-slate-700">
                    APK name *
                  </label>
                  <input
                    id="apk-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. GK Errow Plaza"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="apk-category" className="block text-sm font-medium text-slate-700">
                    Category *
                  </label>
                  <select
                    id="apk-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ApkCategory)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  >
                    {APK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="apk-version" className="block text-sm font-medium text-slate-700">
                    Version *
                  </label>
                  <input
                    id="apk-version"
                    type="text"
                    required
                    maxLength={32}
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="v2.4.1"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="apk-size" className="block text-sm font-medium text-slate-700">
                    Size (MB) *
                  </label>
                  <input
                    id="apk-size"
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="20000"
                    required
                    value={sizeMb}
                    onChange={(e) => setSizeMb(e.target.value)}
                    placeholder="42.5"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="apk-developer" className="block text-sm font-medium text-slate-700">
                    Developer
                  </label>
                  <input
                    id="apk-developer"
                    type="text"
                    maxLength={80}
                    value={developer}
                    onChange={(e) => setDeveloper(e.target.value)}
                    placeholder="Studio name"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="apk-android" className="block text-sm font-medium text-slate-700">
                    Minimum Android
                  </label>
                  <input
                    id="apk-android"
                    type="text"
                    maxLength={30}
                    value={minAndroid}
                    onChange={(e) => setMinAndroid(e.target.value)}
                    placeholder="Android 9.0+"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="apk-rating" className="block text-sm font-medium text-slate-700">
                    Rating (0 - 5)
                  </label>
                  <input
                    id="apk-rating"
                    type="number"
                    step="0.1"
                    min="0"
                    max="5"
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="apk-reviews"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Reviews
                    </label>
                    <input
                      id="apk-reviews"
                      type="text"
                      maxLength={40}
                      value={reviewsLabel}
                      onChange={(e) => setReviewsLabel(e.target.value)}
                      placeholder="5M reviews"
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="apk-age" className="block text-sm font-medium text-slate-700">
                      Age rating
                    </label>
                    <select
                      id="apk-age"
                      value={ageRating}
                      onChange={(e) => setAgeRating(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    >
                      <option value="3+">3+</option>
                      <option value="7+">7+</option>
                      <option value="12+">12+</option>
                      <option value="16+">16+</option>
                      <option value="18+">18+</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="apk-package" className="block text-sm font-medium text-slate-700">
                    Package identifier
                  </label>
                  <input
                    id="apk-package"
                    type="text"
                    maxLength={140}
                    value={packageName}
                    onChange={(e) => setPackageName(e.target.value)}
                    placeholder="com.studio.appname"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="apk-download-url"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Direct APK URL (optional)
                  </label>
                  <input
                    id="apk-download-url"
                    type="url"
                    maxLength={500}
                    value={downloadUrl}
                    onChange={(e) => setDownloadUrl(e.target.value)}
                    placeholder="https://github.com/user/repo/releases/download/v1/app.apk"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Use a direct GitHub Releases or raw .apk file link (not a repo page).
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="apk-description" className="block text-sm font-medium text-slate-700">
                  About this app *
                </label>
                <textarea
                  id="apk-description"
                  rows={3}
                  required
                  minLength={10}
                  maxLength={1200}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your app features..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="apk-changelog" className="block text-sm font-medium text-slate-700">
                  What&apos;s new
                </label>
                <input
                  id="apk-changelog"
                  type="text"
                  maxLength={500}
                  value={changelog}
                  onChange={(e) => setChangelog(e.target.value)}
                  placeholder="Bug fixes, performance updates, or new features"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-900">
                  <input
                    type="checkbox"
                    checked={isSlider}
                    onChange={(e) => setIsSlider(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-emerald-700"
                  />
                  Show in Hero Slider
                </label>

                {isSlider && (
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <span>Order</span>
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={sliderOrder}
                      onChange={(e) => setSliderOrder(e.target.value)}
                      className="h-8 w-20 rounded-md border border-slate-300 bg-white px-2 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </label>
                )}

                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-900">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-emerald-700"
                  />
                  Featured release
                </label>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                >
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[42px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || processingSlot !== null}
                  className="inline-flex min-h-[42px] items-center rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : editingApk
                    ? 'Save Changes'
                    : 'Publish APK'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
