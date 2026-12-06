'use client';

import { type Dispatch, type FormEvent, type SetStateAction, useState } from 'react';
import type { Language } from '@backend/services/access';
import type { Answer } from '@backend/services/answer';
import type { ApiEnvelope } from '@backend/services/api-response';
import { Button } from '@/components/ui/button';
import { SPEECH_LOCALE } from '@/hooks/use-speech';
import { AnswerCard } from './answer-card';
import { MicButton } from './mic-button';

export interface Exchange {
  question: string;
  answer: Answer;
}

const EXAMPLES: Record<Language, string[]> = {
  mr: ['आज माझ्या पिकाचा भाव?', 'माझी ऑर्डर कुठे आहे?', 'माझा पुढचा हप्ता?', 'उद्या फवारणी करू का?'],
  hi: ['आज मंडी में पिक का भाव क्या है?', 'मेरा ऑर्डर कहां है?', 'मेरी अगली किस्त कब है?', 'क्या कल स्प्रे करना चाहिए?'],
  en: ['What is the crop price today?', 'Where is my order?', 'When is my next loan installment?', 'Should I spray tomorrow?'],
  te: ['ఈరోజు నా పంట ధర ఎంత?', 'నా ఆర్డర్ ఎక్కడ ఉంది?', 'నా తదుపరి వాయిదా ఎప్పుడు?', 'రేపు స్ప్రే చేయాలా?'],
  ta: ['இன்று என் பயிரின் விலை என்ன?', 'எனது ஆர்டர் எங்கே?', 'அடுத்த தவணை எப்போது?', 'நாளை தெளிக்கலாமா?'],
};

const LANGUAGES: Array<{ id: Language; label: string }> = [
  { id: 'hi', label: 'हिन्दी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'te', label: 'తెలుగు' },
  { id: 'ta', label: 'தமிழ்' },
  { id: 'en', label: 'English' },
];

export function Assistant({
  language: initialLanguage,
  view = 'ask',
  exchanges,
  setExchanges,
}: {
  language: Language;
  view?: 'ask' | 'questions';
  exchanges: Exchange[];
  setExchanges: Dispatch<SetStateAction<Exchange[]>>;
}) {
  const [language, setLanguage] = useState<Language>(initialLanguage === 'en' ? 'mr' : initialLanguage);
  const [question, setQuestion] = useState('');
  const [inputMode, setInputMode] = useState<'text' | 'voice' | 'photo'>('text');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePhoto(file: File) {
    setError(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Unsupported photo type. Use JPEG, PNG or WebP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Photo is larger than 10 MB.');
      return;
    }
    const url = URL.createObjectURL(file);
    let image: ImageBitmap | null = null;
    try {
      image = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 512 / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Canvas unavailable');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let brightness = 0;
      const gray: number[] = [];
      for (let i = 0; i < pixels.length; i += 4) {
        const value = (pixels[i] * 299 + pixels[i + 1] * 587 + pixels[i + 2] * 114) / 1000;
        gray.push(value);
        brightness += value;
      }
      brightness /= gray.length;
      let laplacianSum = 0;
      let laplacianSquares = 0;
      let laplacianCount = 0;
      for (let y = 1; y < canvas.height - 1; y += 1) {
        for (let x = 1; x < canvas.width - 1; x += 1) {
          const index = y * canvas.width + x;
          const laplacian = 4 * gray[index] -
            gray[index - 1] - gray[index + 1] - gray[index - canvas.width] - gray[index + canvas.width];
          laplacianSum += laplacian;
          laplacianSquares += laplacian * laplacian;
          laplacianCount += 1;
        }
      }
      const variance = laplacianCount
        ? laplacianSquares / laplacianCount - (laplacianSum / laplacianCount) ** 2
        : 0;
      if (brightness < 55) {
        setError('Photo is too dark. Retake it in good natural light.');
      } else if (variance < 120) {
        setError('Photo appears blurry or low detail. Retake with the leaf in clear focus.');
      } else {
        try {
          const form = new FormData();
          form.set('photo', file);
          form.set('language', language);
          const response = await fetch('/api/photo/analyze', { method: 'POST', body: form });
          const result = await response.json() as ApiEnvelope<{
            observations?: string[];
            limitations?: string[];
          }>;
          if (!response.ok || result.error || result.data === null) {
            setError(result.error?.message || 'Photo analysis is unavailable. Describe the symptoms in text or contact an expert.');
            return;
          }
          const analysis = result.data;
          const observations = analysis.observations?.filter(Boolean).join('; ');
          const limitations = analysis.limitations?.filter(Boolean).join('; ');
          setQuestion(
            `[photo: ${observations || 'possible visible crop observations unavailable'}] ${
              limitations ? `Limitations: ${limitations}` : ''
            }`,
          );
          setInputMode('photo');
        } catch {
          setError('Photo analysis could not be reached. Describe the symptoms in text or contact an expert.');
        }
      }
    } catch {
      setError('Could not validate the photo. Retake it and try again.');
    } finally {
      URL.revokeObjectURL(url);
      image?.close();
    }
  }

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || pending) return;

    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: text, inputMode, language }),
      });
      const result = await response.json() as ApiEnvelope<Answer>;
      if (!response.ok || result.error) {
        throw new Error(result.error?.message || `Status ${response.status}`);
      }
      const answer = result.data;
      setExchanges((previous) => [{ question: text, answer }, ...previous]);
      setQuestion('');
      setInputMode('text');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Could not get an answer. Please try again.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="assistant-heading" className="pb-10 pt-3">
      {view === 'questions' ? (
        <div className="mx-auto max-w-205 pt-4">
          <h2 id="assistant-heading" className="mb-4 text-xl font-bold">My questions</h2>
          {exchanges.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-[#263b73]/40 px-5 py-8 text-center text-white/70">No questions asked yet.</p>
          ) : (
            <ol aria-live="polite" className="flex flex-col gap-4">
              {exchanges.map((exchange, index) => (
                <li key={`${index}-${exchange.question}`}>
                  <AnswerCard question={exchange.question} answer={exchange.answer} />
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : (
      <div className="mx-auto flex max-w-205 flex-col items-center">
        <h2 id="assistant-heading" className="sr-only">Ask KisanVaani</h2>
        <div className="mb-4 flex w-full flex-wrap justify-center gap-2">
          {LANGUAGES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLanguage(item.id)}
              className={`h-12 min-w-24 rounded-full px-5 text-base font-bold transition-colors ${
                language === item.id
                  ? 'bg-[#ffc21c] text-[#1c2a5e]'
                  : 'border border-[#526899]/50 bg-[#263b73]/80 text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <MicButton
          locale={SPEECH_LOCALE[language]}
          variant="hero"
          label={language === 'mr' ? 'दाबा आणि बोला' : language === 'hi' ? 'दबाएं और बोलें' : 'Press and speak'}
          onTranscript={(text) => {
            setQuestion(text);
            setInputMode('voice');
          }}
        />

        <div className="mt-7 flex w-full flex-wrap justify-center gap-2">
          {EXAMPLES[language].map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                setQuestion(example);
                setInputMode('text');
              }}
              className="h-11 rounded-full border border-[#526899]/50 bg-[#263b73]/85 px-5 text-sm font-medium text-[#e5eaff] transition-colors hover:border-[#ffc21c]/70"
            >
              {example}
            </button>
          ))}
        </div>

      <form onSubmit={ask} aria-busy={pending} className="mt-6 w-full">
        <textarea
          id="question"
          aria-label="Question"
          value={question}
          onChange={(event) => {
            setQuestion(event.target.value);
            setInputMode('text');
          }}
          rows={3}
          maxLength={1000}
          placeholder={language === 'mr' ? 'कृपया तुमचा प्रश्न विचारा...' : 'Type or speak your question'}
          className="w-full resize-none rounded-xl border border-[#526899]/20 bg-[#263b73]/90 px-4 py-4 text-lg text-white placeholder:text-[#c2cae3] focus-visible:outline-2 focus-visible:outline-[#ffc21c]"
        />
        <div className="mt-3 flex items-center justify-between">
          <label className="flex h-14.5 cursor-pointer items-center gap-3 rounded-lg border border-[#5b75ad] px-5 text-lg font-bold">
            <span aria-hidden="true" className="text-xl">▣</span>
            {language === 'mr' ? 'फोटो' : 'Photo'}
            <input
              className="sr-only"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handlePhoto(file);
              }}
            />
          </label>
          <Button type="submit" disabled={pending || question.trim().length === 0} className="h-14.5 min-w-37 rounded-lg bg-[#1c3f8f] text-lg font-bold text-white hover:bg-[#315bb0] disabled:opacity-60">
            {pending ? (
              <span role="status" className="inline-flex items-center gap-2">
                <svg className="size-5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
                  <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
                {language === 'mr' ? 'उत्तर मिळत आहे...' : 'Loading answer...'}
              </span>
            ) : language === 'mr' ? 'विचारा' : 'Ask'}
          </Button>
        </div>
      </form>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

        {exchanges.length > 0 ? (
          <ol aria-live="polite" className="mt-6 flex w-full flex-col gap-4">
            {exchanges.map((exchange, index) => (
              <li key={`${index}-${exchange.question}`}>
                <AnswerCard question={exchange.question} answer={exchange.answer} />
              </li>
            ))}
          </ol>
        ) : null}

      </div>
      )}
    </section>
  );
}
