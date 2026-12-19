'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, X } from 'lucide-react';
import type { ApkItem } from '@/lib/types';
import { formatDownloads, formatShortDate, formatSizeMb } from '@/lib/types';
import { BannerImage } from './BannerImage';

interface ApkDetailDrawerProps {
  apk: ApkItem | null;
  onClose: () => void;
  onDownload: (item: ApkItem) => void;
  downloadingId: string | null;
}

export function ApkDetailDrawer({
  apk,
  onClose,
  onDownload,
  downloadingId,
}: ApkDetailDrawerProps) {
  useEffect(() => {
    if (!apk) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [apk, onClose]);

  return (
    <AnimatePresence>
      {apk && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="apk-detail-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
              <BannerImage src={apk.bannerUrl} alt={apk.name} />
              <div
                className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/20"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close details"
                className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-lg bg-slate-950/60 text-white backdrop-blur-sm transition-colors hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="absolute bottom-4 left-6 right-6">
                <p className="text-xs font-medium text-slate-200">
                  {apk.category} <span aria-hidden="true">·</span> {apk.developer}
                </p>
                <h2
                  id="apk-detail-title"
                  className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
                >
                  {apk.name}
                </h2>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-slate-200 pb-6 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-slate-500">Version</p>
                  <p className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-900">
                    {apk.version}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">File size</p>
                  <p className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-900">
                    {formatSizeMb(apk.sizeMb)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Requires</p>
                  <p className="mt-1 text-sm font-medium text-slate-900">{apk.minAndroid}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Downloads</p>
                  <p className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-900">
                    {formatDownloads(apk.downloads)}
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <h3 className="text-sm font-semibold text-slate-900">About this package</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{apk.description}</p>
              </div>

              {apk.changelog && (
                <div className="mt-6">
                  <h3 className="text-sm font-semibold text-slate-900">What changed</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{apk.changelog}</p>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6">
                <div className="min-w-0 text-xs text-slate-500">
                  <p className="truncate font-mono text-slate-700">{apk.packageName}</p>
                  <p className="mt-0.5">Updated {formatShortDate(apk.updatedAt)}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onDownload(apk)}
                  disabled={downloadingId === apk.id}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {downloadingId === apk.id
                    ? 'Starting download...'
                    : `Download APK (${formatSizeMb(apk.sizeMb)})`}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
