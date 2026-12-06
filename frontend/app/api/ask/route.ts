import { isLanguage } from '@backend/services/access';
import { type InputMode } from '@backend/services/orchestrator';
import { askQuestionForPrincipal } from '@backend/services/ask';
import { currentPrincipal } from '@backend/services/session';
import { SESSION_COOKIE } from '@backend/services/auth';
import { proxyAssistantApi } from '@/lib/api-proxy';
import { apiFailure, apiSuccess } from '@backend/services/api-response';
import { incomingOriginIsAllowed, requestRateLimit } from '@backend/services/security';

export async function POST(request: Request) {
  if (!incomingOriginIsAllowed(request.headers)) return apiFailure('Cross-origin request blocked.', 403);
  const proxied = await proxyAssistantApi(request, '/api/ask');
  if (proxied) return proxied;

  const { cookies } = await import('next/headers');
  const store = await cookies();
  const principal = currentPrincipal(store.get(SESSION_COOKIE)?.value);
  if (!principal) return apiFailure('Sign in first.', 401);
  const limit = requestRateLimit(`ask:${principal.id}`, 30, 60_000);
  if (!limit.allowed) return apiFailure('Too many requests. Please wait before asking again.', 429);

  const body = (await request.json().catch(() => null)) as {
    question?: unknown;
    inputMode?: unknown;
    language?: unknown;
  } | null;
  const question = typeof body?.question === 'string' ? body.question : '';
  const mode = body?.inputMode;
  const inputMode: InputMode = mode === 'voice' || mode === 'photo' ? mode : 'text';
  if (body?.language !== undefined && !isLanguage(body.language)) {
    return apiFailure('Unsupported language.', 400);
  }

  return apiSuccess(await askQuestionForPrincipal(principal, question, inputMode, body?.language));
}
