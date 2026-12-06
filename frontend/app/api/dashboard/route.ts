import { dashboardFor } from '@backend/services/dashboard';
import { currentPrincipal } from '@backend/services/session';
import { SESSION_COOKIE } from '@backend/services/auth';
import { apiFailure, apiSuccess } from '@backend/services/api-response';
import { proxyAssistantApi } from '@/lib/api-proxy';

export async function GET(request: Request) {
  const proxied = await proxyAssistantApi(request, '/api/dashboard');
  if (proxied) return proxied;

  const { cookies } = await import('next/headers');
  const store = await cookies();
  const principal = currentPrincipal(store.get(SESSION_COOKIE)?.value);
  if (!principal) return apiFailure('Sign in first.', 401);
  return apiSuccess(dashboardFor(principal));
}
