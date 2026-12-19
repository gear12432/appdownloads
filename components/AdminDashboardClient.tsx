'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Images,
  List,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  APK_CATEGORIES,
  formatDownloads,
  formatSizeMb,
  type ApkCategory,
  type ApkItem,
} from '@/lib/types';
import type { ApkPayloadInput } from '@/lib/validation';
import { getFirebaseClient, type PublicFirebaseConfig } from '@/lib/firebase';
import {
  createApkInFirestore,
  deleteApkInFirestore,
  fetchApksFromFirestore,
  updateApkInFirestore,
} from '@/lib/apkFirestore';
import { SiteHeader } from './SiteHeader';
import { AdminAuthGate } from './AdminAuthGate';
import { ApkFormModal } from './ApkFormModal';
import { BannerImage } from './BannerImage';

interface AdminDashboardClientProps {
  initialApks: ApkItem[];
  firebaseConfig: PublicFirebaseConfig | null;
}

type AdminTab = 'list' | 'slider';

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed?.error) return parsed.error;
    } catch {
      return err.message;
    }
    return err.message;
  }
  return 'Unexpected error communicating with Firestore.';
}

export function AdminDashboardClient({
  initialApks,
  firebaseConfig,
}: AdminDashboardClientProps) {
  const [token, setToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [adminUid, setAdminUid] = useState<string | null>(null);
  const [apks, setApks] = useState<ApkItem[]>(initialApks);
  const [firestoreNotice, setFirestoreNotice] = useState<string | null>(null);
  const [usingFirestore, setUsingFirestore] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ApkCategory>('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editingApk, setEditingApk] = useState<ApkItem | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ApkItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const projectId = firebaseConfig?.projectId ?? 'not-configured';

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const loadFirestoreApks = async () => {
    const fb = getFirebaseClient(firebaseConfig);
    if (!fb) return;
    try {
      const items = await fetchApksFromFirestore(fb.db);
      setApks(items);
      setUsingFirestore(true);
      setFirestoreNotice(null);
    } catch (err) {
      const msg = extractErrorMessage(err);
      setUsingFirestore(false);
      setFirestoreNotice(
        `Could not read Firestore (${projectId}): ${msg}. Enable Firestore Database and apply firestore.rules in Firebase Console.`
      );
    }
  };

  useEffect(() => {
    const fb = getFirebaseClient(firebaseConfig);
    if (!fb) return;
    const unsubscribe = onAuthStateChanged(fb.auth, async (user) => {
      if (!user) {
        setToken(null);
        setAdminEmail(null);
        setAdminUid(null);
        return;
      }
      try {
        const idToken = await user.getIdToken();
        setToken(idToken);
        setAdminEmail(user.email || 'admin');
        setAdminUid(user.uid);
        const items = await fetchApksFromFirestore(fb.db);
        setApks(items);
        setUsingFirestore(true);
        setFirestoreNotice(null);
      } catch (err) {
        const msg = extractErrorMessage(err);
        setUsingFirestore(false);
        setFirestoreNotice(
          `Firestore access needs setup in ${projectId}: ${msg}`
        );
      }
    });
    return unsubscribe;
  }, [firebaseConfig, projectId]);

  const handleAuthenticated = async (nextToken: string, email: string, uid: string) => {
    setToken(nextToken);
    setAdminEmail(email);
    setAdminUid(uid);
    await loadFirestoreApks();
  };

  const handleSignOut = async () => {
    const fb = getFirebaseClient(firebaseConfig);
    if (fb) {
      await signOut(fb.auth).catch(() => undefined);
    }
    setToken(null);
    setAdminEmail(null);
    setAdminUid(null);
    setFormOpen(false);
    setEditingApk(null);
    setPendingDelete(null);
  };

  const handleSubmitPayload = async (
    payload: ApkPayloadInput,
    editingId: string | null
  ) => {
    const fb = getFirebaseClient(firebaseConfig);
    if (!fb || !adminUid) {
      throw new Error('Firebase session is not ready. Please sign in again.');
    }

    try {
      if (editingId) {
        await updateApkInFirestore(fb.db, editingId, payload);
        setApks((prev) =>
          prev.map((item) =>
            item.id === editingId
              ? {
                  ...item,
                  ...payload,
                  sizeMb: Math.round(payload.sizeMb * 10) / 10,
                  updatedAt: new Date().toISOString(),
                }
              : item
          )
        );
        setUsingFirestore(true);
        setFirestoreNotice(null);
        showToast(`Updated ${payload.name}`);
      } else {
        const created = await createApkInFirestore(fb.db, adminUid, payload);
        setApks((prev) => [created, ...prev]);
        setUsingFirestore(true);
        setFirestoreNotice(null);
        showToast(`Published ${created.name} to Firestore`);
      }
    } catch (err) {
      const msg = extractErrorMessage(err);
      throw new Error(
        `Firestore write failed (${projectId}): ${msg}. Check that Firestore Database is enabled and your admin user is authorized in firestore.rules.`
      );
    }
  };

  const handleImportStarterCatalog = async () => {
    const fb = getFirebaseClient(firebaseConfig);
    if (!fb || !adminUid || busyId) return;
    setBusyId('import');
    try {
      const createdList: ApkItem[] = [];
      for (const sample of initialApks.slice(0, 6)) {
        const created = await createApkInFirestore(fb.db, adminUid, {
          name: sample.name,
          packageName: sample.packageName,
          developer: sample.developer,
          version: sample.version,
          sizeMb: sample.sizeMb,
          category: sample.category,
          bannerUrl: sample.bannerUrl,
          downloadUrl: sample.downloadUrl,
          description: sample.description,
          changelog: sample.changelog,
          minAndroid: sample.minAndroid,
          isSlider: sample.isSlider,
          sliderOrder: sample.sliderOrder,
          isFeatured: sample.isFeatured,
        });
        createdList.push(created);
      }
      setApks(createdList);
      setFirestoreNotice(null);
      setUsingFirestore(true);
      showToast(`Imported ${createdList.length} starter APKs to Firestore`);
    } catch (err) {
      showToast(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleSlider = async (apk: ApkItem) => {
    const fb = getFirebaseClient(firebaseConfig);
    if (!fb || busyId) return;
    setBusyId(apk.id);
    try {
      const nextVal = !apk.isSlider;
      await updateApkInFirestore(fb.db, apk.id, { isSlider: nextVal });
      setApks((prev) =>
        prev.map((item) => (item.id === apk.id ? { ...item, isSlider: nextVal } : item))
      );
      showToast(nextVal ? `Added ${apk.name} to slider` : `Removed ${apk.name} from slider`);
    } catch (err) {
      showToast(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveSlide = async (apk: ApkItem, direction: 'up' | 'down') => {
    const fb = getFirebaseClient(firebaseConfig);
    if (!fb || busyId) return;
    const ordered = apks
      .filter((item) => item.isSlider)
      .sort((a, b) => a.sliderOrder - b.sliderOrder);
    const currentIndex = ordered.findIndex((item) => item.id === apk.id);
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (currentIndex === -1 || targetIndex < 0 || targetIndex >= ordered.length) return;

    const swapped = [...ordered];
    const temp = swapped[currentIndex];
    swapped[currentIndex] = swapped[targetIndex];
    swapped[targetIndex] = temp;

    setBusyId(apk.id);
    try {
      await Promise.all(
        swapped.map((item, idx) =>
          updateApkInFirestore(fb.db, item.id, { sliderOrder: idx + 1 })
        )
      );
      const orderMap = new Map(swapped.map((item, idx) => [item.id, idx + 1]));
      setApks((prev) =>
        prev.map((item) =>
          orderMap.has(item.id) ? { ...item, sliderOrder: orderMap.get(item.id)! } : item
        )
      );
      showToast('Updated slider order.');
    } catch (err) {
      showToast(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    const fb = getFirebaseClient(firebaseConfig);
    if (!fb || !pendingDelete || busyId) return;
    const target = pendingDelete;
    setBusyId(target.id);
    try {
      await deleteApkInFirestore(fb.db, target.id);
      setApks((prev) => prev.filter((item) => item.id !== target.id));
      setPendingDelete(null);
      showToast(`Deleted ${target.name}`);
    } catch (err) {
      showToast(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const sliderItems = useMemo(
    () =>
      apks
        .filter((item) => item.isSlider)
        .sort((a, b) => a.sliderOrder - b.sliderOrder),
    [apks]
  );

  const nonSliderItems = useMemo(
    () => apks.filter((item) => !item.isSlider),
    [apks]
  );

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return apks.filter((item) => {
      const matchesCat = categoryFilter === 'All' || item.category === categoryFilter;
      const matchesQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.version.toLowerCase().includes(q) ||
        item.developer.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [apks, searchQuery, categoryFilter]);

  const totalDownloads = useMemo(
    () => apks.reduce((sum, item) => sum + (item.downloads || 0), 0),
    [apks]
  );

  const totalSizeMb = useMemo(
    () => apks.reduce((sum, item) => sum + (item.sizeMb || 0), 0),
    [apks]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <SiteHeader variant="admin" />

      <main className="flex-1">
        {!token ? (
          <AdminAuthGate
            firebaseConfig={firebaseConfig}
            onAuthenticated={handleAuthenticated}
          />
        ) : (
          <div className="mx-auto max-w-[1200px] px-5 py-8 sm:px-6 sm:py-10">
            {/* Workspace Header */}
            <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Catalog Manager
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Signed in as <span className="font-mono text-slate-800">{adminEmail}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono text-xs text-slate-500">{projectId}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingApk(null);
                    setFormOpen(true);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Upload APK
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign Out
                </button>
              </div>
            </div>

            {firestoreNotice && (
              <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
                <p className="font-semibold">Firestore connection notice</p>
                <p className="mt-1 leading-relaxed">{firestoreNotice}</p>
              </div>
            )}

            {/* Clean KPI Strip */}
            <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Published APKs</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {apks.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Active Slides</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {sliderItems.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Total Downloads</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {formatDownloads(totalDownloads)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Catalog Size</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {formatSizeMb(totalSizeMb)}
                </p>
              </div>
            </div>

            {/* View Switcher Tabs */}
            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
                role="tablist"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'list'}
                  onClick={() => setActiveTab('list')}
                  className={`inline-flex min-h-[36px] items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                    activeTab === 'list'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List className="h-4 w-4" aria-hidden="true" />
                  Upload List
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'slider'}
                  onClick={() => setActiveTab('slider')}
                  className={`inline-flex min-h-[36px] items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                    activeTab === 'slider'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Images className="h-4 w-4" aria-hidden="true" />
                  Hero Slider ({sliderItems.length})
                </button>
              </div>

              {activeTab === 'list' && (
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter uploads..."
                      aria-label="Filter uploads"
                      className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15 sm:w-56"
                    />
                  </div>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value as 'All' | ApkCategory)}
                    aria-label="Filter by category"
                    className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  >
                    <option value="All">All categories</option>
                    {APK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Tab 1: Upload Data List View */}
            {activeTab === 'list' && (
              <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {filteredList.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <p className="text-sm font-semibold text-slate-900">
                      {usingFirestore && apks.length === 0
                        ? 'Your Firestore APK catalog is empty'
                        : 'No APKs match your filter'}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {usingFirestore && apks.length === 0
                        ? 'Upload your first APK or import the starter showcase into Firestore.'
                        : 'Upload a new package or clear the current filter.'}
                    </p>
                    {usingFirestore && apks.length === 0 && (
                      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingApk(null);
                            setFormOpen(true);
                          }}
                          className="inline-flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                        >
                          Upload First APK
                        </button>
                        <button
                          type="button"
                          onClick={handleImportStarterCatalog}
                          disabled={busyId === 'import'}
                          className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {busyId === 'import' ? 'Importing...' : 'Import Starter APKs'}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                          <th className="py-3 pr-4 pl-5">APK</th>
                          <th className="px-4 py-3">Category</th>
                          <th className="px-4 py-3">Version</th>
                          <th className="px-4 py-3 text-right">Size</th>
                          <th className="px-4 py-3 text-right">Downloads</th>
                          <th className="px-4 py-3">Slider</th>
                          <th className="py-3 pr-5 pl-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredList.map((apk) => (
                          <tr
                            key={apk.id}
                            className="transition-colors hover:bg-slate-50/70"
                          >
                            <td className="py-3 pr-4 pl-5">
                              <div className="flex items-center gap-3">
                                <div className="h-11 w-16 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                                  <BannerImage src={apk.bannerUrl} alt={apk.name} />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-900">
                                    {apk.name}
                                  </p>
                                  <p className="truncate font-mono text-xs text-slate-500">
                                    {apk.packageName}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                              {apk.category}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                              {apk.version}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                              {formatSizeMb(apk.sizeMb)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                              {formatDownloads(apk.downloads)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleToggleSlider(apk)}
                                disabled={busyId === apk.id}
                                className={`min-h-[32px] rounded-md border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-60 ${
                                  apk.isSlider
                                    ? 'border-emerald-700 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                                }`}
                              >
                                {apk.isSlider ? 'In Slider' : 'Add Slide'}
                              </button>
                            </td>
                            <td className="py-3 pr-5 pl-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingApk(apk);
                                    setFormOpen(true);
                                  }}
                                  aria-label={`Edit ${apk.name}`}
                                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete(apk)}
                                  aria-label={`Delete ${apk.name}`}
                                  className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Hero Slider Manager */}
            {activeTab === 'slider' && (
              <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-3">
                <div className="lg:col-span-2 space-y-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    Active Homepage Slides
                  </h2>

                  {sliderItems.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
                      <p className="text-sm font-medium text-slate-900">No slides selected</p>
                      <p className="mt-1 text-sm text-slate-500">
                        Add any APK from the right column to feature it in the storefront slider.
                      </p>
                    </div>
                  ) : (
                    sliderItems.map((slide, idx) => (
                      <div
                        key={slide.id}
                        className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
                      >
                        <div className="aspect-[16/9] w-full shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 sm:w-44">
                          <BannerImage src={slide.bannerUrl} alt={slide.name} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="font-mono text-xs text-slate-500 tabular-nums">
                            Slide {String(idx + 1).padStart(2, '0')} · {slide.category} · {slide.version}
                          </p>
                          <p className="mt-1 truncate font-display text-base font-semibold text-slate-900">
                            {slide.name}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-sm text-slate-600">
                            {slide.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMoveSlide(slide, 'up')}
                            disabled={idx === 0 || busyId === slide.id}
                            aria-label={`Move ${slide.name} up`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSlide(slide, 'down')}
                            disabled={idx === sliderItems.length - 1 || busyId === slide.id}
                            aria-label={`Move ${slide.name} down`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSlider(slide)}
                            disabled={busyId === slide.id}
                            className="inline-flex h-9 items-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div>
                  <h2 className="text-base font-semibold text-slate-900">Available to Add</h2>
                  <div className="mt-4 space-y-3">
                    {nonSliderItems.length === 0 ? (
                      <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
                        All published APKs are currently in the slider.
                      </p>
                    ) : (
                      nonSliderItems.map((apk) => (
                        <div
                          key={apk.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="h-10 w-14 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                              <BannerImage src={apk.bannerUrl} alt={apk.name} />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {apk.name}
                              </p>
                              <p className="font-mono text-xs text-slate-500 tabular-nums">
                                {formatSizeMb(apk.sizeMb)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleSlider(apk)}
                            disabled={busyId === apk.id}
                            className="inline-flex min-h-[34px] shrink-0 items-center rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                          >
                            Add
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {token && (
        <ApkFormModal
          key={formOpen ? editingApk?.id ?? 'new' : 'closed'}
          open={formOpen}
          editingApk={editingApk}
          token={token}
          onClose={() => {
            setFormOpen(false);
            setEditingApk(null);
          }}
          onSubmitPayload={handleSubmitPayload}
        />
      )}

      {/* Inline Delete Confirmation Dialog */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-apk-title"
        >
          <div
            onClick={() => setPendingDelete(null)}
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 id="delete-apk-title" className="font-display text-lg font-bold text-slate-900">
              Delete {pendingDelete.name}?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              This removes the listing from Firestore and the hero slider immediately.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={busyId === pendingDelete.id}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busyId === pendingDelete.id ? 'Deleting...' : 'Delete APK'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
