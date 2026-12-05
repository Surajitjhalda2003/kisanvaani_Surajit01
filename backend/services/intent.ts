import { tables } from '../database/data';
import type { Domain, EscalationDomain, Tri } from './answer';

export const COMMODITY_NAMES: Record<string, Tri> = {
  soybean: { en: 'soybean', hi: 'सोयाबीन', mr: 'सोयाबीन', te: 'సోయాబీన్లు', ta: 'சோயாபீன்' },
  onion: { en: 'onion', hi: 'कांदा/प्याज', mr: 'कांदा', te: 'ఉల్లిపాయ', ta: 'வெங்காயம்' },
  cotton: { en: 'cotton', hi: 'कपास', mr: 'कापूस', te: 'పత్తి', ta: 'பருத்தி' },
  paddy: { en: 'paddy', hi: 'धान', mr: 'भात', te: 'వరి', ta: 'நெல்' },
  wheat: { en: 'wheat', hi: 'गेहूं', mr: 'गहू', te: 'గోధుమ', ta: 'கோதுமை' },
  groundnut: { en: 'groundnut', hi: 'मूंगफली', mr: 'भुईमूग', te: 'వేరుశనగ', ta: 'நிலக்கடலை' },
  turmeric: { en: 'turmeric', hi: 'हल्दी', mr: 'हळद', te: 'పసుపు', ta: 'மஞ்சள்' },
  chilli: { en: 'chilli', hi: 'मिर्च', mr: 'मिरची', te: 'మిరపకాయ', ta: 'மிளகாய்' },
  gram: { en: 'gram', hi: 'चना', mr: 'हरभरा', te: 'శనగ', ta: 'கடலை' },
};

const COMMODITY_RULES: Array<[string, RegExp]> = [
  ['soybean', /soy|सोयाबीन|सोया|சோயா|సోయా/i],
  ['onion', /onion|कांद्|कांदा|வெங்காய|ఉల్లి/i],
  ['cotton', /cotton|कापूस|कपास|कापस|பருத்தி|పత్తి/i],
  ['paddy', /paddy|\brice\b|धान|भात|நெல்|వరి/i],
  ['wheat', /wheat|गेहूं|गेहूँ|गहू|கோதுமை|గోధుమ/i],
  ['groundnut', /groundnut|मूंगफली|मूँगफली|शेंगदाणा|நிலக்கடலை|వేరుశనగ/i],
  ['turmeric', /turmeric|हल्दी|हळद|மஞ்சள்|పసుపు/i],
  ['chilli', /\bchil+i\b|chili|मिर्च|मिरची|மிளகாய்|మిర్చి/i],
  ['gram', /\bgram\b|चना|हरभरा/i],
];

export function detectCommodity(text: string): string | null {
  return COMMODITY_RULES.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

export interface TargetDef {
  key: string;
  pattern: RegExp;
  label: Tri;
}

export const TARGETS: TargetDef[] = [
  { key: 'rust', pattern: /rust|गेरुआ|गेरुवा|भूरे पाउडर|துரு|తుప్పు/i, label: { en: 'rust', hi: 'गेरुआ (rust)', mr: 'तांबेरा (rust)' } },
  { key: 'pink bollworm', pattern: /bollworm|गुलाबी|gulabi|గులాబీ|बोंड/i, label: { en: 'pink bollworm', hi: 'गुलाबी सुंडी (pink bollworm)', mr: 'गुलाबी बोंड अळी (pink bollworm)' } },
  { key: 'girdle beetle', pattern: /girdle|गर्डल/i, label: { en: 'girdle beetle', hi: 'गर्डल बीटल', mr: 'गर्डल बीटल' } },
  { key: 'planthopper', pattern: /planthopper|पुकैयान|புகையான்|फुदका/i, label: { en: 'brown planthopper', hi: 'भूरा फुदका (planthopper)', mr: 'तपकिरी फुलकिडे (planthopper)' } },
  { key: 'thrips', pattern: /thrips|थ्रिप्स|थ्रिप/i, label: { en: 'thrips', hi: 'थ्रिप्स', mr: 'थ्रिप्स' } },
  { key: 'whitefly', pattern: /whitefly|सफेद मक्खी|सफ़ेद मक्खी|வெள்ளை ஈ/i, label: { en: 'whitefly', hi: 'सफेद मक्खी', mr: 'पांढरी माशी' } },
  { key: 'stem fly', pattern: /stem fly|तना मक्खी/i, label: { en: 'stem fly', hi: 'तना मक्खी', mr: 'खोड माशी' } },
  { key: 'blast', pattern: /blast|झुलसा|குலை/i, label: { en: 'blast', hi: 'झुलसा (blast)', mr: 'करपा (blast)' } },
];

export function detectTarget(text: string): TargetDef | null {
  return TARGETS.find((target) => target.pattern.test(text)) ?? null;
}

const PLACE_ALIASES: Record<string, string[]> = {
  lasalgaon: ['लासलगाव', 'लासलगांव'],
  niphad: ['निफाड'],
  sanwer: ['सनावद', 'सनवेर'],
  indore: ['इंदौर', 'इंदूर', 'इंदोर'],
  ujjain: ['उज्जैन'],
  warangal: ['वरंगल', 'వరంగల్'],
  thanjavur: ['तंजावूर', 'तंजावुर', 'தஞ்சாவூர்', 'తంజావూరు'],
  erode: ['ईरोड', 'ஈரோடு', 'ఈరోడ్'],
  nashik: ['नाशिक', 'నాశిక్'],
  jalgaon: ['जलगाव'],
  nalgonda: ['नलगोंडा', 'నల్గొండ'],
};

/** Returns a lowercase English place name for an English or Indic mention. */
export function detectPlace(text: string): string | null {
  const lower = text.toLowerCase();
  for (const [name, aliases] of Object.entries(PLACE_ALIASES)) {
    if (lower.includes(name) || aliases.some((alias) => text.includes(alias))) return name;
  }
  return null;
}

export const ITEM_TERMS = [
  { key: 'dap', query: /\bdap\b|डीएपी/i, item: /dap/i },
  { key: 'urea', query: /urea|यूरिया/i, item: /urea/i },
  { key: 'seed', query: /seed|बियाण|बीज|விதை|విత్తన/i, item: /seed/i },
  { key: 'pheromone', query: /pheromone|फेरोमोन|ఫెరోమోన్|ट्रैप|ట్రాప్|trap/i, item: /pheromone|trap/i },
  { key: 'onion', query: /onion|कांद्|कांदा|வெங்காய|ఉల్లి/i, item: /onion/i },
  { key: 'soybean', query: /soy|सोयाबीन|सोया/i, item: /soy/i },
  { key: 'cotton', query: /cotton|कपास|कापूस/i, item: /cotton/i },
];

export function itemTermsIn(text: string) {
  return ITEM_TERMS.filter((term) => term.query.test(text));
}

export const SPRAY_RE = /छिड़काव|फवारणी|फवार|spray|दवा|दवाई|dawa|पिचकारी|पिचिकारी|స్ప్రే|పిచికారీ|தெளி/i;
export const TOMORROW_RE = /tomorrow|कल|kal\b|उद्या|நாளை|రేపు/i;
export const MSP_RE = /procure|procurement|खरीद|खरेदी|msp|कोऑप|కొనుగోలు|கொள்முதல்/i;
export const SPECULATION_RE = /अगले महीने|next month|पक्का|पक्की|पक्के|surely|definitely|will (rise|go up|increase)|बढ़ेगा|बढ़ेगी|guarantee|ఖచ్చితంగా|நிச்சயமாக/i;
export const COLD_RE = /शीतगृह|शीत|कोल्ड|cold|storage|गोदाम|जागा|ठेव|quintal|क्विंटल|\bbook|बुक|space|निफाड|लासलगाव|lasalgaon|niphad/i;
export const BOOK_RE = /\bbook|बुक/i;
export const DEPOT_RE = /डिपो|depot|स्टॉक|stock|उपलब्ध|available|urea|यूरिया|\bdap\b|डीएपी|ఉందా|இருக்கா/i;
export const ORDER_RE = /ऑर्डर|आर्डर|order|ఆర్డర్|ஆர்டர்|स्थिति|status|delivered/i;
export const INTEREST_RE = /interest|ब्याज|व्याज|due date|before the due|समय से पहले|पहले भर|पहले चुका/i;
export const INSURANCE_RE = /बीमा|विम|insurance|claim|क्लेम|दावा|दाव्या|காப்பீ|బీమా/i;
export const LEDGER_RE = /खाते|खाता|बैलेंस|balance|ledger|पैसा|पैसे|பணம்|బ్యాలెన్స్/i;
export const DEDUCTION_RE = /कट|deduct|कापल|कापले|debit/i;
export const STATUS_RE = /स्थिति|status|कब|कधी|స్థితి|when/i;
export const SELL_RE = /विकू|विक्री|बेच|sell|विकाव|विका/i;
export const STORE_RE = /ठेव|store|storage|शीतगृह|cold/i;
export const FIRST_PERSON_RE = /\b(i|my|me|mera|meri|mere|main)\b|मेरा|मेरी|मेरे|मुझे|मैं|माझ|నా|என்|எனது|எனக்கு/i;

const CROP_RE = /बीमारी|रोग|पत्ती|पत्तिय|सुंडी|sundi|कीड़|कीट|पुकैयान|pest|disease|rust|गेरुआ|गेरुवा|bollworm|बोंड|blight|thrips|planthopper|spots?|leaf|leaves|छिड़काव|फवारणी|फवार|स्प्रे|spray|दवा|दवाई|dawa|dose|डोज|मात्रा|pesticide|weedicide|fungicide|insecticide|herbicide|\bmix\b|मिक्स|\btank\b|chemical|पिचकारी|పురుగు|తెగులు|పిచికారీ|மருந்து|துரு|நோய்|புகையான்|தெளி|फोटो|photo|\bml\b|गुलाबी|मारू|डालें|लक्षण/i;
const SCHEME_RE = /सब्सिडी|सबसिडी|अनुदान|subsid|ड्रिप|ठिबक|drip|sprinkler|स्प्रिंकलर|सिंचाई|योजना|scheme|circular|परिपत्र|సబ్సిడీ|డ్రిప్|దరఖాస్తు|மானியம்/i;
const SUPPLY_RE = /ऑर्डर|आर्डर|order|डिपो|depot|स्टॉक|stock|urea|यूरिया|\bdap\b|डीएपी|बियाण|बीज|seed|deliver|dispatch|शीतगृह|कोल्ड|cold|storage|गोदाम|ठेव|जागा|\bbook|बुक|quintal|क्विंटल|space|आया|आएगा|आ जाएगा|कब तक|ఆర్డర్|ஆர்டர்|ఫెరోమోన్|pheromone|फेरोमोन|ఉందా|இருக்கா|उपलब्ध|available|निफाड|शीत|कुठपर्यंत|ट्रैप|trap/i;
const FINANCE_RE = /लोन|लोण|कर्ज|loan|किस्त|\bemi\b|बाकी|overdue|ओवरड्यू|खाता|खाते|balance|ledger|पैसा|पैसे|kcc|केसीसी|interest|ब्याज|बीमा|विम|insurance|claim|क्लेम|दावा|दाव्या|रुण|ఋణం|రుణం|கடன்|లోన్|காப்பீ|waive|waiver|माफ|reschedul|रीशेड्यूल|साहूकार|सोसाइटी|कट गए|कटे|deduct/i;
const MARKET_RE = /भाव|दर(?!ख)|मंडी|मंडि|बाज़ार|बाजार|price|\brate\b|bhav|mandi|market|\bsell\b|विकू|विक्री|बेच|\bsale\b|msp|ధర|విలువ|మార్కెట్|விலை|சந்தை|procure|procurement|खरीद|खरेदी|कोऑप/i;
const WEATHER_RE = /बारिश|बरसात|बरसेगी|पाऊस|पाउस|\brain|मौसम|weather|हवा|वारा|వర్షం|மழை|\bwind\b/i;

const DOMAIN_RULES: Array<[EscalationDomain, RegExp]> = [
  ['crop_health', CROP_RE],
  ['schemes', SCHEME_RE],
  ['supply_chain', SUPPLY_RE],
  ['finance', FINANCE_RE],
  ['market', MARKET_RE],
  ['weather', WEATHER_RE],
];

/** Rules run in priority order: crop and scheme terms beat generic money words. */
export function classifyDomain(text: string): EscalationDomain | null {
  return DOMAIN_RULES.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

export function acresFromText(text: string): number | null {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(?:acres?|एकड़|एकर|एकरां|ఎకరాల|ఎకరం|ஏக்கர்)/i);
  return match ? Number(match[1]) : null;
}

export function quantityFromText(text: string): number | null {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(?:quintals?|क्विंटल|q\b)/i);
  return match ? Number(match[1]) : null;
}

export function requestedDose(text: string): { value: number; unit: 'ml' | 'g' } | null {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(ml\b|मिली|g\b|gm\b|ग्राम)/i);
  if (!match) return null;
  return { value: Number(match[1]), unit: /ml|मिली/i.test(match[2]) ? 'ml' : 'g' };
}

/** Farmer IDs and full names mentioned in the question. */
export function findFarmerMentions(text: string): string[] {
  const ids = [...text.matchAll(/\bF\d{4}\b/gi)].map((match) => match[0].toUpperCase());
  const lower = text.toLowerCase();
  for (const farmer of tables().farmers) {
    if (lower.includes(farmer.name.toLowerCase())) ids.push(farmer.farmer_id);
  }
  return [...new Set(ids)];
}

export function isDomain(value: Domain): value is EscalationDomain {
  return value !== 'none';
}
