import { REFERENCE_DATE, addDays, weatherOn, type WeatherDay } from '../database/data';
import { type AskContext, type Draft, tx } from '../services/answer';

export function forecastLine(day: WeatherDay): string {
  return `Forecast for ${day.date}: rain ${day.rain_probability_pct}% chance, wind ${day.wind_kmph} km/h.`;
}

export function weatherDraft(ctx: AskContext): Draft {
  const district = ctx.farmer?.district ?? ctx.principal.district;
  if (!district) {
    return {
      outcome: 'declined',
      headline: tx(ctx.lang, {
        en: 'Which district should I check the weather for?',
        hi: 'मौसम किस जिले के लिए देखूँ?',
        mr: 'कोणत्या जिल्ह्यासाठी हवामान पाहू?',
      }),
      details: [],
      sources: [],
    };
  }
  const days = [1, 2, 3]
    .map((offset) => weatherOn(district, addDays(REFERENCE_DATE, offset)))
    .filter((day): day is WeatherDay => day !== null);
  return {
    outcome: 'answered',
    headline: tx(ctx.lang, {
      en: `Weather forecast for ${district}:`,
      hi: `${district} का मौसम पूर्वानुमान:`,
      mr: `${district} चा हवामान अंदाज:`,
    }),
    details: days.map((day) => `${forecastLine(day)} Temperature ${day.temp_min_c} to ${day.temp_max_c} °C.`),
    sources: ['feeds/weather'],
  };
}
