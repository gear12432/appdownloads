import { NextRequest, NextResponse } from 'next/server';
import { claimFirstAdmin, createSessionToken } from '@/lib/server/auth';
import { authCredentialsSchema } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = authCredentialsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid email or password.' },
        { status: 400 }
      );
    }

    const result = await claimFirstAdmin(parsed.data.email, parsed.data.password);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }

    const token = createSessionToken(result.email);
    return NextResponse.json({ token, email: result.email }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to complete admin setup.' }, { status: 500 });
  }
}
