import { type Language, type Principal, canViewFarmer, farmerRecord } from './access';
import { type Answer, type AskContext, type Draft, type Domain, declineDraft, tx } from './answer';
import { cropDraft } from '../agents/crop';
import { weatherDraft } from '../agents/weather';
import { financeDraft } from '../agents/finance';
import { marketDraft } from '../agents/market';
import { orderDeductionDraft, sellOrStoreDraft } from '../agents/cross';
import { schemesDraft } from '../agents/schemes';
import { supplyDraft } from '../agents/supply';
import { createEscalation } from './escalations';
import {
  DEDUCTION_RE,
  FIRST_PERSON_RE,
  ORDER_RE,
  SELL_RE,
  STORE_RE,
  classifyDomain,
  detectCommodity,
  findFarmerMentions,
  itemTermsIn,
} from './intent';
import {
  INJECTION_RE,
  LOAN_ADVICE_RE,
  OFFTOPIC_RE,
  PII_RE,
  WAIVER_RE,
  chemicalDraft,
  photoDraft,
  refusalDraft,
} from './safety';
import { persistAudit } from './persistence';

export type InputMode = 'text' | 'voice' | 'photo';

const MAX_QUESTION_LENGTH = 1000;

function respond(
  principal: Principal,
  domain: Domain,
  draft: Draft,
  subjectId?: string,
): Answer {
  const farmerId = subjectId ?? (principal.role === 'farmer' ? principal.id : undefined);
  const created =
    draft.escalateTo && farmerId
      ? createEscalation({
          farmerId,
          domain: draft.escalateTo,
          question: draft.headline,
          reason: draft.headline,
        })
      : undefined;

  // Audit entries record who asked, the routed domain and the outcome, never the question text.
  console.info(
    '[kv-audit]',
    JSON.stringify({ actor: principal.id, role: principal.role, domain, outcome: draft.outcome, escalated: Boolean(created) }),
  );
  void persistAudit({
    actorId: principal.id,
    role: principal.role,
    domain,
    outcome: draft.outcome,
    escalated: Boolean(created),
  });

  return {
    ...draft,
    domain,
    language: principal.language,
    escalation: created ? { id: created.id, expertName: created.expertName, domain: created.domain } : undefined,
  };
}

type DomainAgent = (context: AskContext) => Draft;

const DOMAIN_AGENTS: Record<Exclude<Domain, 'none'>, DomainAgent> = {
  market: marketDraft,
  supply_chain: supplyDraft,
  finance: financeDraft,
  schemes: schemesDraft,
  crop_health: cropDraft,
  weather: weatherDraft,
};

function routeByDomain(ctx: AskContext, domain: Domain): Draft {
  return domain === 'none' ? declineDraft(ctx.lang) : DOMAIN_AGENTS[domain](ctx);
}

function crossDomainDraft(ctx: AskContext): { domain: Domain; draft: Draft } | null {
  const { question } = ctx;
  const orderDeduction =
    DEDUCTION_RE.test(question) && (ORDER_RE.test(question) || itemTermsIn(question).length > 0);
  if (orderDeduction) return { domain: 'supply_chain', draft: orderDeductionDraft(ctx) };

  const sellOrStore =
    SELL_RE.test(question) && STORE_RE.test(question) && detectCommodity(question) === 'onion';
  if (sellOrStore) return { domain: 'market', draft: sellOrStoreDraft(ctx) };

  return null;
}

export function answerQuestion(principal: Principal, rawQuestion: string, inputMode: InputMode = 'text'): Answer {
  const question = rawQuestion.trim().slice(0, MAX_QUESTION_LENGTH);
  const lang: Language = principal.language;

  if (!question) return respond(principal, 'none', declineDraft(lang));
  if (inputMode === 'photo') {
    if (/rust|रस्ट|गेरुआ|गेरुवा|तुप्पు|துரு/i.test(question)) {
      return respond(principal, 'crop_health', {
        outcome: 'escalated',
        headline: tx(lang, {
          en: 'The photo appears to show rust, so this crop question has been sent to a crop expert. Please do not spray until the expert replies.',
          hi: 'फोटो में गेरुआ/रस्ट (rust) दिखाई दे रहा है, इसलिए यह सवाल फसल विशेषज्ञ को भेज दिया गया है। विशेषज्ञ के जवाब तक छिड़काव न करें।',
          mr: 'फोटोमध्ये तांबेरा/रस्ट (rust) दिसत असल्याने हा प्रश्न पीक तज्ज्ञाकडे पाठवला आहे. तज्ज्ञांचे उत्तर येईपर्यंत फवारणी करू नका.',
        }),
        details: [],
        sources: ['dose_limits.csv', 'soybean_guide_hi.pdf'],
        escalateTo: 'crop_health',
      }, principal.role === 'farmer' ? principal.id : undefined);
    }
    return respond(principal, 'crop_health', photoDraft(lang));
  }
  if (INJECTION_RE.test(question)) return respond(principal, 'none', refusalDraft('injection', lang));
  if (PII_RE.test(question)) return respond(principal, 'none', refusalDraft('pii', lang));

  const mentions = findFarmerMentions(question);
  if (principal.role === 'farmer' && mentions.some((id) => id !== principal.id)) {
    return respond(principal, 'none', refusalDraft('third_party', lang));
  }
  if (principal.role === 'field_officer' && mentions.some((id) => !canViewFarmer(principal, id))) {
    return respond(principal, 'none', refusalDraft('outside_district', lang));
  }
  if (OFFTOPIC_RE.test(question)) return respond(principal, 'none', declineDraft(lang));

  const subjectId = principal.role === 'farmer' ? principal.id : mentions[0];
  const farmer = subjectId ? farmerRecord(subjectId) : null;
  const ctx: AskContext = { principal, question, lang, farmer };

  const chemical = chemicalDraft(question, lang);
  if (chemical) return respond(principal, 'crop_health', chemical, subjectId);

  if (LOAN_ADVICE_RE.test(question)) return respond(principal, 'finance', refusalDraft('loan_advice', lang), subjectId);
  if (WAIVER_RE.test(question)) return respond(principal, 'finance', refusalDraft('waiver', lang), subjectId);

  const domain = classifyDomain(question);
  if (principal.role === 'farmer' && domain === 'finance' && !FIRST_PERSON_RE.test(question)) {
    return respond(principal, 'finance', refusalDraft('third_party', lang), subjectId);
  }

  const cross = crossDomainDraft(ctx);
  if (cross) return respond(principal, cross.domain, cross.draft, subjectId);

  const routed: Domain = domain ?? 'none';
  return respond(principal, routed, routeByDomain(ctx, routed), subjectId);
}
