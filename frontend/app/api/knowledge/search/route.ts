import { SESSION_COOKIE } from '@backend/services/auth';
import { currentPrincipal } from '@backend/services/session';
import { searchKnowledge } from '@backend/database/data';
import { searchKnowledgeVector } from '@backend/database/vector';
import { embedText } from '@backend/services/embeddings';
import { proxyAssistantApi } from '@/lib/api-proxy';
import { apiFailure, apiSuccess } from '@backend/services/api-response';

export async function POST(request: Request) {
  const proxied = await proxyAssistantApi(request, '/api/knowledge/search');
  if (proxied) return proxied;

  const { cookies } = await import('next/headers');
  const store = await cookies();
  if (!currentPrincipal(store.get(SESSION_COOKIE)?.value)) {
    return apiFailure('Sign in first.', 401);
  }

  const body = await request.json().catch(() => null) as { query?: unknown } | null;
  const query = typeof body?.query === 'string' ? body.query.trim().slice(0, 1000) : '';
  if (!query) return apiFailure('query is required', 400);

  const embedding = await embedText(query);
  const vectorResult = embedding.embedding
    ? await searchKnowledgeVector(embedding.embedding, 5)
    : { configured: false, chunks: [] };
  const matches = vectorResult.chunks.length ? vectorResult.chunks : searchKnowledge(query, 5);
  const chunks = matches.map((chunk) => ({
    source: chunk.source,
    page: chunk.page,
    text: chunk.text,
    documentId: chunk.documentId,
    documentVersion: chunk.documentVersion,
    language: chunk.language,
    superseded: chunk.superseded,
    ocrValidated: chunk.ocrValidated,
    ...('similarity' in chunk ? { similarity: chunk.similarity } : {}),
  }));

  return apiSuccess({
    mode: vectorResult.chunks.length ? 'pgvector' : 'lexical',
    provider: embedding.model,
    providerConfigured: embedding.configured,
    providerError: embedding.error ?? vectorResult.error,
    vectorDatabaseConfigured: vectorResult.configured,
    chunks,
  });
}
