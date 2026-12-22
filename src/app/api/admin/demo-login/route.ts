import { encodeSession, COOKIE_MAX_AGE, COOKIE_NAME } from '@/lib/session';
import { PARTNERS } from '@/lib/partners';
import { PUBLIC_DEMO } from '@/lib/public-demo';
import { enforceRateLimit } from '@/lib/rate-limit';
import { hasSameOrigin, readJsonBody } from '@/lib/request-security';
import { NextResponse, type NextRequest } from 'next/server';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** Passwordless entry to the sample dashboard. Exists only on the hosted demo. */
export async function POST(request: NextRequest) {
  if (!PUBLIC_DEMO) return NextResponse.json({ error: 'Not found.' }, { status: 404, headers: NO_STORE });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: 'Request rejected.' }, { status: 403, headers: NO_STORE });
  const limited = await enforceRateLimit(request, 'demo-login', 30, 900);
  if (limited) return limited;

  const body = await readJsonBody(request, 1024);
  const partnerId = body.ok && body.value && typeof body.value === 'object'
    ? (body.value as { partner?: unknown }).partner
    : null;
  const partner = PARTNERS.find((candidate) => candidate.id === partnerId);
  if (!partner) return NextResponse.json({ error: 'Choose a demo partner.' }, { status: 400, headers: NO_STORE });

  const response = NextResponse.json({ success: true }, { headers: NO_STORE });
  response.cookies.set(COOKIE_NAME, encodeSession({ partnerId: partner.id, partnerName: partner.name }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
    path: '/',
  });
  return response;
}
