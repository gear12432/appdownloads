import { NextRequest, NextResponse } from 'next/server';
import { verifyAuthorizationHeader } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = verifyAuthorizationHeader(req.headers.get('authorization'));
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, email: session.email });
}
