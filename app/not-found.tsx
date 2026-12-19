import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <SiteHeader variant="storefront" />
      <main className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center px-5 py-20 text-center">
        <p className="font-mono text-sm font-medium text-emerald-700">404</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          The page you are looking for does not exist or has moved. Return to the APK catalog or open the Admin Panel.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            Back to Storefront
          </Link>
          <Link
            href="/admin"
            className="inline-flex min-h-[42px] items-center rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50"
          >
            Open Admin Panel
          </Link>
        </div>
      </main>
    </div>
  );
}
