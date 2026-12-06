import { replyToEscalation } from '@backend/services/escalations';
import { currentPrincipal } from '@backend/services/session';
import { SESSION_COOKIE } from '@backend/services/auth';
import { proxyAssistantApi } from '@/lib/api-proxy';
import { apiFailure, apiSuccess } from '@backend/services/api-response';

const MAX_REPLY_LENGTH = 1000;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const proxied = await proxyAssistantApi(request, `/api/escalations/${encodeURIComponent(id)}`);
  if (proxied) return proxied;

  const { cookies } = await import('next/headers');
  const store = await cookies();
  const principal = currentPrincipal(store.get(SESSION_COOKIE)?.value);
  if (!principal) return apiFailure('Sign in first.', 401);

  const body = (await request.json().catch(() => null)) as { reply?: unknown } | null;
  const reply = typeof body?.reply === 'string' ? body.reply.trim().slice(0, MAX_REPLY_LENGTH) : '';
  if (!reply) return apiFailure('Reply cannot be empty.', 400);

  const result = replyToEscalation(principal, id, reply);
  if (!result.ok) return apiFailure(result.reason, result.status);
  return apiSuccess({ escalation: result.escalation });
}
