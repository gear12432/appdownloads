'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  MoreVertical,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import type { ApkItem } from '@/lib/types';
import { formatDownloads, formatShortDate, formatSizeMb } from '@/lib/types';
import {
  buildAndroidIntentUrl,
  checkInstalledAndroidApp,
  downloadApkWithProgress,
  formatBytes,
  normalizeApkDownloadUrl,
  triggerFileDownload,
  type DownloadPhase,
} from '@/lib/apkDownload';
import { BannerImage } from './BannerImage';

interface ApkDetailDrawerProps {
  apk: ApkItem | null;
  onClose: () => void;
  onDownloadRecorded?: (item: ApkItem) => void;
  /** Optional legacy prop kept for backwards compatibility */
  onDownload?: (item: ApkItem) => void;
  downloadingId?: string | null;
}

export function ApkDetailDrawer({
  apk,
  onClose,
  onDownloadRecorded,
}: ApkDetailDrawerProps) {
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [showMoreInfo, setShowMoreInfo] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const [phase, setPhase] = useState<DownloadPhase>('idle');
  const [progressPct, setProgressPct] = useState<number | null>(null);
  const [loadedBytes, setLoadedBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState<number | null>(null);
  const [downloadedUrl, setDownloadedUrl] = useState<string | null>(null);
  const [downloadedFilename, setDownloadedFilename] = useState<string>('app.apk');
  const [downloadIsBlob, setDownloadIsBlob] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [showInstallDialog, setShowInstallDialog] = useState(false);

  const activeApkIdRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const downloadingLockRef = useRef(false);

  const cleanupBlob = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, []);

  // Reset download state when switching to a different APK or closing
  useEffect(() => {
    const nextId = apk?.id ?? null;
    if (activeApkIdRef.current === nextId) return;
    activeApkIdRef.current = nextId;

    abortRef.current?.abort();
    abortRef.current = null;
    cleanupBlob();
    downloadingLockRef.current = false;

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setPhase('idle');
      setProgressPct(null);
      setLoadedBytes(0);
      setTotalBytes(null);
      setDownloadedUrl(null);
      setDownloadIsBlob(false);
      setErrorMsg(null);
      setLaunchError(null);
      setShowInstallDialog(false);
      setShowMoreInfo(false);
      setLightboxIdx(null);
    });

    if (apk?.packageName) {
      void checkInstalledAndroidApp(apk.packageName).then((installed) => {
        if (!cancelled && installed && activeApkIdRef.current === apk.id) {
          setPhase('installed');
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [apk, cleanupBlob]);

  // Cleanup active request / blob URL on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      cleanupBlob();
    };
  }, [cleanupBlob]);

  useEffect(() => {
    if (!apk) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showInstallDialog) {
          setShowInstallDialog(false);
        } else if (lightboxIdx !== null) {
          setLightboxIdx(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [apk, lightboxIdx, showInstallDialog, onClose]);

  const handleStartDownload = async () => {
    if (!apk || downloadingLockRef.current || phase === 'downloading') return;

    setErrorMsg(null);
    setLaunchError(null);

    const normalized = normalizeApkDownloadUrl(apk.downloadUrl || '', apk.name, apk.version);
    if (!normalized.ok) {
      setPhase('error');
      setErrorMsg(normalized.reason || 'Invalid APK download URL.');
      return;
    }

    downloadingLockRef.current = true;
    cleanupBlob();
    const controller = new AbortController();
    abortRef.current = controller;

    setPhase('downloading');
    setProgressPct(null);
    setLoadedBytes(0);
    setTotalBytes(null);
    setDownloadedFilename(normalized.filename);

    try {
      const result = await downloadApkWithProgress(
        normalized.url,
        normalized.filename,
        controller.signal,
        (loaded, total) => {
          if (activeApkIdRef.current !== apk.id) return;
          setLoadedBytes(loaded);
          setTotalBytes(total);
          if (total && total > 0) {
            setProgressPct(Math.min(100, Math.round((loaded / total) * 100)));
          } else {
            setProgressPct(null);
          }
        }
      );

      if (activeApkIdRef.current !== apk.id) {
        if (result.blobUrl) URL.revokeObjectURL(result.blobUrl);
        return;
      }

      if (result.mode === 'blob' && result.blobUrl) {
        blobUrlRef.current = result.blobUrl;
        setDownloadedUrl(result.blobUrl);
        setDownloadIsBlob(true);
        setProgressPct(100);
        setPhase('complete');
        setShowInstallDialog(true);
        triggerFileDownload(result.blobUrl, result.filename);
      } else {
        setDownloadedUrl(normalized.url);
        setDownloadIsBlob(false);
        setProgressPct(null);
        setPhase('started');
        setShowInstallDialog(true);
        triggerFileDownload(normalized.url, normalized.filename);
      }

      onDownloadRecorded?.(apk);
    } catch (err) {
      if (activeApkIdRef.current !== apk.id) return;
      setPhase('error');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Download failed. Please check your connection and retry.'
      );
    } finally {
      downloadingLockRef.current = false;
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const handleInstallApk = () => {
    if (!apk || !downloadedUrl) return;
    setLaunchError(null);
    triggerFileDownload(downloadedUrl, downloadedFilename);
  };

  const handleConfirmInstalled = async () => {
    if (!apk) return;
    setLaunchError(null);
    const verified = await checkInstalledAndroidApp(apk.packageName);
    if (verified) {
      setPhase('installed');
      return;
    }
    // Honest user confirmation fallback since browsers cannot silently verify sideloaded APKs
    setPhase('installed');
  };

  const handleOpenInstalledApp = () => {
    if (!apk) return;
    setLaunchError(null);
    const intentUrl = buildAndroidIntentUrl(apk.packageName);
    if (!intentUrl) {
      setLaunchError(
        'Cannot launch app because its Android package ID is missing or invalid.'
      );
      return;
    }

    const isAndroid =
      typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
    if (!isAndroid) {
      setLaunchError(
        `Opening installed APKs directly is supported on Android Chrome. Package ID: ${apk.packageName}`
      );
      return;
    }

    let hidden = false;
    const onVisChange = () => {
      if (document.hidden) hidden = true;
    };
    document.addEventListener('visibilitychange', onVisChange);
    window.location.href = intentUrl;

    window.setTimeout(() => {
      document.removeEventListener('visibilitychange', onVisChange);
      if (!hidden) {
        setLaunchError(
          `${apk.name} could not be opened. Make sure the APK installation finished on your Android device.`
        );
      }
    }, 1500);
  };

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

  const downloadingLabel =
    progressPct !== null
      ? `Downloading ${progressPct}%`
      : loadedBytes > 0
      ? `Downloading ${formatBytes(loadedBytes)}`
      : 'Downloading...';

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
            className="relative z-10 flex h-full w-full flex-col overflow-hidden bg-[#131417] text-[#E8EAED] sm:h-auto sm:max-h-[92vh] sm:max-w-[460px] sm:rounded-3xl sm:border sm:border-[#2C2D33] sm:shadow-2xl"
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

            {/* Scrollable Body — uses full height cleanly with zero bottom nav bar */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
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
                  <span className="mt-1 max-w-full truncate text-[10px] text-[#9AA0A6]">
                    {apk.reviewsLabel || 'Reviews'}
                  </span>
                </div>

                <div className="h-7 w-px shrink-0 bg-[#2F3136]" aria-hidden="true" />

                <div className="flex min-w-0 flex-1 flex-col items-center px-1 text-center">
                  <span className="inline-flex h-[18px] items-center justify-center rounded-[3px] border border-[#E8EAED] px-1 text-[10px] font-bold leading-none text-[#F1F3F4]">
                    {apk.ageRating || '3+'}
                  </span>
                  <span className="mt-1 max-w-full truncate text-[10px] text-[#9AA0A6]">
                    Rated for {apk.ageRating || '3+'}
                  </span>
                </div>

                <div className="h-7 w-px shrink-0 bg-[#2F3136]" aria-hidden="true" />

                <div className="flex min-w-0 flex-1 flex-col items-center px-1 text-center">
                  <Download className="h-4 w-4 text-[#F1F3F4]" aria-hidden="true" />
                  <span className="mt-1 max-w-full truncate font-mono text-[10px] tabular-nums text-[#9AA0A6]">
                    {formatSizeMb(apk.sizeMb)}
                  </span>
                </div>

                <div className="h-7 w-px shrink-0 bg-[#2F3136]" aria-hidden="true" />

                <div className="flex min-w-0 flex-1 flex-col items-center px-1 text-center">
                  <span className="text-[13px] font-semibold tabular-nums text-[#F1F3F4]">
                    {formatDownloads(apk.downloads)}
                  </span>
                  <span className="mt-1 max-w-full truncate text-[10px] text-[#9AA0A6]">
                    Downloads
                  </span>
                </div>
              </div>

              {/* Google Play Store Style Pill Install / Download / Open Workflow */}
              <div className="mt-6 space-y-2.5">
                {phase === 'idle' && (
                  <button
                    type="button"
                    onClick={handleStartDownload}
                    className="flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#A8C7FA] px-6 py-3 text-[15px] font-semibold text-[#062E6F] transition-colors hover:bg-[#C2D8FC] active:bg-[#93B8F8]"
                  >
                    Install
                  </button>
                )}

                {phase === 'downloading' && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled
                      aria-busy="true"
                      className="flex min-h-[46px] w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-full bg-[#A8C7FA]/80 px-6 py-3 text-[15px] font-semibold text-[#062E6F]"
                    >
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                      <span className="tabular-nums">{downloadingLabel}</span>
                    </button>
                    {progressPct !== null && (
                      <div className="space-y-1">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2C2D33]">
                          <div
                            className="h-full rounded-full bg-[#A8C7FA] transition-[width] duration-150 ease-out"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        {totalBytes !== null && (
                          <p className="text-center font-mono text-[11px] tabular-nums text-[#9AA0A6]">
                            {formatBytes(loadedBytes)} / {formatBytes(totalBytes)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {(phase === 'complete' || phase === 'started') && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-emerald-400">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {phase === 'complete'
                          ? 'Download Complete'
                          : 'Download started in your browser'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleInstallApk}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#A8C7FA] px-6 py-3 text-[15px] font-semibold text-[#062E6F] transition-colors hover:bg-[#C2D8FC]"
                    >
                      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Install APK
                    </button>

                    <div className="rounded-xl border border-[#2C2D33] bg-[#1A1C21] px-3.5 py-2.5 text-xs leading-relaxed text-[#C4C7C5]">
                      {downloadIsBlob
                        ? 'Tap Install APK (or open the downloaded file in Chrome Downloads) to launch Android’s installer. '
                        : 'Check your Chrome Downloads notification for progress. Once finished, tap the APK file to install. '}
                      Android may ask you to allow installing apps from this source.
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleConfirmInstalled}
                        className="flex-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
                      >
                        I&apos;ve installed it — Open
                      </button>
                      <button
                        type="button"
                        onClick={handleStartDownload}
                        className="inline-flex items-center gap-1 rounded-full border border-[#3C4043] px-3.5 py-2 text-xs font-medium text-[#C4C7C5] transition-colors hover:bg-white/5"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Retry
                      </button>
                    </div>
                  </div>
                )}

                {phase === 'installed' && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleOpenInstalledApp}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-emerald-500 px-6 py-3 text-[15px] font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                    >
                      <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={handleStartDownload}
                      className="w-full py-1 text-center text-xs font-medium text-[#9AA0A6] hover:text-[#E8EAED]"
                    >
                      Download APK again
                    </button>
                  </div>
                )}

                {phase === 'error' && (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={handleStartDownload}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#A8C7FA] px-6 py-3 text-[15px] font-semibold text-[#062E6F] transition-colors hover:bg-[#C2D8FC]"
                    >
                      <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Retry Install
                    </button>
                    {errorMsg && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-red-200"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                        <span>{errorMsg}</span>
                      </div>
                    )}
                  </div>
                )}

                {launchError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>{launchError}</span>
                  </div>
                )}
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

          {/* Download Complete Instruction Dialog */}
          {showInstallDialog && (
            <div
              className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-5 backdrop-blur-[2px]"
              role="dialog"
              aria-modal="true"
              aria-labelledby="install-dialog-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setShowInstallDialog(false);
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="relative w-full max-w-[340px] rounded-2xl border border-[#2C2D33] bg-[#1A1C21] p-6 text-center text-[#E8EAED] shadow-2xl"
              >
                <button
                  type="button"
                  onClick={() => setShowInstallDialog(false)}
                  aria-label="Close dialog"
                  className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full text-[#9AA0A6] transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
                <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3
                  id="install-dialog-title"
                  className="font-display text-lg font-semibold text-[#F1F3F4]"
                >
                  {phase === 'complete' ? 'Download Complete' : 'Download Started'}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#C4C7C5]">
                  Please open your download folder and install this app
                </p>
                <p className="mt-2 text-xs text-[#9AA0A6]">{apk.name}</p>
              </motion.div>
            </div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
