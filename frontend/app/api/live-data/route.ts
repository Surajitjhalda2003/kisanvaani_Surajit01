import { apiFailure, apiSuccess } from '@backend/services/api-response';
import { SESSION_COOKIE } from '@backend/services/auth';
import { fetchLiveData, type LiveDataKind } from '@backend/services/external-data';
import { currentPrincipal } from '@backend/services/session';

export async function GET(request: Request) {
  const { cookies } = await import('next/headers');
  const store = await cookies();
  if (!currentPrincipal(store.get(SESSION_COOKIE)?.value)) return apiFailure('Sign in first.', 401);

  const kind = new URL(request.url).searchParams.get('kind') as LiveDataKind | null;
  if (!kind || !['mandi', 'weather', 'schemes'].includes(kind)) {
    return apiFailure('kind must be mandi, weather, or schemes.', 400);
  }
  const result = await fetchLiveData(kind);
  if (!result.configured) return apiFailure(result.error || 'Live provider is not configured.', 501);
  if (result.error) return apiFailure(result.error, 502);
  return apiSuccess({
    kind,
    source: result.source,
    fetchedAt: result.fetchedAt,
    data: result.data,
  });
}
