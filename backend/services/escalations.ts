import { type Principal, farmerRecord, staffRecord } from './access';
import type { EscalationDomain } from './answer';
import { persistEscalation } from './persistence';

export interface Escalation {
  id: string;
  farmerId: string;
  domain: EscalationDomain;
  question: string;
  reason: string;
  expertId: string;
  expertName: string;
  status: 'open' | 'answered';
  createdAt: string;
  reply: string | null;
  answeredAt: string | null;
}

// Each domain has one primary expert; every staff member whose domains list includes it also sees the case.
const EXPERT_FOR_DOMAIN: Record<EscalationDomain, string> = {
  crop_health: 'S101',
  weather: 'S101',
  finance: 'S103',
  schemes: 'S103',
  supply_chain: 'S104',
  market: 'S104',
};

interface EscalationStore {
  items: Escalation[];
  sequence: number;
}

// Kept on globalThis so the queue survives hot reloads in development. It is in-memory and resets on restart.
const globalForEscalations = globalThis as typeof globalThis & { kisanvaaniEscalations?: EscalationStore };

function store(): EscalationStore {
  globalForEscalations.kisanvaaniEscalations ??= { items: [], sequence: 0 };
  return globalForEscalations.kisanvaaniEscalations;
}

export function createEscalation(input: {
  farmerId: string;
  domain: EscalationDomain;
  question: string;
  reason: string;
}): Escalation {
  const current = store();
  current.sequence += 1;
  const expert = staffRecord(EXPERT_FOR_DOMAIN[input.domain]);
  const escalation: Escalation = {
    id: `ESC-${String(current.sequence).padStart(4, '0')}`,
    farmerId: input.farmerId,
    domain: input.domain,
    question: input.question,
    reason: input.reason,
    expertId: expert?.staff_id ?? '',
    expertName: expert?.name ?? 'Crop expert',
    status: 'open',
    createdAt: new Date().toISOString(),
    reply: null,
    answeredAt: null,
  };
  current.items.push(escalation);
  void persistEscalation(escalation);
  return escalation;
}

function expertDomains(principal: Principal): string[] {
  const row = staffRecord(principal.id);
  return row ? row.domains.split('|').filter(Boolean) : [];
}

export function canSeeEscalation(principal: Principal, escalation: Escalation): boolean {
  if (principal.role === 'farmer') return escalation.farmerId === principal.id;
  if (principal.role === 'field_officer') return farmerRecord(escalation.farmerId)?.district === principal.district;
  if (principal.role === 'expert') return expertDomains(principal).includes(escalation.domain);
  return false;
}

export function visibleEscalations(principal: Principal): Escalation[] {
  return store()
    .items.filter((escalation) => canSeeEscalation(principal, escalation))
    .slice()
    .reverse();
}

export function countOpenEscalations(): number {
  return store().items.filter((escalation) => escalation.status === 'open').length;
}

export type ReplyResult =
  | { ok: true; escalation: Escalation }
  | { ok: false; status: 403 | 404; reason: string };

export function replyToEscalation(principal: Principal, id: string, reply: string): ReplyResult {
  if (principal.role !== 'expert') return { ok: false, status: 403, reason: 'Only experts can reply.' };
  const escalation = store().items.find((item) => item.id === id);
  if (!escalation) return { ok: false, status: 404, reason: 'Escalation not found.' };
  if (!canSeeEscalation(principal, escalation)) return { ok: false, status: 403, reason: 'Outside your domain.' };
  escalation.reply = reply;
  escalation.status = 'answered';
  escalation.answeredAt = new Date().toISOString();
  void persistEscalation(escalation);
  return { ok: true, escalation };
}
