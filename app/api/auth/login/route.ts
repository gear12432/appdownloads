import { NextRequest, NextResponse } from 'next/server';
import { createSessionToken, verifyAdminCredentials } from '@/lib/server/auth';
import { authCredentialsSchema } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = authCredentialsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Enter a valid email and password.' },
        { status: 400 }
      );
    }

    const result = await verifyAdminCredentials(parsed.data.email, parsed.data.password);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    const token = createSessionToken(result.email);
    return NextResponse.json({ token, email: result.email });
  } catch {
    return NextResponse.json({ error: 'Unable to sign in.' }, { status: 500 });
  }
}
