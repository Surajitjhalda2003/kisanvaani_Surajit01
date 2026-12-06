import { describe, expect, it } from 'vitest';
import { SESSION_MAX_AGE_SECONDS, issueSessionToken, readSessionToken, verifyDemoPassword } from '@backend/services/auth';
import { currentPrincipal } from '@backend/services/session';

describe('JWT session validation', () => {
  it('issues and validates an expiring HS256 JWT', () => {
    const now = 1_798_000_000_000;
    const token = issueSessionToken('F0001', now);
    const [header, payload] = token.split('.');
    expect(JSON.parse(Buffer.from(header, 'base64url').toString('utf8'))).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))).toMatchObject({
      sub: 'F0001',
      iss: 'kisanvaani',
      aud: 'kisanvaani-app',
    });
    expect(readSessionToken(token, now)).toBe('F0001');
    expect(readSessionToken(token, now + SESSION_MAX_AGE_SECONDS * 1000)).toBeNull();
  });

  it('rejects malformed, modified, expired, and legacy tokens', () => {
    const now = 1_798_000_000_000;
    const token = issueSessionToken('S101', now);
    const [header, payload, signature] = token.split('.');
    const alteredPayload = Buffer.from(
      JSON.stringify({ ...JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')), sub: 'S900' }),
    ).toString('base64url');

    expect(readSessionToken(undefined, now)).toBeNull();
    expect(readSessionToken('F0001.1798000000000.signature', now)).toBeNull();
    expect(readSessionToken(`${header}.${alteredPayload}.${signature}`, now)).toBeNull();
    expect(readSessionToken(issueSessionToken('F0001', now - SESSION_MAX_AGE_SECONDS * 1000 - 1000), now)).toBeNull();
  });

  it('derives role from the server-side account record, not token role claims', () => {
    const token = issueSessionToken('S900');
    expect(currentPrincipal(token)).toMatchObject({ id: 'S900', role: 'admin' });
  });

  it('rejects an empty demo password', () => {
    expect(verifyDemoPassword('')).toBe(false);
  });
});
