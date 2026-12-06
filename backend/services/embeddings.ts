export interface EmbeddingResult {
  embedding: number[] | null;
  model: string;
  configured: boolean;
  error?: string;
}

export const EMBEDDING_DIMENSIONS = 384;
export const DEFAULT_EMBEDDING_MODEL = 'sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2';

export async function embedText(text: string): Promise<EmbeddingResult> {
  const url = process.env.EMBEDDING_PROVIDER_URL?.trim();
  const apiKey = process.env.EMBEDDING_API_KEY?.trim();
  const model = process.env.EMBEDDING_MODEL?.trim() || DEFAULT_EMBEDDING_MODEL;
  if (!url) return { embedding: null, model, configured: false };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({ model, input: text.slice(0, 8000) }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      return { embedding: null, model, configured: true, error: `Embedding provider returned HTTP ${response.status}.` };
    }
    const payload = await response.json() as {
      data?: Array<{ embedding?: number[] }>;
    };
    const embedding = payload.data?.[0]?.embedding;
    if (!embedding || embedding.length !== EMBEDDING_DIMENSIONS || embedding.some((value) => !Number.isFinite(value))) {
      return {
        embedding: null,
        model,
        configured: true,
        error: `Embedding provider must return ${EMBEDDING_DIMENSIONS} finite values.`,
      };
    }
    return { embedding, model, configured: true };
  } catch (error) {
    return {
      embedding: null,
      model,
      configured: true,
      error: `Embedding provider request failed (${error instanceof Error ? error.name : 'unknown'}).`,
    };
  }
}
