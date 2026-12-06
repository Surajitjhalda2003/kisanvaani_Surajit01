import type { Language } from './access';

export const SPEECH_LOCALE: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
  te: 'te-IN',
  ta: 'ta-IN',
};

const SPEECH_SETTING: Record<Language, { name: string; whisperCode: string }> = {
  en: { name: 'English', whisperCode: 'en' },
  hi: { name: 'Hindi', whisperCode: 'hi' },
  mr: { name: 'Marathi', whisperCode: 'mr' },
  te: { name: 'Telugu', whisperCode: 'te' },
  ta: { name: 'Tamil', whisperCode: 'ta' },
};

export function speechSetting(locale: string) {
  const entry = Object.entries(SPEECH_LOCALE).find(([, value]) => value === locale);
  if (!entry) return null;
  const [language] = entry as [Language, string];
  return { language, locale, ...SPEECH_SETTING[language] };
}

export function transcriptionPrompt(language: Language): string {
  const languageName = SPEECH_SETTING[language].name;
  const mixedLanguageNote =
    language === 'hi'
      ? 'Preserve Hindi-English code-switching and Romanized English words exactly as spoken.'
      : 'Preserve any mixed-language words exactly as spoken.';
  return `Transcribe this audio exactly as spoken in ${languageName}. ${mixedLanguageNote} Do not translate, answer, summarize, or add content. Return only the transcript.`;
}
