import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'kv_session';
const SESSION_MS = 8 * 60 * 60 * 1000;
export const SESSION_MAX_AGE_SECONDS = SESSION_MS / 1000;

// Without SESSION_SECRET, sessions use one random key shared by every module in the process (Next can load
// route handlers and pages separately). Sessions stop working after a restart.
const globalForSecret = globalThis as typeof globalThis & { kisanvaaniSessionSecret?: string };
globalForSecret.kisanvaaniSessionSecret ??= randomBytes(32).toString('hex');
const configuredSecret = process.env.SESSION_SECRET?.trim();
if (
  process.env.NODE_ENV === 'production' &&
  process.env.NEXT_PHASE !== 'phase-production-build' &&
  (!configuredSecret || configuredSecret.length < 32)
) {
  throw new Error('SESSION_SECRET must be set to at least 32 characters in production.');
}
const secret = configuredSecret || globalForSecret.kisanvaaniSessionSecret;

function sign(payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

export function issueSessionToken(userId: string, issuedAt = Date.now()): string {
  const payload = `${userId}.${issuedAt}`;
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [userId, issuedAt, signature] = parts;

  const expected = Buffer.from(sign(`${userId}.${issuedAt}`));
  const received = Buffer.from(signature);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;

  const age = now - Number(issuedAt);
  if (!Number.isFinite(age) || age < 0 || age > SESSION_MS) return null;
  return userId;
}
