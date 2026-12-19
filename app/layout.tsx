import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PakVault — Direct Android APK Downloads',
  description:
    'Browse, preview, and download curated Android APK packages directly with zero sign-up required.',
  openGraph: {
    title: 'PakVault — Direct Android APK Downloads',
    description:
      'Browse, preview, and download curated Android APK packages directly with zero sign-up required.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PakVault — Direct Android APK Downloads',
    description:
      'Browse, preview, and download curated Android APK packages directly with zero sign-up required.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
        />
      </head>
      <body suppressHydrationWarning className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
        {children}
      </body>
    </html>
  );
}
