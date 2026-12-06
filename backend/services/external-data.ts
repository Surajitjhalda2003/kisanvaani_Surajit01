export type LiveDataKind = 'mandi' | 'weather' | 'schemes';

interface LiveDataResult {
  configured: boolean;
  data: unknown | null;
  source: string | null;
  fetchedAt: string | null;
  error?: string;
}

const cache = new Map<LiveDataKind, { expiresAt: number; result: LiveDataResult }>();

export async function fetchLiveData(kind: LiveDataKind): Promise<LiveDataResult> {
  const configuredUrl = kind === 'mandi'
    ? process.env.MANDI_PROVIDER_URL?.trim()
    : kind === 'weather'
      ? process.env.WEATHER_PROVIDER_URL?.trim()
      : process.env.SCHEME_PROVIDER_URL?.trim();
  const apiKey = kind === 'mandi'
    ? process.env.MANDI_PROVIDER_API_KEY?.trim()
    : kind === 'weather'
      ? process.env.WEATHER_PROVIDER_API_KEY?.trim()
      : process.env.SCHEME_PROVIDER_API_KEY?.trim();
  if (!configuredUrl) {
    return {
      configured: false,
      data: null,
      source: null,
      fetchedAt: null,
      error: 'Live provider is not configured.',
    };
  }

  const cached = cache.get(kind);
  if (cached && cached.expiresAt > Date.now()) return cached.result;

  try {
    const response = await fetch(configuredUrl, {
      headers: {
        accept: 'application/json',
        ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}),
      },
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
    if (!response.ok) {
      const result = {
        configured: true,
        data: null,
        source: configuredUrl,
        fetchedAt: null,
        error: `Live ${kind} provider returned HTTP ${response.status}.`,
      };
      return result;
    }
    const data = await response.json();
    const result: LiveDataResult = {
      configured: true,
      data,
      source: configuredUrl,
      fetchedAt: new Date().toISOString(),
    };
    cache.set(kind, { expiresAt: Date.now() + 5 * 60 * 1000, result });
    return result;
  } catch (error) {
    return {
      configured: true,
      data: null,
      source: configuredUrl,
      fetchedAt: null,
      error: `Live ${kind} provider request failed (${error instanceof Error ? error.name : 'unknown'}).`,
    };
  }
}
