import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'kv_session';
const SESSION_MS = 8 * 60 * 60 * 1000;
const SESSION_SECONDS = SESSION_MS / 1000;
const JWT_ISSUER = 'kisanvaani';
const JWT_AUDIENCE = 'kisanvaani-app';
const JWT_HEADER = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');

export const SESSION_MAX_AGE_SECONDS = SESSION_SECONDS;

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

export const DEMO_PASSWORD = process.env.DEMO_PASSWORD?.trim() || 'kisanvaani-demo';

export function verifyDemoPassword(password: string): boolean {
  if (!password) return false;
  if (process.env.NODE_ENV === 'production' && (!process.env.DEMO_PASSWORD || process.env.DEMO_PASSWORD.trim().length < 12)) {
    return false;
  }
  const received = Buffer.from(password);
  const expected = Buffer.from(DEMO_PASSWORD);
  return received.length === expected.length &&
    timingSafeEqual(received, expected);
}

function sign(input: string): string {
  return createHmac('sha256', secret).update(input).digest('base64url');
}

export function issueSessionToken(userId: string, issuedAt = Date.now()): string {
  const issuedSeconds = Math.floor(issuedAt / 1000);
  const payload = Buffer.from(JSON.stringify({
    sub: userId,
    iss: JWT_ISSUER,
    aud: JWT_AUDIENCE,
    iat: issuedSeconds,
    exp: issuedSeconds + SESSION_SECONDS,
  })).toString('base64url');
  const input = `${JWT_HEADER}.${payload}`;
  return `${input}.${sign(input)}`;
}

export function readSessionToken(token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, signature] = parts;
  const input = `${headerPart}.${payloadPart}`;
  const expected = Buffer.from(sign(input));
  const received = Buffer.from(signature);
  if (!signature || received.length !== expected.length || !timingSafeEqual(received, expected)) return null;

  try {
    const header: unknown = JSON.parse(Buffer.from(headerPart, 'base64url').toString('utf8'));
    const claims: unknown = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
    if (!header || typeof header !== 'object' || Array.isArray(header)) return null;
    if (!claims || typeof claims !== 'object' || Array.isArray(claims)) return null;
    const jwtHeader = header as Record<string, unknown>;
    const jwtClaims = claims as Record<string, unknown>;
    const nowSeconds = Math.floor(now / 1000);
    if (jwtHeader.alg !== 'HS256' || jwtHeader.typ !== 'JWT') return null;
    if (
      typeof jwtClaims.sub !== 'string' ||
      !/^[FS]\d{3,4}$/.test(jwtClaims.sub) ||
      jwtClaims.iss !== JWT_ISSUER ||
      jwtClaims.aud !== JWT_AUDIENCE ||
      !Number.isInteger(jwtClaims.iat) ||
      !Number.isInteger(jwtClaims.exp)
    ) return null;
    const issuedAt = jwtClaims.iat as number;
    const expiresAt = jwtClaims.exp as number;
    if (
      issuedAt > nowSeconds ||
      expiresAt <= nowSeconds ||
      expiresAt - issuedAt > SESSION_SECONDS ||
      nowSeconds - issuedAt > SESSION_SECONDS
    ) return null;
    return jwtClaims.sub;
  } catch {
    return null;
  }
}
