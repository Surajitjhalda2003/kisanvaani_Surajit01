import { Pool } from 'pg';
import type { KnowledgeChunk } from './data';
import { EMBEDDING_DIMENSIONS } from '../services/embeddings';

export interface VectorKnowledgeChunk extends KnowledgeChunk {
  similarity: number;
}

export interface VectorSearchResult {
  configured: boolean;
  chunks: VectorKnowledgeChunk[];
  error?: string;
}

const globalForPool = globalThis as typeof globalThis & { kisanVaaniVectorPool?: Pool };

function getPool(connectionString: string): Pool {
  globalForPool.kisanVaaniVectorPool ??= new Pool({ connectionString, max: 5 });
  return globalForPool.kisanVaaniVectorPool;
}

export async function searchKnowledgeVector(
  embedding: number[],
  limit = 5,
): Promise<VectorSearchResult> {
  const connectionString = process.env.PGVECTOR_URL?.trim() || process.env.DATABASE_URL?.trim();
  if (!connectionString) return { configured: false, chunks: [] };
  if (
    embedding.length !== EMBEDDING_DIMENSIONS ||
    embedding.some((value) => !Number.isFinite(value))
  ) {
    return { configured: true, chunks: [], error: 'Query embedding has an invalid dimension or value.' };
  }

  try {
    const vector = `[${embedding.join(',')}]`;
    const result = await getPool(connectionString).query<{
      source: string;
      page_number: number;
      text: string;
      document_id: string;
      document_version: string | null;
      language: string | null;
      superseded: boolean;
      ocr_validated: boolean;
      similarity: number;
    }>(
      `SELECT source, page_number, text, document_id, document_version, language,
              superseded, ocr_validated,
              1 - (embedding <=> $1::vector) AS similarity
       FROM knowledge_vectors
       WHERE embedding IS NOT NULL
       ORDER BY embedding <=> $1::vector
       LIMIT $2`,
      [vector, Math.max(1, Math.min(10, Math.floor(limit)))],
    );

    return {
      configured: true,
      chunks: result.rows.map((row) => ({
        source: row.source,
        page: row.page_number,
        text: row.text,
        lower: row.text.toLowerCase(),
        documentId: row.document_id,
        documentVersion: row.document_version ?? undefined,
        language: row.language ?? undefined,
        superseded: row.superseded,
        ocrValidated: row.ocr_validated,
        similarity: Number(row.similarity),
      })),
    };
  } catch {
    return { configured: true, chunks: [], error: 'Vector database retrieval failed.' };
  }
}

export async function closeVectorPool(): Promise<void> {
  const pool = globalForPool.kisanVaaniVectorPool;
  if (!pool) return;
  globalForPool.kisanVaaniVectorPool = undefined;
  await pool.end();
}
