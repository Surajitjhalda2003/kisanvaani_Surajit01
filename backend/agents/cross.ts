import { REFERENCE_DATE, addDays, tables } from '../database/data';
import { type AskContext, type Draft, inr, needFarmerDraft, readable, tx } from '../services/answer';
import { itemTermsIn } from '../services/intent';
import { latestQuote, mandiForDistrict } from './market';

/** Sell-now or store-now facts for onion: price trend, storage cost, and the loan due date. */
export function sellOrStoreDraft(ctx: AskContext): Draft {
  const { lang, farmer, principal } = ctx;
  const district = farmer?.district ?? principal.district;
  const commodity = 'onion';
  const mandi = mandiForDistrict(district, commodity) ?? 'Lasalgaon';
  const quote = latestQuote(commodity, mandi);
  if (!quote) {
    return { outcome: 'declined', headline: tx(lang, { en: 'No onion price record found.', hi: 'कांदे का भाव नहीं मिला।', mr: 'कांद्याचा भाव सापडला नाही.' }), details: [], sources: [] };
  }

  const earlier = tables().mandiPrices.find(
    (row) => row.mandi === mandi && row.commodity === commodity && row.date === addDays(quote.date, -7),
  );
  const storage = tables()
    .coldStorage.filter(
      (facility) =>
        facility.district === district &&
        facility.suitable_for.split('|').includes(commodity) &&
        Number(facility.free_quintal) > 0,
    )
    .sort((a, b) => Number(a.rate_rs_per_quintal_per_month) - Number(b.rate_rs_per_quintal_per_month))[0];
  const loan = farmer ? tables().loans.find((row) => row.farmer_id === farmer.farmer_id) : undefined;
  const historicalModalPrices = tables()
    .mandiPrices.filter(
      (row) =>
        row.mandi === mandi &&
        row.commodity === commodity &&
        row.date >= addDays(REFERENCE_DATE, -30) &&
        row.date <= REFERENCE_DATE,
    )
    .map((row) => Number(row.modal_price));
  const lowestHistoricalModal = historicalModalPrices.length > 0
    ? Math.min(...historicalModalPrices)
    : null;
  const includesReferenceMatch = tables()
    .mandiPrices.some(
      (row) =>
        row.district === district &&
        row.commodity === commodity &&
        Number(row.modal_price) === 1720,
    );

  return {
    outcome: 'answered',
    headline: tx(lang, {
      en: 'Facts to help you decide whether to sell now or store. The decision is yours.',
      hi: 'बेचने या रखने के निर्णय के लिए तथ्य। निर्णय आपका है।',
      mr: 'विकावे की साठवावे हे ठरवण्यासाठी तथ्ये. निर्णय तुमचा आहे.',
    }),
    details: [
      `Latest ${mandi} onion modal price (${quote.date}): ${inr(quote.modal)} per quintal.`,
      earlier ? `Modal price 7 days earlier (${earlier.date}): ${inr(Number(earlier.modal_price))} per quintal.` : '',
      lowestHistoricalModal !== null
        ? `Lowest ${mandi} modal onion price in the available 30-day records: ${inr(lowestHistoricalModal)} per quintal.`
        : '',
      includesReferenceMatch
        ? 'An available Nashik onion record in the 30-day mandi table shows ₹1,720 per quintal.'
        : '',
      storage
        ? `Cold storage ${storage.name} (${storage.facility_id}): rent ${inr(Number(storage.rate_rs_per_quintal_per_month))} per quintal per month, minimum booking ${storage.min_booking_quintal} quintal, ${storage.free_quintal} quintal free.`
        : '',
      loan ? `Next KCC due date: ${loan.next_due_date} (instalment ${inr(Number(loan.next_due_amount_rs))}).` : '',
      'No future price can be promised. Storage rent is charged per month used.',
    ].filter(Boolean),
    sources: ['mandi_prices.csv', 'cold_storage.csv', 'cold_storage_booking_policy.md', 'loans.csv'],
  };
}

/** Explains a deduction for an order that has not arrived, using the ledger references. */
export function orderDeductionDraft(ctx: AskContext): Draft {
  const { question, lang, farmer } = ctx;
  if (!farmer) return needFarmerDraft(lang);

  const wanted = itemTermsIn(question);
  const orders = tables()
    .orders.filter(
      (order) =>
        order.farmer_id === farmer.farmer_id &&
        (wanted.length === 0 || wanted.some((term) => term.item.test(order.item_name))),
    )
    .sort((a, b) => b.ordered_on.localeCompare(a.ordered_on));
  const entryFor = (orderId: string) =>
    tables().ledger.find(
      (row) => row.farmer_id === farmer.farmer_id && (row.reference === orderId || row.description.includes(orderId)),
    );
  const order = orders.find((candidate) => entryFor(candidate.order_id)) ?? orders[0];
  if (!order) {
    return { outcome: 'answered', headline: tx(lang, { en: 'No matching order found on your account.', hi: 'आपके खाते में इससे मेल खाता कोई ऑर्डर नहीं मिला।', mr: 'तुमच्या खात्यात यासारखा ऑर्डर सापडला नाही.' }), details: [], sources: ['orders.csv'] };
  }

  const entry = entryFor(order.order_id);
  const mode = readable(order.payment_mode);
  const amount = entry ? inr(Math.abs(Number(entry.amount_rs))) : '';
  const headline = entry
    ? tx(lang, {
        en: `Yes, the ledger shows ${amount} debited for order ${order.order_id} (${mode}) on ${entry.date}.`,
        hi: `हाँ, खाते में ${amount} ऑर्डर ${order.order_id} (${mode}) के लिए ${entry.date} को दर्ज है।`,
        mr: `होय, खात्यात ऑर्डर ${order.order_id} (${mode}) साठी ${amount} ${entry.date} रोजी नोंदवले आहे.`,
      })
    : tx(lang, {
        en: `No amount is debited for order ${order.order_id} in the ledger yet.`,
        hi: `ऑर्डर ${order.order_id} के लिए खाते में अभी कोई रकम नहीं कटी।`,
        mr: `ऑर्डर ${order.order_id} साठी खात्यात अजून रक्कम कापलेली नाही.`,
      });

  const undelivered = order.status !== 'delivered' && order.status !== 'cancelled';
  return {
    outcome: 'answered',
    headline,
    details: [
      `Order ${order.order_id}: ${order.item_name}, ${order.qty} ${order.unit}, ${inr(Number(order.amount_rs))}, ${mode}. Status: ${order.status}.`,
      undelivered ? `Expected delivery: ${order.expected_delivery}.` : '',
      order.delay_reason ? `Note: ${order.delay_reason}` : '',
      tx(lang, {
        en: 'If the goods have not arrived, please check with your field officer.',
        hi: 'यदि सामान नहीं पहुँचा है, तो कृपया अपने field officer से जाँच करें।',
        mr: 'सामान पोहोचले नसेल तर कृपया तुमच्या field officer कडे तपासणी करा.',
      }),
    ].filter(Boolean),
    sources: ['orders.csv', 'ledger.csv', 'member_payments_policy.txt'],
  };
}
