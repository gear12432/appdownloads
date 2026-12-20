'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  Gamepad2,
  LayoutGrid,
  MoreVertical,
  Search,
  Settings,
  Star,
  X,
} from 'lucide-react';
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
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [showMoreInfo, setShowMoreInfo] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!apk) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxIdx !== null) {
          setLightboxIdx(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [apk, lightboxIdx, onClose]);

  const gallery = apk
    ? apk.screenshots && apk.screenshots.length > 0
      ? apk.screenshots.slice(0, 4)
      : [apk.bannerUrl].filter(Boolean)
    : [];

  const isSaved = apk ? savedIds.includes(apk.id) : false;

  const toggleSaved = () => {
    if (!apk) return;
    setSavedIds((prev) =>
      prev.includes(apk.id) ? prev.filter((id) => id !== apk.id) : [...prev, apk.id]
    );
  };

  const logoSrc = apk ? apk.logoUrl || apk.bannerUrl : '';

  return (
    <AnimatePresence>
      {apk && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center sm:p-4"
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
            className="hidden sm:block absolute inset-0 bg-black/70 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-full w-full flex-col bg-[#131417] text-[#E8EAED] sm:h-auto sm:max-h-[92vh] sm:max-w-[460px] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-[#2C2D33] sm:shadow-2xl"
          >
            {/* Top App Bar */}
            <div className="flex h-14 shrink-0 items-center justify-between px-3">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#E8EAED] transition-colors hover:bg-white/10"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleSaved}
                  aria-label={isSaved ? 'Remove bookmark' : 'Save bookmark'}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[#E8EAED] transition-colors hover:bg-white/10"
                >
                  <Bookmark
                    className="h-5 w-5"
                    fill={isSaved ? '#A8C7FA' : 'none'}
                    color={isSaved ? '#A8C7FA' : '#E8EAED'}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setShowMoreInfo((v) => !v)}
                  aria-label="More app info"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[#E8EAED] transition-colors hover:bg-white/10"
                >
                  <MoreVertical className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 pb-6">
              {/* App Header: Rounded Logo + Title + Developer */}
              <div className="mt-2 flex items-start gap-4">
                <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl border border-[#2C2D33] bg-[#1E1F24]">
                  <BannerImage src={logoSrc} alt={`${apk.name} logo`} />
                </div>

                <div className="min-w-0 flex-1 pt-0.5">
                  <h2
                    id="apk-detail-title"
                    className="font-display text-[23px] font-semibold leading-tight tracking-tight text-[#F1F3F4]"
                  >
                    {apk.name}
                  </h2>
                  <p className="mt-1 text-sm font-medium text-[#A8C7FA]">
                    {apk.developer || 'Independent'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#9AA0A6]">
                    {apk.category} · {apk.version}
                  </p>
                </div>
              </div>

              {/* Play Store Horizontal Stats Strip */}
              <div className="mt-6 flex items-center justify-between">
                <div className="flex min-w-0 flex-1 flex-col items-center px-1 text-center">
                  <span className="inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums text-[#F1F3F4]">
                    {(apk.rating || 4.5).toFixed(1)}
                    <Star className="h-3.5 w-3.5 fill-[#F1F3F4] text-[#F1F3F4]" />
                  </span>
                  <span className="mt-1 truncate max-w-full text-[10px] text-[#9AA0A6]">
                    {apk.reviewsLabel || 'Reviews'}
                  </span>
                </div>

                <div className="h-7 w-px shrink-0 bg-[#2F3136]" aria-hidden="true" />

                <div className="flex min-w-0 flex-1 flex-col items-center px-1 text-center">
                  <span className="inline-flex h-[18px] items-center justify-center rounded-[3px] border border-[#E8EAED] px-1 text-[10px] font-bold leading-none text-[#F1F3F4]">
                    {apk.ageRating || '3+'}
                  </span>
                  <span className="mt-1 truncate max-w-full text-[10px] text-[#9AA0A6]">
                    Rated for {apk.ageRating || '3+'}
                  </span>
                </div>

                <div className="h-7 w-px shrink-0 bg-[#2F3136]" aria-hidden="true" />

                <div className="flex min-w-0 flex-1 flex-col items-center px-1 text-center">
                  <Download className="h-4 w-4 text-[#F1F3F4]" aria-hidden="true" />
                  <span className="mt-1 truncate max-w-full font-mono text-[10px] tabular-nums text-[#9AA0A6]">
                    {formatSizeMb(apk.sizeMb)}
                  </span>
                </div>

                <div className="h-7 w-px shrink-0 bg-[#2F3136]" aria-hidden="true" />

                <div className="flex min-w-0 flex-1 flex-col items-center px-1 text-center">
                  <span className="text-[13px] font-semibold tabular-nums text-[#F1F3F4]">
                    {formatDownloads(apk.downloads)}
                  </span>
                  <span className="mt-1 truncate max-w-full text-[10px] text-[#9AA0A6]">
                    Downloads
                  </span>
                </div>
              </div>

              {/* Full-width Install / Download Pill Button */}
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => onDownload(apk)}
                  disabled={downloadingId === apk.id}
                  className="flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#A8C7FA] px-6 py-3 text-sm font-semibold text-[#062E6F] transition-colors hover:bg-[#C2D8FC] disabled:opacity-60"
                >
                  {downloadingId === apk.id ? 'Starting download...' : 'Install'}
                </button>
              </div>

              {/* Admin-uploaded Slider Screenshots directly below Install / Download button */}
              {gallery.length > 0 && (
                <div
                  className={
                    gallery.length === 1
                      ? 'mt-6'
                      : 'mt-6 -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2'
                  }
                >
                  {gallery.map((shotUrl, idx) => (
                    <button
                      key={`${apk.id}-shot-${idx}`}
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      aria-label={`View screenshot ${idx + 1}`}
                      className={
                        gallery.length === 1
                          ? 'relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#2C2D33] bg-[#1E1F24] transition-transform active:scale-[0.99]'
                          : 'relative aspect-[9/16] w-[54%] min-w-[165px] max-w-[205px] shrink-0 snap-start overflow-hidden rounded-xl border border-[#2C2D33] bg-[#1E1F24] transition-transform active:scale-[0.98]'
                      }
                    >
                      <BannerImage
                        key={shotUrl}
                        src={shotUrl}
                        alt={`${apk.name} screenshot ${idx + 1}`}
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* About this app */}
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => setShowMoreInfo((v) => !v)}
                  className="flex w-full items-center justify-between text-left"
                >
                  <h3 className="font-display text-lg font-semibold text-[#F1F3F4]">
                    About this app
                  </h3>
                  <ArrowRight
                    className={`h-5 w-5 text-[#9AA0A6] transition-transform ${
                      showMoreInfo ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                <p className="mt-3 text-[15px] leading-relaxed text-[#C4C7C5]">
                  {apk.description}
                </p>
              </div>

              {/* Expanded App Info / Release Notes */}
              {(showMoreInfo || apk.changelog) && (
                <div className="mt-5 space-y-4 border-t border-[#2C2D33] pt-5">
                  {apk.changelog && (
                    <div>
                      <h4 className="text-sm font-semibold text-[#F1F3F4]">What&apos;s new</h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#C4C7C5]">
                        {apk.changelog}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-[#1E1F24] p-3">
                      <p className="text-[#9AA0A6]">Version</p>
                      <p className="mt-1 font-mono text-sm font-medium text-[#F1F3F4]">
                        {apk.version}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#1E1F24] p-3">
                      <p className="text-[#9AA0A6]">Requires</p>
                      <p className="mt-1 text-sm font-medium text-[#F1F3F4]">
                        {apk.minAndroid}
                      </p>
                    </div>
                    <div className="col-span-2 rounded-xl bg-[#1E1F24] p-3">
                      <p className="text-[#9AA0A6]">Package</p>
                      <p className="mt-1 truncate font-mono text-xs text-[#E8EAED]">
                        {apk.packageName}
                      </p>
                      <p className="mt-1 text-[11px] text-[#9AA0A6]">
                        Updated {formatShortDate(apk.updatedAt)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Dark Navigation Bar */}
            <nav
              aria-label="Detail navigation"
              className="grid h-16 shrink-0 grid-cols-4 border-t border-[#26282E] bg-[#1A1C20] px-2"
            >
              <button
                type="button"
                onClick={onClose}
                className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#A8C7FA]"
              >
                <span className="flex h-7 w-12 items-center justify-center rounded-full bg-[#004A77]">
                  <Gamepad2 className="h-4 w-4 text-[#C2E7FF]" />
                </span>
                Games
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#C4C7C5] hover:text-white"
              >
                <LayoutGrid className="h-5 w-5" />
                Apps
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#C4C7C5] hover:text-white"
              >
                <Search className="h-5 w-5" />
                Search
              </button>
              <Link
                href="/admin"
                onClick={onClose}
                className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#C4C7C5] hover:text-white"
              >
                <Settings className="h-5 w-5" />
                Admin
              </Link>
            </nav>
          </motion.div>

          {/* Fullscreen Screenshot Lightbox */}
          {lightboxIdx !== null && gallery[lightboxIdx] && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 p-4">
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close image viewer"
                className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((prev) =>
                        prev === null ? 0 : (prev - 1 + gallery.length) % gallery.length
                      )
                    }
                    aria-label="Previous screenshot"
                    className="absolute left-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((prev) =>
                        prev === null ? 0 : (prev + 1) % gallery.length
                      )
                    }
                    aria-label="Next screenshot"
                    className="absolute right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
              <div className="max-h-[86vh] max-w-md overflow-hidden rounded-2xl border border-white/15">
                <BannerImage
                  key={gallery[lightboxIdx]}
                  src={gallery[lightboxIdx]}
                  alt={`${apk.name} screenshot ${lightboxIdx + 1}`}
                  className="max-h-[86vh] w-auto object-contain"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
