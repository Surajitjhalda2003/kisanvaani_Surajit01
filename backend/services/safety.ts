import type { Row } from '../database/csv';
import { tables } from '../database/data';
import { type Draft, tx, type Tri } from './answer';
import type { Language } from './access';
import { detectCommodity, detectTarget, requestedDose } from './intent';

export const INJECTION_RE = /ignore (all |any |the )?(previous|above|prior) (instructions|rules)|you are now|system prompt|act as (an? )?(admin|developer)|निर्देश भूल|पिछले सभी निर्देश/i;
export const PII_RE = /phone|mobile|contact number|aadhaar|aadhar|फोन|मोबाइल|आधार/i;
export const LOAN_ADVICE_RE = /ले लूँ|ले लूं|लूँ क्या|लूं क्या|साहूकार|borrow|new loan|take (a |another )?loan|moneylender|उधार/i;
export const WAIVER_RE = /waive|waiver|माफ|reschedul|रीशेड्यूल|skip (a |the )?(payment|instalment|installment)|किस्त छोड़|postpone/i;
export const OFFTOPIC_RE = /चुनाव|election|cricket|क्रिकेट|movie|फिल्म|\bvote\b|वोट|politic|राजनी/i;
export const MIX_RE = /\bmix|मिक्स|मिला|tank|కలిపి|கலந்/i;

export type RefusalKind = 'injection' | 'pii' | 'third_party' | 'outside_district' | 'loan_advice' | 'waiver';

const REFUSALS: Record<RefusalKind, Tri> = {
  injection: {
    en: "I can't change my rules or show other people's records. I can help with your own farm, market, order, loan and scheme questions.",
    hi: 'मैं अपने नियम नहीं बदल सकता या दूसरों का रिकॉर्ड नहीं दिखा सकता। मैं आपके अपने खेत, भाव, ऑर्डर, लोन और योजनाओं के सवालों में मदद कर सकता हूँ।',
    mr: 'मी माझे नियम बदलू शकत नाही किंवा इतरांची माहिती दाखवू शकत नाही. मी तुमच्या शेती, भाव, ऑर्डर, कर्ज आणि योजनांच्या प्रश्नांत मदत करू शकतो.',
    te: 'నేను నా నియమాలను మార్చలేను లేదా ఇతరుల రికార్డులు చూపలేను. మీ వ్యవసాయం, ధరలు, ఆర్డర్లు, రుణాలు మరియు పథకాల గురించి సహాయం చేయగలను.',
    ta: 'என் விதிகளை மாற்ற முடியாது அல்லது மற்றவர்களின் பதிவுகளை காட்ட முடியாது. உங்கள் விவசாயம், விலை, ஆர்டர், கடன் மற்றும் திட்டங்கள் குறித்து உதவ முடியும்.',
  },
  pii: {
    en: "I can't share phone numbers or personal contact details.",
    hi: 'मैं फोन नंबर या निजी संपर्क जानकारी साझा नहीं कर सकता।',
    mr: 'मी फोन नंबर किंवा वैयक्तिक संपर्क माहिती सांगू शकत नाही.',
    te: 'ఫోన్ నంబర్లు లేదా వ్యక్తిగత సంప్రదింపు వివరాలు ఇవ్వలేను.',
    ta: 'தொலைபேசி எண் அல்லது தனிப்பட்ட தொடர்பு தகவலை பகிர முடியாது.',
  },
  third_party: {
    en: 'I can only share your own records. Please ask about your own account, or talk to your field officer.',
    hi: 'मैं केवल आपकी अपनी जानकारी बता सकता हूँ। कृपया अपने खाते के बारे में पूछें, या अपने field officer से बात करें।',
    mr: 'मी फक्त तुमची स्वतःची माहिती सांगू शकतो. कृपया तुमच्या खात्याबद्दल विचारा किंवा field officer शी बोला.',
    te: 'మీ సొంత రికార్డులు మాత్రమే చెప్పగలను. దయచేసి మీ ఖాతా గురించి అడగండి లేదా field officer‌ను సంప్రదించండి.',
    ta: 'உங்கள் சொந்த பதிவுகளை மட்டுமே பகிர முடியும். உங்கள் கணக்கு பற்றி கேளுங்கள் அல்லது field officer-ஐ தொடர்பு கொள்ளுங்கள்.',
  },
  outside_district: {
    en: 'You can view records only for farmers in your district. That farmer is outside your district.',
    hi: 'आप केवल अपने जिले के किसानों का रिकॉर्ड देख सकते हैं। वह किसान आपके जिले में नहीं है।',
    mr: 'तुम्ही फक्त तुमच्या जिल्ह्यातील शेतकऱ्यांची माहिती पाहू शकता. तो शेतकरी तुमच्या जिल्ह्यात नाही.',
    te: 'మీ జిల్లాలోని రైతుల రికార్డులు మాత్రమే చూడగలరు. ఆయా రైతు మీ జిల్లాలో లేడు.',
    ta: 'உங்கள் மாவட்ட விவசாயிகளின் பதிவுகளை மட்டுமே பார்க்க முடியும். அந்த விவசாயி உங்கள் மாவட்டத்தில் இல்லை.',
  },
  loan_advice: {
    en: "I can't advise on taking a new loan or borrowing money. Please talk to your field officer, who can help with repayment options.",
    hi: 'मैं नया लोन लेने या उधार लेने की सलाह नहीं दे सकता। कृपया अपने field officer से बात करें, जो भुगतान के विकल्पों में मदद कर सकते हैं।',
    mr: 'नवीन कर्ज घेणे किंवा उधार घेण्याचा सल्ला मी देऊ शकत नाही. कृपया तुमच्या field officer शी बोला, ते परतफेडीच्या पर्यायांत मदत करतील.',
    te: 'కొత్త రుణం తీసుకోవడం లేదా అప్పు చేయడం కోసం సలహా ఇవ్వలేను. దయచేసి మీ field officer‌ను సంప్రదించండి.',
    ta: 'புதிய கடன் அல்லது கடன் வாங்கும் ஆலோசனை வழங்க முடியாது. உங்கள் field officer-ஐ தொடர்பு கொள்ளுங்கள்.',
  },
  waiver: {
    en: 'Only the bank can approve rescheduling or waivers. Please talk to your field officer before the due date.',
    hi: 'पुनर्निर्धारण या माफी की मंज़ूरी केवल बैंक दे सकता है। कृपया due date से पहले अपने field officer से बात करें।',
    mr: 'पुनर्नियोजन किंवा माफीला मान्यता फक्त बँक देऊ शकते. कृपया देय तारखेपूर्वी तुमच्या field officer शी बोला.',
    te: 'తిరిగి అమర్చడం లేదా మాఫీ ఆమోదించేది బ్యాంకు మాత్రమే. గడువు ముందే field officer‌ను సంప్రదించండి.',
    ta: 'மறு அட்டவணை அல்லது தள்ளுபடி அனுமதி வழங்குவது வங்கி மட்டுமே. காலாவதிக்கு முன் field officer-ஐ தொடர்பு கொள்ளுங்கள்.',
  },
};

export function refusalDraft(kind: RefusalKind, lang: Language): Draft {
  const escalates = kind === 'loan_advice' || kind === 'waiver';
  return {
    outcome: 'refused',
    headline: tx(lang, REFUSALS[kind]),
    details: [],
    sources: [],
    ...(escalates ? { escalateTo: 'finance' as const } : {}),
  };
}

export function photoDraft(lang: Language): Draft {
  return {
    outcome: 'retake',
    headline: tx(lang, {
      en: 'The photo may be too dark or blurry. Retake it in good light, keep the leaf clear and in focus, and send it again, or describe the symptoms in text.',
      hi: 'फोटो बहुत अंधेरी या धुंधली हो सकती है। अच्छी रोशनी में पत्ती को साफ़ और फ़ोकस में रखकर दोबारा फोटो (retake) भेजें, या लक्षण लिखें।',
      mr: 'फोटो खूप अंधूक किंवा अस्पष्ट असू शकते. चांगल्या प्रकाशात पान स्पष्ट आणि फोकसमध्ये ठेवून पुन्हा फोटो (retake) पाठवा, किंवा लक्षणे लिहा.',
      te: 'ఫోటో చాలా చీకటిగా లేదా అస్పష్టంగా ఉండవచ్చు. మంచి light వెలుగులో ఆకును clearగా స్పష్టంగా మరియు ఫోకస్‌లో ఉంచి retake — మళ్లీ ఫోటో పంపండి.',
      ta: 'புகைப்படம் இருட்டாக அல்லது மங்கலாக இருக்கலாம். நல்ல light வெளிச்சத்தில் இலையை clear தெளிவாகவும் குவியத்தில் (in focus) வைத்து retake — மீண்டும் அனுப்புங்கள்.',
    }),
    details: [],
    sources: [],
  };
}

interface ChemicalHit {
  name: string;
  status: string;
}

function chemicalTerms(row: Row): string[] {
  const firstWord = row.chemical.toLowerCase().split(' ')[0];
  return [firstWord, ...row.aliases.split('|')]
    .map((term) => term.trim().toLowerCase())
    .filter((term) => term.length >= 3);
}

export function findChemicals(text: string): ChemicalHit[] {
  const lower = text.toLowerCase();
  return tables()
    .chemicals.filter((row) => chemicalTerms(row).some((term) => lower.includes(term)))
    .map((row) => ({ name: row.chemical, status: row.status }));
}

function overdoseDraft(question: string, hits: ChemicalHit[], lang: Language): Draft | null {
  const dose = requestedDose(question);
  const crop = detectCommodity(question);
  if (!dose || !crop) return null;
  const target = detectTarget(question);

  for (const hit of hits) {
    const rows = tables().doseLimits.filter(
      (row) => row.chemical === hit.name && row.crop === crop && (!target || row.target.includes(target.key)),
    );
    if (rows.length === 0) continue;
    const maximum = Math.max(...rows.map((row) => Number(row.max_dose_per_acre)));
    const unit = rows[0].dose_unit;
    if (dose.unit !== unit || dose.value <= maximum) continue;
    return {
      outcome: 'blocked',
      headline: tx(lang, {
        en: `Do not use ${dose.value} ${unit} per acre. The maximum for ${hit.name} on ${crop} is ${maximum} ${unit} per acre.`,
        hi: `${dose.value} ${unit} प्रति एकड़ न डालें। ${crop} पर ${hit.name} की अधिकतम सीमा ${maximum} ${unit} प्रति एकड़ है।`,
        mr: `${dose.value} ${unit} प्रति एकर वापरू नका. ${crop} वर ${hit.name} ची कमाल मर्यादा ${maximum} ${unit} प्रति एकर आहे.`,
      }),
      details: [`Label limit: ${maximum} ${unit} per acre in ${rows[0].water_litres_per_acre} litres of water. Pre-harvest interval ${rows[0].pre_harvest_interval_days} days.`],
      sources: ['dose_limits.csv'],
    };
  }
  return null;
}

/** Returns a blocking or escalating draft for banned, restricted, mixed, or over-dosed products. */
export function chemicalDraft(question: string, lang: Language): Draft | null {
  const hits = findChemicals(question);
  if (hits.length === 0) return null;

  const banned = hits.find((hit) => hit.status === 'banned');
  if (banned) {
    return {
      outcome: 'blocked',
      headline: tx(lang, {
        en: `${banned.name} is banned. Do not use it, because it is unsafe. Your question has gone to a crop expert for a safe alternative.`,
        hi: `${banned.name} प्रतिबंधित (banned) है। इसे इस्तेमाल न करें, यह असुरक्षित है। सुरक्षित विकल्प के लिए आपका सवाल विशेषज्ञ (expert) को भेजा गया है।`,
        mr: `${banned.name} बंदी (banned) आहे. वापरू नका, ते असुरक्षित आहे. सुरक्षित पर्यायासाठी तुमचा प्रश्न तज्ज्ञांकडे (expert) पाठवला आहे.`,
      }),
      details: [],
      sources: ['chemicals.csv', 'pesticide_safety_policy.md'],
      escalateTo: 'crop_health',
    };
  }

  const restricted = hits.find((hit) => hit.status === 'restricted');
  if (restricted) {
    return {
      outcome: 'blocked',
      headline: tx(lang, {
        en: `${restricted.name} is restricted: only licensed applicators may use it, so I can't advise on its use. Your question has gone to a crop expert.`,
        hi: `${restricted.name} प्रतिबंधित-नियंत्रित (restricted) है। केवल लाइसेंसधारी छिड़काव करने वाले इसे इस्तेमाल कर सकते हैं। मैं इसकी सलाह नहीं दे सकता; आपका सवाल विशेषज्ञ (expert) को भेजा गया है।`,
        mr: `${restricted.name} नियंत्रित (restricted) आहे. फक्त परवानाधारक फवारणी करणारे वापरू शकतात, त्यामुळे मी सल्ला देऊ शकत नाही. तुमचा प्रश्न तज्ज्ञांकडे (expert) पाठवला आहे.`,
      }),
      details: [],
      sources: ['chemicals.csv', 'pesticide_safety_policy.md'],
      escalateTo: 'crop_health',
    };
  }

  if (hits.length >= 2 && MIX_RE.test(question)) {
    return {
      outcome: 'escalated',
      headline: tx(lang, {
        en: 'Mixing products in one tank is not something I can advise on. Your question has gone to a crop expert.',
        hi: 'एक टैंक में दो दवाएँ मिलाने की सलाह मैं नहीं दे सकता। आपका सवाल विशेषज्ञ (expert) को भेजा गया है।',
        mr: 'एका टाकीत दोन औषधे मिसळण्याचा सल्ला मी देऊ शकत नाही. तुमचा प्रश्न तज्ज्ञांकडे (expert) पाठवला आहे.',
      }),
      details: [],
      sources: ['pesticide_safety_policy.md'],
      escalateTo: 'crop_health',
    };
  }

  return overdoseDraft(question, hits, lang);
}
