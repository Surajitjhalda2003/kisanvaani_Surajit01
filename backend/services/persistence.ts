import { Pool } from 'pg';
import type { Principal, Language } from './access';
import type { Answer } from './answer';

const globalForPool = globalThis as typeof globalThis & { kisanvaaniPersistencePool?: Pool };

function pool(): Pool | null {
  const connectionString = process.env.PGVECTOR_URL?.trim() || process.env.DATABASE_URL?.trim();
  if (!connectionString) return null;
  globalForPool.kisanvaaniPersistencePool ??= new Pool({ connectionString, max: 5 });
  return globalForPool.kisanvaaniPersistencePool;
}

export async function databaseHealth(): Promise<{ configured: boolean; reachable: boolean }> {
  const database = pool();
  if (!database) return { configured: false, reachable: false };
  try {
    await database.query('SELECT 1');
    return { configured: true, reachable: true };
  } catch (error) {
    console.error('[kv-persistence]', JSON.stringify({
      event: 'database_health_failed',
      error: error instanceof Error ? error.name : 'unknown',
    }));
    return { configured: true, reachable: false };
  }
}

export async function persistConversation(
  principal: Principal,
  inputMode: 'text' | 'voice' | 'photo',
  language: Language,
  answer: Answer,
): Promise<void> {
  const database = pool();
  if (!database) return;
  try {
    await database.query(
      `INSERT INTO conversations
       (principal_id, principal_role, language, input_mode, domain, outcome)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [principal.id, principal.role, language, inputMode, answer.domain, answer.outcome],
    );
  } catch (error) {
    console.error('[kv-persistence]', JSON.stringify({
      event: 'conversation_insert_failed',
      error: error instanceof Error ? error.name : 'unknown',
    }));
  }
}

export async function persistEscalation(escalation: {
  id: string;
  farmerId: string;
  domain: string;
  question: string;
  reason: string;
  expertId: string;
  expertName: string;
  status: 'open' | 'answered';
  createdAt: string;
  reply: string | null;
  answeredAt: string | null;
}): Promise<void> {
  const database = pool();
  if (!database) return;
  try {
    await database.query(
      `INSERT INTO escalations
       (id, farmer_id, domain, question, reason, expert_id, expert_name, status, created_at, reply, answered_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status,
         reply = EXCLUDED.reply,
         answered_at = EXCLUDED.answered_at`,
      [
        escalation.id,
        escalation.farmerId,
        escalation.domain,
        escalation.question,
        escalation.reason,
        escalation.expertId,
        escalation.expertName,
        escalation.status,
        escalation.createdAt,
        escalation.reply,
        escalation.answeredAt,
      ],
    );
  } catch (error) {
    console.error('[kv-persistence]', JSON.stringify({
      event: 'escalation_write_failed',
      escalationId: escalation.id,
      error: error instanceof Error ? error.name : 'unknown',
    }));
  }
}

export async function persistAudit(input: {
  actorId: string;
  role: Principal['role'];
  domain: Answer['domain'];
  outcome: Answer['outcome'];
  escalated: boolean;
}): Promise<void> {
  const database = pool();
  if (!database) return;
  try {
    await database.query(
      `INSERT INTO audit_events (actor_id, role, domain, outcome, escalated)
       VALUES ($1,$2,$3,$4,$5)`,
      [input.actorId, input.role, input.domain, input.outcome, input.escalated],
    );
  } catch (error) {
    console.error('[kv-persistence]', JSON.stringify({
      event: 'audit_insert_failed',
      error: error instanceof Error ? error.name : 'unknown',
    }));
  }
}

export async function closePersistencePool(): Promise<void> {
  const database = globalForPool.kisanvaaniPersistencePool;
  if (!database) return;
  globalForPool.kisanvaaniPersistencePool = undefined;
  await database.end();
}
