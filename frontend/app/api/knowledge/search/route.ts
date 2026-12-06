import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@backend/services/auth';
import { currentPrincipal } from '@backend/services/session';
import { searchKnowledge } from '@backend/database/data';
import { embedText } from '@backend/services/embeddings';

export async function POST(request: Request) {
  const { cookies } = await import('next/headers');
  const store = await cookies();
  if (!currentPrincipal(store.get(SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null) as { query?: unknown } | null;
  const query = typeof body?.query === 'string' ? body.query.trim().slice(0, 1000) : '';
  if (!query) return NextResponse.json({ error: 'query is required' }, { status: 400 });

  const embedding = await embedText(query);
  const lexical = searchKnowledge(query, 5).map((chunk) => ({
    source: chunk.source,
    page: chunk.page,
    text: chunk.text,
    documentId: chunk.documentId,
    documentVersion: chunk.documentVersion,
    language: chunk.language,
    superseded: chunk.superseded,
    ocrValidated: chunk.ocrValidated,
  }));

  return NextResponse.json({
    mode: embedding.embedding ? 'embedding-provider-ready-with-lexical-fallback' : 'lexical',
    provider: embedding.model,
    providerConfigured: embedding.configured,
    providerError: embedding.error,
    chunks: lexical,
  });
}
