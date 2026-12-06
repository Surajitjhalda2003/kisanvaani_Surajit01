import { describe, expect, it } from 'vitest';
import { SPEECH_LOCALE, detectLanguage, speechSetting, transcriptionPrompt } from '@backend/services/speech';

describe('multilingual speech settings', () => {
  it('maps all supported languages to valid speech locales and provider language codes', () => {
    expect(SPEECH_LOCALE).toEqual({
      en: 'en-IN',
      hi: 'hi-IN',
      mr: 'mr-IN',
      te: 'te-IN',
      ta: 'ta-IN',
    });
    expect(speechSetting('hi-IN')?.whisperCode).toBe('hi');
    expect(speechSetting('mr-IN')?.whisperCode).toBe('mr');
    expect(speechSetting('te-IN')?.whisperCode).toBe('te');
    expect(speechSetting('ta-IN')?.whisperCode).toBe('ta');
    expect(speechSetting('unknown')).toBeNull();
  });

  it('asks Hindi transcription providers to preserve Hindi-English code-switching', () => {
    const prompt = transcriptionPrompt('hi');
    expect(prompt).toContain('Hindi-English code-switching');
    expect(prompt).toContain('Do not translate');
  });

  it('detects script-based Indian languages and English text', () => {
    expect(detectLanguage('आज सोयाबीन का भाव')).toBe('hi');
    expect(detectLanguage('ఈరోజు పత్తి ధర')).toBe('te');
    expect(detectLanguage('இன்று நெல் விலை')).toBe('ta');
    expect(detectLanguage('What is the soybean price')).toBe('en');
  });
});
