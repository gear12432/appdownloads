import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server/auth';
import { createApk, listApks } from '@/lib/server/store';
import { apkPayloadSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const items = await listApks();
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: 'Failed to load APK catalog.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await verifyAdminRequest(req.headers.get('authorization'));
  if (!session) {
    return NextResponse.json({ error: 'Admin sign-in required.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = apkPayloadSchema.safeParse({
      ...body,
      sizeMb: typeof body?.sizeMb === 'string' ? Number(body.sizeMb) : body?.sizeMb,
      sliderOrder:
        typeof body?.sliderOrder === 'string' ? Number(body.sliderOrder) : body?.sliderOrder,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid APK fields.' },
        { status: 400 }
      );
    }

    const created = await createApk(parsed.data, session.email);
    return NextResponse.json({ item: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create APK entry.' }, { status: 500 });
  }
}
