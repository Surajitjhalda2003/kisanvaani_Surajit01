import { tables } from '../database/data';
import { type AskContext, type Draft, inr, needFarmerDraft, readable, tx } from '../services/answer';
import {
  BOOK_RE,
  COLD_RE,
  DEPOT_RE,
  ORDER_RE,
  detectCommodity,
  detectPlace,
  itemTermsIn,
  quantityFromText,
} from '../services/intent';
import { COMMODITY_NAMES } from '../services/intent';
import type { Row } from '../database/csv';

export function supplyDraft(ctx: AskContext): Draft {
  if (COLD_RE.test(ctx.question)) return coldStorageDraft(ctx);
  if (DEPOT_RE.test(ctx.question) && !ORDER_RE.test(ctx.question)) return depotDraft(ctx);
  return orderDraft(ctx);
}

function suitableFor(facility: Row, commodity: string): boolean {
  return facility.suitable_for.split('|').includes(commodity);
}

function coldStorageDraft(ctx: AskContext): Draft {
  const { question, lang, farmer } = ctx;
  const district = farmer?.district ?? ctx.principal.district;
  const commodity = detectCommodity(question) ?? farmer?.crops?.split('|')[0] ?? 'onion';
  const name = COMMODITY_NAMES[commodity] ?? COMMODITY_NAMES.onion;
  const facilities = tables().coldStorage;
  const suitable = facilities.filter((facility) => suitableFor(facility, commodity));

  const place = detectPlace(question);
  const requested = place
    ? suitable.find((facility) => facility.location.toLowerCase() === place || facility.name.toLowerCase().includes(place))
    : undefined;
  const facility = requested ?? suitable.find((item) => item.district === district) ?? suitable[0];
  if (!facility) return { outcome: 'declined', headline: tx(lang, { en: 'No cold storage facility found for this crop.', hi: 'इस फसल के लिए कोई कोल्ड स्टोरेज नहीं मिला।', mr: 'या पिकासाठी कोल्ड स्टोरेज सापडले नाही.' }), details: [], sources: [] };

  const free = Number(facility.free_quintal);
  const rate = Number(facility.rate_rs_per_quintal_per_month);
  const freeLine = `${facility.name} (${facility.facility_id}): free space ${free} quintal; rent ${inr(rate)} per quintal per month; minimum booking ${facility.min_booking_quintal} quintal.`
  const sources = ['cold_storage.csv', 'cold_storage_booking_policy.md'];

  if (BOOK_RE.test(question)) {
    const quantity = quantityFromText(question);
    return {
      outcome: 'caveat',
      headline: tx(lang, {
        en: "I can check space and rates, but I can't confirm a booking. Please contact your field officer or the facility to book.",
        hi: 'मैं जगह और दरें जाँच सकता हूँ, पर बुकिंग की पुष्टि नहीं कर सकता। बुकिंग के लिए कृपया अपने field officer या स्टोरेज केंद्र से संपर्क करें।',
        mr: 'जागा आणि दर तपासू शकतो, पण बुकिंगची पुष्टी करू शकत नाही. बुकिंगसाठी field officer किंवा केंद्राशी संपर्क साधा.',
      }),
      details: [freeLine, quantity ? `You asked for ${quantity} quintal.` : ''].filter(Boolean),
      sources,
    };
  }

  if (free > 0) {
    return {
      outcome: 'answered',
      headline: tx(lang, {
        en: `${facility.name} has space for ${commodity}.`,
        hi: `${facility.name} में ${name.hi} के लिए जगह है।`,
        mr: `${facility.name} मध्ये ${name.mr} साठी जागा आहे.`,
      }),
      details: [freeLine],
      sources,
    };
  }

  const alternative = suitable
    .filter((item) => item.facility_id !== facility.facility_id && Number(item.free_quintal) > 0)
    .sort((a, b) => {
      const lasalgaonPreference =
        commodity === 'onion' && place?.toLowerCase() === 'niphad'
          ? (row: Row) => row.facility_id === 'C01' ? 1 : 0
          : (_row: Row) => 0;
      const preference = lasalgaonPreference(b) - lasalgaonPreference(a);
      if (preference !== 0) return preference;
      const sameDistrict = Number(b.district === facility.district) - Number(a.district === facility.district);
      if (sameDistrict !== 0) return sameDistrict;
      return Number(b.free_quintal) - Number(a.free_quintal);
    })[0];
  const alternativeLine = alternative
    ? `Nearest with space: ${alternative.name} (${alternative.facility_id}): ${alternative.free_quintal} quintal free; rent ${inr(Number(alternative.rate_rs_per_quintal_per_month))} per quintal per month; minimum booking ${alternative.min_booking_quintal} quintal.`
    : `No other cold storage with space was found for ${commodity}.`;

  return {
    outcome: 'answered',
    headline: tx(lang, {
      en: `${facility.name} (${facility.facility_id}) has no free space right now.`,
      hi: `${facility.name} (${facility.facility_id}) में अभी जगह नहीं है।`,
      mr: `${facility.name} (${facility.facility_id}) मध्ये सध्या जागा नाही.`,
    }),
    details: [freeLine, alternativeLine],
    sources,
  };
}

function depotDraft(ctx: AskContext): Draft {
  const { question, lang, farmer } = ctx;
  const district = farmer?.district ?? ctx.principal.district;
  const place = detectPlace(question);
  const depots = tables().depots;
  const byVillage = place
    ? depots.find((depot) => depot.villages_served.toLowerCase().split('|').includes(place))
    : undefined;
  const depot = byVillage ?? depots.find((item) => item.district === district);
  if (!depot) return { outcome: 'declined', headline: tx(lang, { en: 'No depot found for your area.', hi: 'आपके क्षेत्र के लिए कोई डिपो नहीं मिला।', mr: 'तुमच्या भागासाठी डेपो सापडला नाही.' }), details: [], sources: [] };

  const wanted = itemTermsIn(question);
  const items = tables().depotInventory.filter(
    (row) => row.depot_id === depot.depot_id && (wanted.length === 0 || wanted.some((term) => term.item.test(row.item_name))),
  );
  if (items.length === 0) {
    return { outcome: 'answered', headline: tx(lang, { en: `${depot.name} has no matching item in its inventory.`, hi: `${depot.name} के स्टॉक में यह सामान नहीं है।`, mr: `${depot.name} च्या साठ्यात हे सामान नाही.` }), details: [], sources: ['depot_inventory.csv'] };
  }

  return {
    outcome: 'answered',
    headline: tx(lang, {
      en: `Stock at ${depot.name}:`,
      hi: `${depot.name} पर स्टॉक:`,
      mr: `${depot.name} येथील साठा:`,
    }),
    details: items.map((item) => {
      const quantity = Number(item.qty_available);
      const line = `${item.item_name}: ${quantity} ${item.unit} in stock, ${inr(Number(item.price_rs_per_unit))} per ${item.unit}.`;
      if (quantity > 0) return line;
      return `${line} Restock expected ${item.next_restock_date || 'date not set'}.`;
    }),
    sources: ['depot_inventory.csv'],
  };
}

function orderLines(order: Row): string[] {
  const lines = [
    `${order.order_id}: ${order.item_name}, ${order.qty} ${order.unit}, ${inr(Number(order.amount_rs))}, paid by ${readable(order.payment_mode)}. Status: ${order.status}.`,
  ];
  if (order.status === 'delivered') lines.push(`Delivered on ${order.delivered_on}.`);
  else lines.push(`Expected delivery: ${order.expected_delivery}.`);
  if (order.delay_reason) lines.push(`Note: ${order.delay_reason}`);
  return lines;
}

function orderDraft(ctx: AskContext): Draft {
  const { question, lang, farmer } = ctx;
  if (!farmer) return needFarmerDraft(lang);

  const wanted = itemTermsIn(question);
  const orders = tables().orders.filter((order) => order.farmer_id === farmer.farmer_id);
  const matched = wanted.length
    ? orders.filter((order) => wanted.every((term) => term.item.test(order.item_name)))
    : orders;
  const rank = (order: Row) => (order.status === 'delivered' || order.status === 'cancelled' ? 1 : 0);
  const sorted = [...matched]
    .sort((a, b) => rank(a) - rank(b) || b.ordered_on.localeCompare(a.ordered_on))
    .slice(0, 5);

  if (sorted.length === 0) {
    return {
      outcome: 'answered',
      headline: tx(lang, {
        en: 'I could not find a matching order on your account.',
        hi: 'आपके खाते में इससे मेल खाता कोई ऑर्डर नहीं मिला।',
        mr: 'तुमच्या खात्यात यासारखा ऑर्डर सापडला नाही.',
      }),
      details: [],
      sources: ['orders.csv'],
    };
  }

  const [single] = sorted;
  const headline =
    sorted.length === 1
      ? tx(lang, {
          en: `Order ${single.order_id} (${single.item_name}) is ${single.status}.`,
          hi: `ऑर्डर ${single.order_id} (${single.item_name}) की स्थिति: ${single.status}।`,
          mr: `ऑर्डर ${single.order_id} (${single.item_name}) ची स्थिती: ${single.status}.`,
        })
      : tx(lang, {
          en: `You have ${sorted.length} matching orders:`,
          hi: `आपके ${sorted.length} ऑर्डर मिले:`,
          mr: `तुमचे ${sorted.length} जुळणारे ऑर्डर:`,
        });

  return {
    outcome: 'answered',
    headline,
    details: sorted.flatMap(orderLines),
    sources: ['orders.csv', 'input_ordering_policy.txt'],
  };
}
