'use client';

import { useState } from 'react';
import { Package } from 'lucide-react';

interface BannerImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function BannerImage({ src, alt, className = '' }: BannerImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-emerald-950 text-slate-300 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="h-8 w-8 text-emerald-400/80 mb-2" strokeWidth={1.5} />
        <span className="max-w-[80%] truncate px-3 text-xs font-medium text-slate-300/90">
          {alt}
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
