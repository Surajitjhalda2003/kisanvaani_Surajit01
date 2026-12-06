type RateLimitEntry = { count: number; resetAt: number };

const globalForLimit = globalThis as typeof globalThis & {
  kisanvaaniRateLimits?: Map<string, RateLimitEntry>;
};

export function requestRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): { allowed: boolean; retryAfterSeconds: number } {
  globalForLimit.kisanvaaniRateLimits ??= new Map();
  const limits = globalForLimit.kisanvaaniRateLimits;
  const current = limits.get(key);
  if (!current || current.resetAt <= now) {
    limits.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (current.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function originIsAllowed(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    if (!host) return false;
    return originUrl.host === host;
  } catch {
    return false;
  }
}

export function incomingOriginIsAllowed(headers: Headers): boolean {
  const origin = headers.get('origin');
  if (!origin) return true;
  const host = headers.get('x-forwarded-host') || headers.get('host');
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function nodeOriginIsAllowed(headers: Record<string, string | string[] | undefined>): boolean {
  const originValue = headers.origin;
  const origin = Array.isArray(originValue) ? originValue[0] : originValue;
  if (!origin) return true;
  const hostValue = headers['x-forwarded-host'] ?? headers.host;
  const host = Array.isArray(hostValue) ? hostValue[0] : hostValue;
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
