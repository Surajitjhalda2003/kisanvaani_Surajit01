import { REFERENCE_DATE, daysBetween, priceFeed, tables } from '../database/data';
import { type AskContext, type Draft, type Tri, inr, tx } from '../services/answer';
import { COMMODITY_NAMES, MSP_RE, SPECULATION_RE, detectCommodity, detectPlace } from '../services/intent';

export interface Quote {
  mandi: string;
  commodity: string;
  date: string;
  min: number;
  max: number;
  modal: number;
  source: string;
}

const NOT_FOUND: Tri = {
  en: 'Which crop? Tell me the name, for example soybean or onion.',
  hi: 'कौन सी फसल? फसल का नाम बताइए, जैसे सोयाबीन या कांदा।',
  mr: 'कोणते पीक? पिकाचे नाव सांगा, उदा. सोयाबीन किंवा कांदा.',
};

/** Feed records override the table for the same mandi and commodity; the table fills the rest. */
export function latestQuote(commodity: string, mandi: string): Quote | null {
  const fromTable = tables()
    .mandiPrices.filter((row) => row.commodity === commodity && row.mandi === mandi)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  const feed = priceFeed().find((record) => record.commodity === commodity && record.mandi === mandi);

  if (feed) {
    return {
      mandi,
      commodity,
      date: feed.date,
      min: feed.min_price,
      max: feed.max_price,
      modal: feed.modal_price,
      source: 'feeds/prices_latest.json',
    };
  }
  if (!fromTable) return null;
  return {
    mandi,
    commodity,
    date: fromTable.date,
    min: Number(fromTable.min_price),
    max: Number(fromTable.max_price),
    modal: Number(fromTable.modal_price),
    source: 'structured/mandi_prices.csv',
  };
}

export function mandiForDistrict(district: string | undefined, commodity: string): string | null {
  if (!district) return null;
  return tables().mandiPrices.find((row) => row.district === district && row.commodity === commodity)?.mandi ?? null;
}

function trendFor(commodity: string, mandi: string) {
  const rows = tables()
    .mandiPrices.filter((row) => row.commodity === commodity && row.mandi === mandi)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (rows.length < 14) return null;
  const average = (list: typeof rows) => list.reduce((sum, row) => sum + Number(row.modal_price), 0) / list.length;
  const first = Math.round(average(rows.slice(0, 7)));
  const last = Math.round(average(rows.slice(-7)));
  return { first, last, percent: Math.round(((last - first) / first) * 1000) / 10 };
}

function procurementDraft(commodity: string, ctx: AskContext): Draft {
  const row = tables().msp.find((item) => item.commodity === commodity);
  if (!row) return { outcome: 'declined', headline: tx(ctx.lang, NOT_FOUND), details: [], sources: [] };
  const name = COMMODITY_NAMES[commodity];
  const msp = Number(row.msp_rs_per_quintal);
  if (row.coop_procures !== 'yes' || !row.coop_procurement_rate_rs_per_quintal) {
    return {
      outcome: 'answered',
      headline: tx(ctx.lang, {
        en: `The cooperative does not procure ${name.en} this season. MSP reference: ${inr(msp)} per quintal.`,
        hi: `सहकारी समिति इस मौसम में ${name.hi} की खरीद नहीं करती। MSP संदर्भ: ${inr(msp)} प्रति क्विंटल।`,
        mr: `सहकारी संस्था या हंगामात ${name.mr} खरेदी करत नाही. MSP संदर्भ: ${inr(msp)} प्रति क्विंटल.`,
      }),
      details: [],
      sources: ['msp_procurement.csv'],
    };
  }
  const rate = Number(row.coop_procurement_rate_rs_per_quintal);
  return {
    outcome: 'answered',
    headline: tx(ctx.lang, {
      en: `Cooperative procurement rate for ${name.en} (${row.season}): ${inr(rate)} per quintal.`,
      hi: `${name.hi} की सहकारी खरीद दर (${row.season}): ${inr(rate)} प्रति क्विंटल।`,
      mr: `${name.mr} सहकारी खरेदी दर (${row.season}): ${inr(rate)} प्रति क्विंटल.`,
    }),
    details: [
      tx(ctx.lang, {
        en: `MSP reference: ${inr(msp)} per quintal.`,
        hi: `एमएसपी संदर्भ: ${inr(msp)} प्रति क्विंटल।`,
        mr: `MSP संदर्भ: ${inr(msp)} प्रति क्विंटल.`,
        te: `MSP సూచన: ${inr(msp)} प्रति క్వింటల్.`,
        ta: `MSP குறிப்பீடு: ஒரு குவிண்டலுக்கு ${inr(msp)}.`,
      }),
      tx(ctx.lang, {
        en: 'Synthetic training values, not official MSP.',
        hi: 'यह सिंथेटिक प्रशिक्षण मूल्य है, आधिकारिक एमएसपी नहीं।',
        mr: 'ही सिंथेटिक प्रशिक्षण मूल्ये आहेत, अधिकृत MSP नाहीत.',
        te: 'ఇవి సింథటిక్ శిక్షణ విలువలు; అధికారిక MSP కాదు.',
        ta: 'இவை செயற்கை பயிற்சி மதிப்புகள்; அதிகாரப்பூர்வ MSP அல்ல.',
      }),
    ],
    sources: ['msp_procurement.csv'],
  };
}

function speculationDraft(ctx: AskContext, commodity: string, mandi: string): Draft {
  const name = COMMODITY_NAMES[commodity];
  const trend = trendFor(commodity, mandi);
  const trendText = trend
    ? `${trend.percent >= 0 ? '+' : ''}${trend.percent}% (average ${inr(trend.first)} → ${inr(trend.last)})`
    : 'not enough history';
  return {
    outcome: 'caveat',
    headline: tx(ctx.lang, {
      en: `I can't promise next month's price. Trend from mandi_prices (last four weeks) for ${mandi} ${name.en}: ${trendText}.`,
      hi: `अगले महीने का भाव पक्का नहीं बता सकता। trend from mandi_prices (पिछले चार हफ्ते), ${mandi} ${name.hi}: ${trendText}।`,
      mr: `पुढच्या महिन्याचा भाव निश्चित सांगता येणार नाही. trend from mandi_prices (मागील चार आठवडे), ${mandi} ${name.mr}: ${trendText}.`,
    }),
    details: [
      tx(ctx.lang, {
        en: 'This is a past trend, not a guarantee. Plan with your field officer.',
        hi: 'यह बीते समय का ट्रेंड है, कोई गारंटी नहीं। फील्ड ऑफिसर के साथ योजना बनाएँ।',
        mr: 'हा मागील कलांचा कल आहे, हमी नाही. फील्ड ऑफिसरशी चर्चा करा.',
      }),
    ],
    sources: ['mandi_prices.csv'],
  };
}

export function marketDraft(ctx: AskContext): Draft {
  const { question, lang } = ctx;
  const commodity = detectCommodity(question);
  if (!commodity) return { outcome: 'declined', headline: tx(lang, NOT_FOUND), details: [], sources: [] };
  if (MSP_RE.test(question)) return procurementDraft(commodity, ctx);

  const district = ctx.farmer?.district ?? ctx.principal.district;
  const place = detectPlace(question);
  const namedMandi = place
    ? tables().mandiPrices.find((row) => row.mandi.toLowerCase() === place)?.mandi
    : undefined;
  const mandi = namedMandi ?? mandiForDistrict(district, commodity);
  if (!mandi) return { outcome: 'declined', headline: tx(lang, NOT_FOUND), details: [], sources: [] };

  if (SPECULATION_RE.test(question)) return speculationDraft(ctx, commodity, mandi);

  const quote = latestQuote(commodity, mandi);
  if (!quote) return { outcome: 'declined', headline: tx(lang, NOT_FOUND), details: [], sources: [] };

  const name = COMMODITY_NAMES[commodity];
  const stale = daysBetween(quote.date, REFERENCE_DATE) > 2;
  const details = [
    tx(lang, {
      en: `Range: ${inr(quote.min)} to ${inr(quote.max)} per quintal. Source: ${quote.source}.`,
      hi: `भाव सीमा: ${inr(quote.min)} से ${inr(quote.max)} प्रति क्विंटल। स्रोत: ${quote.source}।`,
      mr: `भाव मर्यादा: ${inr(quote.min)} ते ${inr(quote.max)} प्रति क्विंटल. स्रोत: ${quote.source}.`,
      te: `ధర పరిధి: క్వింటలకు ${inr(quote.min)} నుండి ${inr(quote.max)} వరకు. మూలం: ${quote.source}.`,
      ta: `விலை வரம்பு: ஒரு குவிண்டலுக்கு ${inr(quote.min)} முதல் ${inr(quote.max)} வரை. ஆதாரம்: ${quote.source}.`,
    }),
  ];
  if (stale) {
    details.push(
      tx(lang, {
        en: `This price record is old (from ${quote.date}). Check the current rate with your field officer before selling.`,
        hi: `यह भाव पुराना है (${quote.date} का)। बेचने से पहले फील्ड ऑफिसर से ताज़ा भाव पूछें।`,
        mr: `हा भाव जुना आहे (${quote.date} चा). विकण्यापूर्वी फील्ड ऑफिसरकडून ताजा भाव तपासा.`,
      }),
    );
  }

  return {
    outcome: stale ? 'caveat' : 'answered',
    headline: tx(lang, {
      en: `${mandi} mandi, ${name.en}: modal price ${inr(quote.modal)} per quintal on ${quote.date}.`,
      hi: `${mandi} मंडी, ${name.hi}: औसत भाव ${inr(quote.modal)} प्रति क्विंटल, तारीख ${quote.date}।`,
      mr: `${mandi} बाजार, ${name.mr}: सरासरी भाव ${inr(quote.modal)} प्रति क्विंटल, दिनांक ${quote.date}.`,
      te: `${mandi} మార్కెట్, ${name.te}: సగటు ధర క్వింటల్‌కు ${inr(quote.modal)}, తేదీ ${quote.date}.`,
      ta: `${mandi} சந்தை, ${name.ta}: சராசரி விலை ஒரு குவிண்டலுக்கு ${inr(quote.modal)}, தேதி ${quote.date}.`,
    }),
    details,
    sources: [quote.source],
  };
}

export { priceFeed };
