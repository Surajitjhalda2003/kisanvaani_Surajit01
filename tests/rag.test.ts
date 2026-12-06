import { afterEach, describe, expect, it, vi } from 'vitest';
import { knowledgeChunks, searchKnowledge } from '@backend/database/data';
import { searchKnowledgeVector } from '@backend/database/vector';
import { embedText } from '@backend/services/embeddings';
import { answerQuestionWithKnowledge } from '@backend/services/rag';
import { principalFor } from '@backend/services/access';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('knowledge retrieval', () => {
  it('chunks all twelve text documents and retains scanned-page metadata', () => {
    const chunks = knowledgeChunks();
    const sources = new Set(chunks.map((chunk) => chunk.source));

    expect(sources.size).toBe(12);
    expect(chunks.some((chunk) =>
      chunk.source.includes('drip_subsidy_circular_2025_scanned') &&
      chunk.page === 1 &&
      chunk.ocrValidated,
    )).toBe(true);
  });

  it('returns a document and page source for a knowledge-based answer', async () => {
    const admin = principalFor('S900');
    if (!admin) throw new Error('Missing admin test principal.');

    const answer = await answerQuestionWithKnowledge(
      admin,
      'What did the drip subsidy circular of April 2025 say for small farmers?',
      'text',
    );

    expect(answer.sources.some((source) => source.includes('drip_subsidy_circular_2025_scanned.txt, page 1'))).toBe(true);
  });

  it('uses the safe lexical fallback when pgvector is not configured', async () => {
    vi.stubEnv('PGVECTOR_URL', '');
    vi.stubEnv('DATABASE_URL', '');
    const result = await searchKnowledgeVector(Array(384).fill(0));

    expect(result).toEqual({ configured: false, chunks: [] });
    expect(searchKnowledge('pink bollworm pheromone', 1)[0]?.source).toContain('cotton_pest_guide');
  });

  it('rejects embeddings that cannot fit the 384-dimension vector index', async () => {
    vi.stubEnv('EMBEDDING_PROVIDER_URL', 'https://embedding.example.test/v1/embeddings');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [{ embedding: Array(1536).fill(0.1) }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    ));

    const result = await embedText('Hindi mixed-language crop question');

    expect(result.embedding).toBeNull();
    expect(result.error).toContain('384 finite values');
  });
});
