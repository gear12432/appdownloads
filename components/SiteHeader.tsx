'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface SiteHeaderProps {
  variant?: 'storefront' | 'admin';
}

export function SiteHeader({ variant = 'storefront' }: SiteHeaderProps) {
  const pathname = usePathname();
  const isAdmin = variant === 'admin' || pathname === '/admin';

  return (
    <header className="sticky top-0 z-40 h-16 w-full border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-8 px-5 sm:px-6">
        <Link
          href="/"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
        >
          PakVault
        </Link>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <Link
            href="/#featured"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
          >
            Featured
          </Link>
          <Link
            href="/#catalog"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
          >
            Discover
          </Link>
          <Link
            href="/#categories"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
          >
            Categories
          </Link>
          <Link
            href="/admin"
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700 ${
              isAdmin ? 'text-slate-900 underline underline-offset-8 decoration-emerald-700 decoration-2' : ''
            }`}
          >
            Admin
          </Link>
        </nav>

        <div className="flex items-center shrink-0">
          {isAdmin ? (
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              View Storefront
            </Link>
          ) : (
            <Link
              href="/admin"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Admin Panel
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
