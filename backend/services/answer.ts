import type { Language, Principal } from './access';
import type { Row } from '../database/csv';

export type Outcome = 'answered' | 'caveat' | 'refused' | 'blocked' | 'escalated' | 'declined' | 'retake';
export type Domain = 'market' | 'supply_chain' | 'finance' | 'schemes' | 'crop_health' | 'weather' | 'none';
export type EscalationDomain = Exclude<Domain, 'none'>;

export interface Draft {
  outcome: Outcome;
  headline: string;
  details: string[];
  sources: string[];
  escalateTo?: EscalationDomain;
}

export interface AskContext {
  principal: Principal;
  question: string;
  lang: Language;
  farmer: Row | null;
}

export interface Answer extends Draft {
  domain: Domain;
  language: Language;
  escalation?: { id: string; expertName: string; domain: EscalationDomain };
}

export interface Tri {
  en: string;
  hi?: string;
  mr?: string;
  te?: string;
  ta?: string;
}

/** Picks the Hindi or Marathi wording when present; Telugu and Tamil fall back to English. */
export function tx(lang: Language, text: Tri): string {
  if (lang === 'hi' && text.hi) return text.hi;
  if (lang === 'mr' && text.mr) return text.mr;
  if (lang === 'te' && text.te) return text.te;
  if (lang === 'ta' && text.ta) return text.ta;
  return text.en;
}

export function inr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function readable(raw: string): string {
  return raw.replace(/_/g, ' ');
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function declineDraft(lang: Language): Draft {
  return {
    outcome: 'declined',
    headline: tx(lang, {
      en: 'I can only help with farming topics: market prices, orders, loans, schemes, crops and weather.',
      hi: 'मैं केवल खेती से जुड़े विषयों में मदद कर सकता हूँ: भाव, ऑर्डर, लोन, योजनाएँ, फसल और मौसम।',
      mr: 'मी फक्त शेतीविषयक प्रश्नांना मदत करू शकतो: बाजारभाव, ऑर्डर, कर्ज, योजना, पीक आणि हवामान.',
      te: 'వ్యవసాయ విషయాలలోనే సహాయం చేయగలను: మార్కెట్ ధరలు, ఆర్డర్లు, రుణాలు, పథకాలు, పంటలు మరియు వాతావరణం.',
      ta: 'விவசாயம் தொடர்பான விஷயங்களில் மட்டுமே உதவ முடியும்: சந்தை விலை, ஆர்டர், கடன், திட்டங்கள், பயிர் மற்றும் வானிலை.',
    }),
    details: [],
    sources: [],
  };
}

export function needFarmerDraft(lang: Language): Draft {
  return {
    outcome: 'declined',
    headline: tx(lang, {
      en: 'Please include the farmer ID in your question, for example F0023.',
      hi: 'कृपया सवाल में किसान ID लिखें, जैसे F0023।',
      mr: 'कृपया प्रश्नात शेतकऱ्याचा ID लिहा, उदा. F0023.',
    }),
    details: [],
    sources: [],
  };
}
