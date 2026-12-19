'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Upload, X, Check } from 'lucide-react';
import {
  APK_CATEGORIES,
  BANNER_PRESETS,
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

async function compressBannerToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });

    const maxWidth = 960;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/webp', 0.78);
    if (!dataUrl.startsWith('data:image/webp;base64,')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function isSafeBannerInput(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) {
    return v.length <= 280_000;
  }
  return /^(https?:\/\/.+|\.?\/(images|api\/uploads)\/.+)$/i.test(v);
}

export function ApkFormModal({
  open,
  editingApk,
  onClose,
  onSubmitPayload,
}: ApkFormModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(() => editingApk?.name ?? '');
  const [developer, setDeveloper] = useState(() => editingApk?.developer ?? '');
  const [packageName, setPackageName] = useState(() => editingApk?.packageName ?? '');
  const [version, setVersion] = useState(() => editingApk?.version ?? 'v1.0.0');
  const [sizeMb, setSizeMb] = useState(() => (editingApk ? String(editingApk.sizeMb) : '42.5'));
  const [category, setCategory] = useState<ApkCategory>(() => editingApk?.category ?? 'Tools');
  const [bannerUrl, setBannerUrl] = useState(() => editingApk?.bannerUrl ?? BANNER_PRESETS[0].url);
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

  const [uploadingBanner, setUploadingBanner] = useState(false);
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

  const handleBannerFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError('Please pick a JPG, PNG, or WebP image file.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size === 0 || file.size > MAX_INPUT_FILE_BYTES) {
      setError('Banner image must be smaller than 8 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploadingBanner(true);
    try {
      const compressed = await compressBannerToDataUrl(file);
      setBannerUrl(compressed);
    } catch {
      setError('Could not process that image. Try another JPG, PNG, or WebP file.');
    } finally {
      setUploadingBanner(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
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

    const trimmedBanner = bannerUrl.trim();
    if (!isSafeBannerInput(trimmedBanner)) {
      setError('Pick an image, choose a preset, or paste a valid https:// banner URL.');
      return;
    }

    const trimmedDownload = downloadUrl.trim();
    if (trimmedDownload && !/^https?:\/\//i.test(trimmedDownload)) {
      setError('Direct APK URL must start with https:// or http://.');
      return;
    }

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

            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              <div>
                <label className="block text-sm font-medium text-slate-900">
                  Banner image
                </label>

                <div className="mt-2 relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <BannerImage src={bannerUrl} alt={name || 'Banner preview'} />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleBannerFilePick}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingBanner}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-60"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploadingBanner ? 'Processing...' : 'Pick image from device'}
                  </button>

                  <input
                    type="text"
                    value={bannerUrl.startsWith('data:') ? '' : bannerUrl}
                    onChange={(e) => setBannerUrl(e.target.value)}
                    placeholder={
                      bannerUrl.startsWith('data:')
                        ? 'Custom device image selected (or paste https:// URL)'
                        : 'Or paste https:// banner URL'
                    }
                    aria-label="Banner image URL"
                    className="h-[38px] min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {BANNER_PRESETS.map((preset) => {
                    const selected = bannerUrl === preset.url;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setBannerUrl(preset.url)}
                        title={preset.label}
                        className={`relative aspect-[16/10] overflow-hidden rounded-lg border transition-all ${
                          selected
                            ? 'border-emerald-700 ring-2 ring-emerald-700/30'
                            : 'border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <BannerImage src={preset.url} alt={preset.label} />
                        {selected && (
                          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-700 text-white">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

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
                    placeholder="e.g. Velocity Music Pro"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="apk-category"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Category *
                  </label>
                  <select
                    id="apk-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ApkCategory)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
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
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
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
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="apk-developer"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Developer
                  </label>
                  <input
                    id="apk-developer"
                    type="text"
                    maxLength={80}
                    value={developer}
                    onChange={(e) => setDeveloper(e.target.value)}
                    placeholder="Studio name"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="apk-android"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Minimum Android
                  </label>
                  <input
                    id="apk-android"
                    type="text"
                    maxLength={30}
                    value={minAndroid}
                    onChange={(e) => setMinAndroid(e.target.value)}
                    placeholder="Android 9.0+"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="apk-package"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Package identifier
                  </label>
                  <input
                    id="apk-package"
                    type="text"
                    maxLength={140}
                    value={packageName}
                    onChange={(e) => setPackageName(e.target.value)}
                    placeholder="com.studio.appname"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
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
                    placeholder="https://example.com/app.apk"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="apk-description"
                  className="block text-sm font-medium text-slate-700"
                >
                  Description *
                </label>
                <textarea
                  id="apk-description"
                  rows={3}
                  required
                  minLength={10}
                  maxLength={800}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Summarize what this APK does and its main highlights..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div>
                <label
                  htmlFor="apk-changelog"
                  className="block text-sm font-medium text-slate-700"
                >
                  Release notes
                </label>
                <input
                  id="apk-changelog"
                  type="text"
                  maxLength={500}
                  value={changelog}
                  onChange={(e) => setChangelog(e.target.value)}
                  placeholder="Bug fixes, performance updates, or new features"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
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
                  className="inline-flex min-h-[42px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingBanner}
                  className="inline-flex min-h-[42px] items-center rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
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
