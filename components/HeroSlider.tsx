'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Download, Info } from 'lucide-react';
import type { ApkItem } from '@/lib/types';
import { formatDownloads, formatSizeMb } from '@/lib/types';
import { BannerImage } from './BannerImage';

interface HeroSliderProps {
  slides: ApkItem[];
  onDownload: (item: ApkItem) => void;
  onSelectDetail: (item: ApkItem) => void;
  downloadingId: string | null;
}

export function HeroSlider({
  slides,
  onDownload,
  onSelectDetail,
  downloadingId,
}: HeroSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const count = slides.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;

  useEffect(() => {
    if (count <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [count, isPaused]);

  if (count === 0) {
    return (
      <section
        id="featured"
        className="mx-auto max-w-[1200px] px-5 pt-8 sm:px-6"
        aria-label="Featured releases"
      >
        <div className="flex flex-col items-start justify-center rounded-2xl border border-slate-200 bg-white px-8 py-14 sm:px-12">
          <h1 className="max-w-2xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
            Direct Android APK downloads, no account needed
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600">
            Browse verified packages and download straight to your device. Add slides from the Admin Panel to highlight featured releases here.
          </p>
        </div>
      </section>
    );
  }

  const current = slides[safeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + count) % count);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % count);
  };

  return (
    <section
      id="featured"
      className="mx-auto max-w-[1200px] px-5 pt-6 sm:px-6 sm:pt-8"
      aria-label="Featured APK slider"
    >
      <div
        className="relative aspect-[16/10] sm:aspect-[16/8.2] lg:aspect-[16/7.2] w-full overflow-hidden rounded-2xl bg-slate-900"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.id}
            initial={{ opacity: 0.25, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.25, scale: 0.995 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0"
          >
            <BannerImage src={current.bannerUrl} alt={current.name} />
            <div
              className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/48 to-slate-950/15"
              aria-hidden="true"
            />
          </motion.div>
        </AnimatePresence>

        {/* Slide Content Overlay */}
        <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10 lg:p-12">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium tracking-wide text-slate-200">
              <span>{current.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{current.version}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatSizeMb(current.sizeMb)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatDownloads(current.downloads)} downloads
              </span>
            </div>

            <h1 className="mt-2 font-display text-[clamp(1.75rem,3.6vw,3.15rem)] font-bold leading-[1.1] tracking-tight text-white [text-wrap:balance]">
              {current.name}
            </h1>

            <p className="mt-2.5 line-clamp-2 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
              {current.description}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onDownload(current)}
                disabled={downloadingId === current.id}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-700 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {downloadingId === current.id ? 'Preparing...' : 'Download APK'}
              </button>
              <button
                type="button"
                onClick={() => onSelectDetail(current)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/25 bg-slate-900/50 px-5 py-2.5 text-sm font-medium text-white whitespace-nowrap shrink-0 backdrop-blur-sm transition-colors hover:bg-slate-900/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Info className="h-4 w-4" aria-hidden="true" />
                View Details
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Arrows */}
        {count > 1 && (
          <>
            <div className="absolute right-5 bottom-6 hidden sm:flex items-center gap-2 sm:right-10 sm:bottom-10 lg:right-12 lg:bottom-12">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous featured APK"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/25 bg-slate-950/50 text-white backdrop-blur-sm transition-colors hover:bg-slate-900/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next featured APK"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/25 bg-slate-950/50 text-white backdrop-blur-sm transition-colors hover:bg-slate-900/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Slide Bar Indicators */}
      {count > 1 && (
        <div
          className="mt-3 flex items-center justify-between gap-4"
          aria-label="Slider pagination"
        >
          <div className="flex items-center gap-2">
            {slides.map((slide, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Show slide ${idx + 1}: ${slide.name}`}
                  aria-current={active ? 'true' : undefined}
                  className={`h-1.5 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                    active ? 'w-8 bg-emerald-700' : 'w-3 bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              );
            })}
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {String(safeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
          </span>
        </div>
      )}

      {/* Admin-uploaded slider screenshots shown below the Download APK button */}
      {current.screenshots && current.screenshots.length > 0 && (
        <div
          className="mt-4 flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory"
          aria-label={`${current.name} preview images`}
        >
          {current.screenshots.slice(0, 4).map((shotUrl, idx) => (
            <button
              key={`${current.id}-hero-shot-${idx}`}
              type="button"
              onClick={() => onSelectDetail(current)}
              aria-label={`Preview ${current.name} screenshot ${idx + 1}`}
              className="group relative aspect-[9/16] w-[30%] min-w-[116px] max-w-[160px] shrink-0 snap-start overflow-hidden rounded-xl border border-slate-200 bg-slate-900 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <BannerImage
                key={shotUrl}
                src={shotUrl}
                alt={`${current.name} slider image ${idx + 1}`}
                className="transition-transform duration-300 group-hover:scale-105"
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
