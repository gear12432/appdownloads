import { NextRequest, NextResponse } from 'next/server';
import { incrementApkDownloads } from '@/lib/server/store';
import { ID_REGEX, isSafeUrl } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!ID_REGEX.test(id)) {
    return NextResponse.json({ error: 'Invalid APK ID.' }, { status: 400 });
  }

  const item = await incrementApkDownloads(id);
  if (!item) {
    return NextResponse.json({ error: 'APK not found.' }, { status: 404 });
  }

  if (item.downloadUrl && isSafeUrl(item.downloadUrl)) {
    const isExternal = /^https?:\/\//i.test(item.downloadUrl);
    if (isExternal) {
      return NextResponse.json({
        redirectUrl: item.downloadUrl,
        downloads: item.downloads,
      });
    }
  }

  const safeSlug = item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'package';
  const manifest = [
    `PakVault Package Info`,
    `=====================`,
    `Name: ${item.name}`,
    `Package: ${item.packageName}`,
    `Developer: ${item.developer}`,
    `Version: ${item.version}`,
    `Size: ${item.sizeMb.toFixed(1)} MB`,
    `Category: ${item.category}`,
    `Minimum Android: ${item.minAndroid}`,
    `Updated: ${item.updatedAt}`,
    ``,
    `Description:`,
    item.description,
    ``,
    `Changelog:`,
    item.changelog || 'Initial release package.',
    ``,
    `Note: Add a direct HTTPS APK URL in the Admin Panel to redirect visitors to your hosted APK binary.`,
  ].join('\n');

  return new NextResponse(manifest, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${safeSlug}-${item.version}.txt"`,
      'X-Content-Type-Options': 'nosniff',
      'X-Download-Count': String(item.downloads),
    },
  });
}
