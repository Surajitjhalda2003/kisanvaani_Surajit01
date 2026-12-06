import { NextResponse } from 'next/server';
import { principalFor } from '@backend/services/access';
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, issueSessionToken } from '@backend/services/auth';
import { currentPrincipal } from '@backend/services/session';
import { apiFailure, successEnvelope } from '@backend/services/api-response';

export async function GET() {
  const { cookies } = await import('next/headers');
  const store = await cookies();
  const principal = currentPrincipal(store.get(SESSION_COOKIE)?.value);
  if (!principal) return apiFailure('Not signed in.', 401);
  return NextResponse.json(successEnvelope({ principal }));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { userId?: unknown } | null;
  const userId = typeof body?.userId === 'string' ? body.userId : '';
  const principal = principalFor(userId);
  if (!principal) return apiFailure('Unknown account.', 404);

  const response = NextResponse.json(successEnvelope({ principal }));
  response.cookies.set(SESSION_COOKIE, issueSessionToken(principal.id), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json(successEnvelope({ ok: true }));
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
