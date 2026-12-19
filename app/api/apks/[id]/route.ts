import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server/auth';
import { deleteApk, getApkById, updateApk } from '@/lib/server/store';
import { apkPayloadSchema, ID_REGEX } from '@/lib/validation';

export const dynamic = 'force-dynamic';

const partialApkSchema = apkPayloadSchema.partial();

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!ID_REGEX.test(id)) {
    return NextResponse.json({ error: 'Invalid APK ID.' }, { status: 400 });
  }
  const item = await getApkById(id);
  if (!item) {
    return NextResponse.json({ error: 'APK not found.' }, { status: 404 });
  }
  return NextResponse.json({ item });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await verifyAdminRequest(req.headers.get('authorization'));
  if (!session) {
    return NextResponse.json({ error: 'Admin sign-in required.' }, { status: 401 });
  }

  const { id } = await context.params;
  if (!ID_REGEX.test(id)) {
    return NextResponse.json({ error: 'Invalid APK ID.' }, { status: 400 });
  }

  try {
    const body = await req.json();
    const normalized = {
      ...body,
      ...(body?.sizeMb !== undefined
        ? { sizeMb: typeof body.sizeMb === 'string' ? Number(body.sizeMb) : body.sizeMb }
        : {}),
      ...(body?.sliderOrder !== undefined
        ? {
            sliderOrder:
              typeof body.sliderOrder === 'string' ? Number(body.sliderOrder) : body.sliderOrder,
          }
        : {}),
    };

    const parsed = partialApkSchema.safeParse(normalized);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update fields.' },
        { status: 400 }
      );
    }

    const updated = await updateApk(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: 'APK not found.' }, { status: 404 });
    }
    return NextResponse.json({ item: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update APK.' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await verifyAdminRequest(req.headers.get('authorization'));
  if (!session) {
    return NextResponse.json({ error: 'Admin sign-in required.' }, { status: 401 });
  }

  const { id } = await context.params;
  if (!ID_REGEX.test(id)) {
    return NextResponse.json({ error: 'Invalid APK ID.' }, { status: 400 });
  }

  const removed = await deleteApk(id);
  if (!removed) {
    return NextResponse.json({ error: 'APK not found.' }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
