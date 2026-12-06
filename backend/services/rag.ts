import { searchKnowledge } from '../database/data';
import { searchKnowledgeVector } from '../database/vector';
import type { Answer } from './answer';
import { embedText } from './embeddings';
import { answerQuestion, type InputMode } from './orchestrator';
import type { Principal } from './access';

const HISTORICAL_QUERY = /\b(historic(?:al)?|previous|superseded|202[0-5])\b|ऐतिहासिक|पुराना|मागील|जुना/i;

export async function answerQuestionWithKnowledge(
  principal: Principal,
  question: string,
  inputMode: InputMode = 'text',
): Promise<Answer> {
  const answer = answerQuestion(principal, question, inputMode);
  if (
    !['crop_health', 'schemes'].includes(answer.domain) ||
    !['answered', 'caveat'].includes(answer.outcome) ||
    inputMode === 'photo'
  ) {
    return answer;
  }

  const embedding = await embedText(question);
  const vectorResult = embedding.embedding
    ? await searchKnowledgeVector(embedding.embedding, 3)
    : { configured: false, chunks: [] };
  if (embedding.error || vectorResult.error) {
    console.warn(JSON.stringify({
      level: 'warn',
      service: 'kisanvaani-rag',
      event: 'lexical_fallback',
      reason: embedding.error ? 'embedding_unavailable' : 'vector_database_unavailable',
    }));
  }
  const allowHistorical = HISTORICAL_QUERY.test(question);
  const vectorChunks = vectorResult.chunks
    .filter((chunk) => allowHistorical || !chunk.superseded)
    .filter((chunk) => chunk.similarity >= 0.35);
  const historicalCircularChunks =
    allowHistorical && /drip|ठिबक|irrigation/i.test(question)
      ? searchKnowledge('2025 drip subsidy small marginal 45 55,000 superseded', 2, { preferSuperseded: true })
      : [];
  const candidates = vectorChunks.length ? vectorChunks : searchKnowledge(question, 3);
  const chunks = [
    ...historicalCircularChunks,
    ...candidates.filter((chunk) => allowHistorical || !chunk.superseded),
  ].filter((chunk, index, all) =>
    all.findIndex((other) => other.source === chunk.source && other.page === chunk.page) === index,
  ).slice(0, 3);
  if (chunks.length === 0) return answer;

  const details = chunks.map((chunk) =>
    `Retrieved from ${chunk.source}, page ${chunk.page}${chunk.superseded ? ' (superseded)' : ''}: ${chunk.text.replace(/\s+/g, ' ').slice(0, 400)}`,
  );
  const sources = [...new Set([...answer.sources, ...chunks.map((chunk) => `${chunk.source}, page ${chunk.page}`)])];
  return { ...answer, details: [...answer.details, ...details], sources };
}
