import { describe, expect, it } from 'vitest';
import { requestRateLimit } from '@backend/services/security';

describe('API security primitives', () => {
  it('limits repeated sign-in attempts and reports retry time', () => {
    const now = 1_800_000_000_000;
    const key = 'test-login-rate';
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect(requestRateLimit(key, 3, 60_000, now).allowed).toBe(true);
    }
    const blocked = requestRateLimit(key, 3, 60_000, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);

    expect(requestRateLimit(key, 3, 60_000, now + 60_001).allowed).toBe(true);
  });
});
