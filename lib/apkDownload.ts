export type DownloadPhase =
  | 'idle'
  | 'downloading'
  | 'complete'
  | 'started'
  | 'installed'
  | 'error';

export interface NormalizedApkUrl {
  ok: boolean;
  url: string;
  filename: string;
  reason?: string;
}

const PACKAGE_NAME_REGEX = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/;

export function isValidAndroidPackage(pkg: string): boolean {
  return PACKAGE_NAME_REGEX.test(pkg.trim());
}

export function buildAndroidIntentUrl(packageName: string): string | null {
  const clean = packageName.trim();
  if (!isValidAndroidPackage(clean)) return null;
  return `intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${clean};end`;
}

export function buildApkFilename(appName: string, version: string, sourceUrl: string): string {
  try {
    const parsed = new URL(sourceUrl);
    const lastSeg = parsed.pathname.split('/').filter(Boolean).pop() || '';
    if (/\.apk$/i.test(lastSeg)) {
      const cleaned = decodeURIComponent(lastSeg).replace(/[^a-zA-Z0-9._-]/g, '-');
      if (cleaned.length >= 5) return cleaned;
    }
  } catch {
    // fall through to generated filename
  }
  const slug =
    appName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'app';
  const ver = version.replace(/[^a-zA-Z0-9._-]/g, '') || '1.0';
  return `${slug}-${ver}.apk`;
}

/**
 * Validates and converts common GitHub web URLs into direct raw download URLs.
 * Blocks non-HTTP(S) schemes and detects plain repository/HTML pages.
 */
export function normalizeApkDownloadUrl(
  rawUrl: string,
  appName: string,
  version: string
): NormalizedApkUrl {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      ok: false,
      url: '',
      filename: '',
      reason:
        'No direct APK download URL is configured for this app yet. Add a direct GitHub Releases or raw .apk URL in the Admin Panel.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      url: '',
      filename: '',
      reason: 'The configured APK download URL is invalid. Please update it with a full https:// link.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      url: '',
      filename: '',
      reason: 'Only http:// and https:// APK download URLs are supported.',
    };
  }

  let finalUrl = parsed.toString();

  // Convert GitHub file webpage URLs to direct raw binary URLs
  if (parsed.hostname === 'github.com') {
    const parts = parsed.pathname.split('/').filter(Boolean);
    // /{owner}/{repo}/blob/{ref}/{...path} or /raw/{ref}/{...path}
    if (parts.length >= 5 && (parts[2] === 'blob' || parts[2] === 'raw')) {
      const owner = parts[0];
      const repo = parts[1];
      const refAndPath = parts.slice(3).join('/');
      finalUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${refAndPath}`;
    } else if (parts.length >= 4 && parts[2] === 'releases' && parts[3] === 'download') {
      finalUrl = parsed.toString();
    } else if (parts.length === 2 || (parts.length === 3 && parts[2] === 'releases')) {
      return {
        ok: false,
        url: '',
        filename: '',
        reason:
          'This link points to a GitHub webpage instead of an .apk file. Please set the direct GitHub Releases download URL (.apk) in the Admin Panel.',
      };
    }
  }

  // Block obvious HTML webpage extensions
  const lowerPath = new URL(finalUrl).pathname.toLowerCase();
  if (lowerPath.endsWith('.html') || lowerPath.endsWith('.htm')) {
    return {
      ok: false,
      url: '',
      filename: '',
      reason:
        'The download URL points to an HTML webpage instead of an APK file. Please provide a direct .apk download URL.',
    };
  }

  return {
    ok: true,
    url: finalUrl,
    filename: buildApkFilename(appName, version, finalUrl),
  };
}

export interface StreamDownloadResult {
  mode: 'blob' | 'direct';
  blobUrl?: string;
  filename: string;
  bytesDownloaded: number;
}

export async function downloadApkWithProgress(
  url: string,
  filename: string,
  signal: AbortSignal,
  onProgress: (loadedBytes: number, totalBytes: number | null) => void
): Promise<StreamDownloadResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('You appear to be offline. Check your internet connection and try again.');
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Download was cancelled.');
    }
    // Cross-origin hosts (e.g. GitHub release asset redirects without CORS headers)
    // cannot be read via fetch(); fall back cleanly to a direct browser download.
    return {
      mode: 'direct',
      filename,
      bytesDownloaded: 0,
    };
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('APK file not found (404). Verify the GitHub release asset URL.');
    }
    if (response.status === 403) {
      throw new Error('Access to the APK file was denied (403). Make sure the repository or release is public.');
    }
    throw new Error(`Server returned an error (${response.status}). Please retry shortly.`);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    throw new Error(
      'The server returned an HTML webpage instead of an APK file. Use a direct .apk release link.'
    );
  }

  const rawLength = response.headers.get('content-length');
  const totalBytes = rawLength && Number.isFinite(Number(rawLength)) && Number(rawLength) > 0
    ? Number(rawLength)
    : null;

  if (!response.body) {
    const blob = await response.blob();
    const typedBlob = new Blob([blob], { type: 'application/vnd.android.package-archive' });
    const blobUrl = URL.createObjectURL(typedBlob);
    onProgress(blob.size, blob.size);
    return {
      mode: 'blob',
      blobUrl,
      filename,
      bytesDownloaded: blob.size,
    };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loadedBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loadedBytes += value.byteLength;
        onProgress(loadedBytes, totalBytes);
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Download was cancelled.');
    }
    throw new Error('Download was interrupted due to a network error. Please retry.');
  }

  if (loadedBytes === 0) {
    throw new Error('The downloaded APK file was empty. Please verify the file on GitHub.');
  }

  const blob = new Blob(chunks as BlobPart[], {
    type: 'application/vnd.android.package-archive',
  });
  const blobUrl = URL.createObjectURL(blob);
  return {
    mode: 'blob',
    blobUrl,
    filename,
    bytesDownloaded: loadedBytes,
  };
}

export function triggerFileDownload(href: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${Math.round(bytes)} B`;
}

interface RelatedApp {
  platform?: string;
  id?: string;
  url?: string;
}

type NavigatorWithRelatedApps = Navigator & {
  getInstalledRelatedApps?: () => Promise<RelatedApp[]>;
};

export async function checkInstalledAndroidApp(packageName: string): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithRelatedApps;
  if (typeof nav.getInstalledRelatedApps !== 'function') return false;
  const target = packageName.trim();
  if (!isValidAndroidPackage(target)) return false;

  try {
    const related = await nav.getInstalledRelatedApps();
    return Array.isArray(related) && related.some((app) => app?.id === target);
  } catch {
    return false;
  }
}
