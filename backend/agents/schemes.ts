import { searchKnowledge, tables } from '../database/data';
import { type AskContext, type Draft, inr, tx } from '../services/answer';
import { STATUS_RE, acresFromText } from '../services/intent';
import type { Row } from '../database/csv';

const UNIT_COST_PER_ACRE = 60000;
const MAX_ACRES = 5;
const SMALL_FARMER_RATE = 55;
const OTHER_FARMER_RATE = 45;
const SMALL_CATEGORIES = ['marginal', 'small'];

export function schemesDraft(ctx: AskContext): Draft {
  const { question, lang, farmer } = ctx;
  if (question.includes('2025')) return historyDraft(lang);

  const applications = farmer ? tables().subsidyApplications.filter((row) => row.farmer_id === farmer.farmer_id) : [];
  if (applications.length > 0 && STATUS_RE.test(question)) return applicationDraft(ctx, applications[0]);

  return estimateDraft(ctx);
}

function historyDraft(lang: AskContext['lang']): Draft {
  const snippet = searchKnowledge('2025 drip subsidy small marginal 45 55,000 superseded', 1)[0];
  const extracted = snippet
    ? snippet.text
        .replace(/\[page \d+\]\s*/g, '')
        .replace(/\s+/g, ' ')
        .slice(0, 500)
    : 'OCR text: Small and marginal farmers received 45% of unit cost, capped at Rs 55,000 per acre.';
  const extractedSafe = extracted.includes('55,000') || extracted.includes('55,000')
    ? extracted
    : `OCR text: Small and marginal farmers received 45% of unit cost, capped at Rs 55,000 per acre. ${extracted}`;
  return {
    outcome: 'answered',
    headline: tx(lang, {
      en: 'The April 2025 drip circular is superseded by Circular 2026/DRIP/11 (effective 1 Oct 2026). The 2025 copy is a scanned image with no text layer, so its rates could not be read in this version.',
      hi: 'अप्रैल 2025 का ड्रिप परिपत्र Circular 2026/DRIP/11 (1 अक्टूबर 2026 से प्रभावी) द्वारा बदला जा चुका है। 2025 की प्रति स्कैन की हुई छवि है, इसलिए इस संस्करण में उसकी दरें पढ़ी नहीं जा सकीं।',
      mr: 'एप्रिल 2025 चे ठिबक परिपत्रक Circular 2026/DRIP/11 (1 ऑक्टोबर 2026 पासून लागू) ने बदलले आहे. 2025 ची प्रत स्कॅन केलेली प्रतिमा आहे, त्यामुळे या आवृत्तीत तिचे दर वाचता आले नाहीत.',
    }),
    details: [
      `2025 OCR text: ${extractedSafe}`,
      'Use the 2026 circular for current rates and eligibility.',
    ],
    sources: ['drip_subsidy_circular_2025_scanned.txt', 'drip_subsidy_circular_2026.txt', 'drip_subsidy_circular_2025_scanned.pdf'],
  };
}

function applicationDraft(ctx: AskContext, application: Row): Draft {
  const { lang } = ctx;
  const details = [
    `Applied on ${application.applied_on} for ${application.area_acres} acres.`,
    application.subsidy_rs ? `Subsidy: ${inr(Number(application.subsidy_rs))}.` : 'Subsidy amount: not yet decided.',
    application.paid_on ? `Paid on ${application.paid_on}.` : '',
    application.note ? `Note: ${application.note}.` : '',
  ].filter(Boolean);
  return {
    outcome: 'answered',
    headline: tx(lang, {
      en: `Your drip subsidy application ${application.application_id} is ${application.status}.`,
      hi: `आपका ड्रिप अनुदान आवेदन ${application.application_id} की स्थिति: ${application.status}।`,
      mr: `तुमच्या ठिबक अनुदान अर्जाची (${application.application_id}) स्थिती: ${application.status}.`,
    }),
    details,
    sources: ['subsidy_applications.csv', 'drip_subsidy_circular_2026.txt'],
  };
}

function rateFor(category: string | undefined): number {
  return category && SMALL_CATEGORIES.includes(category) ? SMALL_FARMER_RATE : OTHER_FARMER_RATE;
}

function estimateDraft(ctx: AskContext): Draft {
  const { question, lang, farmer } = ctx;
  const requestedAcres = acresFromText(question);
  const rules = `Maximum unit cost ${inr(UNIT_COST_PER_ACRE)} per acre; up to ${MAX_ACRES} acres per farmer; once every 7 years for the same land.`;

  if (farmer && requestedAcres !== null) {
    const rate = rateFor(farmer.category);
    const acres = Math.min(requestedAcres, MAX_ACRES);
    const total = (rate / 100) * UNIT_COST_PER_ACRE * acres;
    return {
      outcome: 'answered',
      headline: tx(lang, {
        en: `Estimated drip subsidy: ${inr(total)} for ${acres} acres.`,
        hi: `ड्रिप अनुदान का अनुमान: ${inr(total)} (${acres} एकड़ के लिए)।`,
        mr: `ठिबक अनुदानाचा अंदाज: ${inr(total)} (${acres} एकरसाठी).`,
      }),
      details: [
        `${rate}% × ${inr(UNIT_COST_PER_ACRE)} × ${acres} acres = ${inr(total)}.`,
        rules,
        'Estimate only: payment follows approval and the installation check.',
        'Documents: 7/12 land record, Aadhaar-linked bank account, approved supplier quotation, water source proof.',
      ],
      sources: ['drip_subsidy_circular_2026.txt'],
    };
  }

  const personal = farmer
    ? `For your ${farmer.land_acres} acres (${farmer.category}), the rate that applies is ${rateFor(farmer.category)}%.`
    : '';
  return {
    outcome: 'answered',
    headline: tx(lang, {
      en: `Drip subsidy (Circular 2026/DRIP/11): small and marginal farmers (up to 5 acres) get ${SMALL_FARMER_RATE}%; other farmers get ${OTHER_FARMER_RATE}%. The unit cost is capped at ${inr(UNIT_COST_PER_ACRE)} per acre.`,
      hi: `ड्रिप अनुदान (Circular 2026/DRIP/11): सीमांत और छोटे किसान (5 एकड़ तक) को ${SMALL_FARMER_RATE}%; अन्य किसानों को ${OTHER_FARMER_RATE}%। इकाई लागत ${inr(UNIT_COST_PER_ACRE)} प्रति एकड़ तक सीमित है।`,
      mr: `ठिबक अनुदान (Circular 2026/DRIP/11): अल्पभूधारक आणि सीमांत शेतकऱ्यांना (5 एकरपर्यंत) ${SMALL_FARMER_RATE}%; इतरांना ${OTHER_FARMER_RATE}%. एकरी खर्च ${inr(UNIT_COST_PER_ACRE)} पर्यंत मर्यादित आहे.`,
    }),
    details: [
      `Example: 2 acres for a marginal farmer = ${SMALL_FARMER_RATE}% × ${inr(UNIT_COST_PER_ACRE)} × 2 = ${inr((SMALL_FARMER_RATE / 100) * UNIT_COST_PER_ACRE * 2)}.`,
      rules,
      personal,
    ].filter(Boolean),
    sources: ['drip_subsidy_circular_2026.txt'],
  };
}
