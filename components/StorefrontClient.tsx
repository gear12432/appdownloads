'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { CheckCircle2, Download, Search, X } from 'lucide-react';
import {
  APK_CATEGORIES,
  formatDownloads,
  formatSizeMb,
  type ApkCategory,
  type ApkItem,
} from '@/lib/types';
import { getFirebaseClient, type PublicFirebaseConfig } from '@/lib/firebase';
import {
  fetchApksFromFirestore,
  incrementApkDownloadQuietly,
  loadLocalApks,
  saveLocalApks,
} from '@/lib/apkFirestore';
import { SiteHeader } from './SiteHeader';
import { HeroSlider } from './HeroSlider';
import { BannerImage } from './BannerImage';
import { ApkDetailDrawer } from './ApkDetailDrawer';

interface StorefrontClientProps {
  initialApks: ApkItem[];
  firebaseConfig: PublicFirebaseConfig | null;
}

type SortOption = 'latest' | 'downloads' | 'size-asc' | 'name';

export function StorefrontClient({
  initialApks,
  firebaseConfig,
}: StorefrontClientProps) {
  const [apks, setApks] = useState<ApkItem[]>(initialApks);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'All' | ApkCategory>('All');
  const [sortBy, setSortBy] = useState<SortOption>('latest');
  const [selectedApk, setSelectedApk] = useState<ApkItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [installDialog, setInstallDialog] = useState<{ name: string; complete: boolean } | null>(
    null
  );

  useEffect(() => {
    let active = true;
    const local = loadLocalApks();
    if (local && local.length > 0) {
      queueMicrotask(() => {
        if (active) setApks(local);
      });
    }

    const fb = getFirebaseClient(firebaseConfig);
    if (!fb) return;
    fetchApksFromFirestore(fb.db)
      .then((items) => {
        if (!active || items.length === 0) return;
        setApks(items);
        saveLocalApks(items);
      })
      .catch(() => {
        // Keep local / SSR catalog visible if Firestore rules aren't open yet
      });
    return () => {
      active = false;
    };
  }, [firebaseConfig]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const slides = useMemo(() => {
    const flagged = apks
      .filter((item) => item.isSlider)
      .sort((a, b) => a.sliderOrder - b.sliderOrder);
    return flagged.length > 0 ? flagged : apks.slice(0, 3);
  }, [apks]);

  const filteredApks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = apks.filter((item) => {
      const matchesCategory = activeCategory === 'All' || item.category === activeCategory;
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.developer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.packageName.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'downloads') return b.downloads - a.downloads;
      if (sortBy === 'size-asc') return a.sizeMb - b.sizeMb;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    return sorted;
  }, [apks, searchQuery, activeCategory, sortBy]);

  const handleDownload = async (item: ApkItem) => {
    if (downloadingId) return;
    setDownloadingId(item.id);
    try {
      const fb = getFirebaseClient(firebaseConfig);
      if (fb) {
        void incrementApkDownloadQuietly(fb.db, item.id);
      }

      if (item.downloadUrl && /^https?:\/\//i.test(item.downloadUrl)) {
        const nextDownloads = item.downloads + 1;
        setApks((prev) => {
          const next = prev.map((a) =>
            a.id === item.id ? { ...a, downloads: nextDownloads } : a
          );
          saveLocalApks(next);
          return next;
        });
        setSelectedApk((prev) =>
          prev && prev.id === item.id ? { ...prev, downloads: nextDownloads } : prev
        );
        const anchor = document.createElement('a');
        anchor.href = item.downloadUrl;
        anchor.rel = 'noopener noreferrer';
        anchor.target = '_blank';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setInstallDialog({ name: item.name, complete: false });
        return;
      }

      const res = await fetch(`/api/download/${encodeURIComponent(item.id)}`);
      if (!res.ok) {
        // Firestore-only listing without an external URL: download a clean package manifest
        const safeSlug =
          item.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'apk-package';
        const manifest = [
          'PakVault Package Info',
          '=====================',
          `Name: ${item.name}`,
          `Package: ${item.packageName}`,
          `Developer: ${item.developer}`,
          `Version: ${item.version}`,
          `Size: ${item.sizeMb.toFixed(1)} MB`,
          `Category: ${item.category}`,
          `Minimum Android: ${item.minAndroid}`,
          '',
          item.description,
        ].join('\n');
        const blob = new Blob([manifest], { type: 'text/plain;charset=utf-8' });
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = `${safeSlug}-${item.version}.txt`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
        const nextDownloads = item.downloads + 1;
        setApks((prev) => {
          const next = prev.map((a) =>
            a.id === item.id ? { ...a, downloads: nextDownloads } : a
          );
          saveLocalApks(next);
          return next;
        });
        setSelectedApk((prev) =>
          prev && prev.id === item.id ? { ...prev, downloads: nextDownloads } : prev
        );
        setInstallDialog({ name: item.name, complete: true });
        return;
      }

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as { redirectUrl?: string; downloads?: number };
        if (typeof data.downloads === 'number') {
          setApks((prev) =>
            prev.map((a) => (a.id === item.id ? { ...a, downloads: data.downloads! } : a))
          );
          setSelectedApk((prev) =>
            prev && prev.id === item.id ? { ...prev, downloads: data.downloads! } : prev
          );
        }
        if (data.redirectUrl && /^https?:\/\//i.test(data.redirectUrl)) {
          const anchor = document.createElement('a');
          anchor.href = data.redirectUrl;
          anchor.rel = 'noopener noreferrer';
          anchor.target = '_blank';
          document.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
          setInstallDialog({ name: item.name, complete: false });
        }
      } else {
        const headerCount = Number(res.headers.get('x-download-count') || '');
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const safeSlug =
          item.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'apk-package';
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = `${safeSlug}-${item.version}.txt`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

        const nextDownloads = Number.isFinite(headerCount) ? headerCount : item.downloads + 1;
        setApks((prev) =>
          prev.map((a) => (a.id === item.id ? { ...a, downloads: nextDownloads } : a))
        );
        setSelectedApk((prev) =>
          prev && prev.id === item.id ? { ...prev, downloads: nextDownloads } : prev
        );
        setInstallDialog({ name: item.name, complete: true });
      }
    } catch {
      showToast('Download failed. Please try again.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <SiteHeader variant="storefront" />

      <main className="flex-1">
        <HeroSlider
          slides={slides}
          onDownload={handleDownload}
          onSelectDetail={setSelectedApk}
          downloadingId={downloadingId}
        />

        {/* Discovery Filter & Catalog */}
        <section
          id="catalog"
          className="mx-auto max-w-[1200px] px-5 pt-12 pb-16 sm:px-6 sm:pt-14"
        >
          <div className="flex flex-col gap-5 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                APK Directory
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Direct downloads with zero sign-up or login required.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center md:w-auto">
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search APKs..."
                  aria-label="Search APKs"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort APKs"
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              >
                <option value="latest">Recently updated</option>
                <option value="downloads">Most downloaded</option>
                <option value="size-asc">Smallest size</option>
                <option value="name">Alphabetical</option>
              </select>
            </div>
          </div>

          {/* Interactive Category Segmented Bar */}
          <div
            id="categories"
            className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-2"
            role="tablist"
            aria-label="Filter by category"
          >
            {(['All', ...APK_CATEGORIES] as const).map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat)}
                  className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Uniform 3-Column Card Grid */}
          {filteredApks.length === 0 ? (
            <div className="mt-10 rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
              <p className="text-base font-semibold text-slate-900">No matching APKs found</p>
              <p className="mt-1 text-sm text-slate-600">
                Try clearing your search or choosing another category.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('All');
                }}
                className="mt-5 inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredApks.map((apk) => (
                <motion.article
                  key={apk.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:border-slate-300"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedApk(apk)}
                    className="relative block aspect-[16/9] w-full overflow-hidden bg-slate-100 text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-emerald-700"
                    aria-label={`Inspect ${apk.name}`}
                  >
                    <BannerImage
                      src={apk.bannerUrl}
                      alt={apk.name}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{apk.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{apk.version}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedApk(apk)}
                      className="mt-1.5 text-left font-display text-lg font-semibold leading-snug tracking-tight text-slate-900 transition-colors hover:text-emerald-700"
                    >
                      {apk.name}
                    </button>

                    <p className="mt-1.5 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">
                      {apk.description}
                    </p>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums font-mono">
                        <span>{formatSizeMb(apk.sizeMb)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDownloads(apk.downloads)} DL</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDownload(apk)}
                        disabled={downloadingId === apk.id}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        {downloadingId === apk.id ? 'Starting' : 'Download'}
                      </button>
                    </div>

                    {apk.screenshots && apk.screenshots.length > 0 && (
                      <div
                        className="mt-3 flex gap-2 overflow-x-auto pb-1 snap-x snap-mandatory"
                        aria-label={`${apk.name} slider images`}
                      >
                        {apk.screenshots.slice(0, 4).map((shotUrl, idx) => (
                          <button
                            key={`${apk.id}-card-shot-${idx}`}
                            type="button"
                            onClick={() => setSelectedApk(apk)}
                            aria-label={`View ${apk.name} slider image ${idx + 1}`}
                            className="relative aspect-[9/14] w-[62px] shrink-0 snap-start overflow-hidden rounded-lg border border-slate-200 bg-slate-900 transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-700"
                          >
                            <BannerImage
                              key={shotUrl}
                              src={shotUrl}
                              alt={`${apk.name} preview ${idx + 1}`}
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-5 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:px-6">
          <p>
            <span className="font-display font-semibold text-slate-900">PakVault</span> — Direct Android APK catalog.
          </p>
          <div className="flex items-center gap-6">
            <a href="#featured" className="hover:text-slate-900 transition-colors">
              Featured
            </a>
            <a href="#catalog" className="hover:text-slate-900 transition-colors">
              Directory
            </a>
          </div>
        </div>
      </footer>

      <ApkDetailDrawer
        apk={selectedApk}
        onClose={() => setSelectedApk(null)}
        onDownloadRecorded={(item) => {
          const fb = getFirebaseClient(firebaseConfig);
          if (fb) {
            void incrementApkDownloadQuietly(fb.db, item.id);
          }
          const nextDownloads = item.downloads + 1;
          setApks((prev) => {
            const next = prev.map((a) =>
              a.id === item.id ? { ...a, downloads: nextDownloads } : a
            );
            saveLocalApks(next);
            return next;
          });
          setSelectedApk((prev) =>
            prev && prev.id === item.id ? { ...prev, downloads: nextDownloads } : prev
          );
        }}
      />

      {installDialog && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-5 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="store-install-dialog-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInstallDialog(null);
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-[340px] rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-900 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setInstallDialog(null)}
              aria-label="Close dialog"
              className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3
              id="store-install-dialog-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              {installDialog.complete ? 'Download Complete' : 'Download Started'}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Please open your download folder and install this app
            </p>
            <p className="mt-2 text-xs text-slate-500">{installDialog.name}</p>
          </motion.div>
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
