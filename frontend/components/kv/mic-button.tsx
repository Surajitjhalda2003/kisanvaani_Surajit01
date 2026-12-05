'use client';

import { useSpeechRecognition } from '@/hooks/use-speech';

const VOICE_STATUS: Record<string, { listening: string; transcribing: string }> = {
  'en-IN': { listening: 'Listening. Tap to stop.', transcribing: 'Transcribing audio...' },
  'hi-IN': { listening: 'अब बोलें। रोकने के लिए फिर दबाएँ।', transcribing: 'आवाज़ समझी जा रही है...' },
  'mr-IN': { listening: 'आता बोला. थांबवण्यासाठी पुन्हा दाबा.', transcribing: 'आवाज ओळखत आहे...' },
  'te-IN': { listening: 'ఇప్పుడు మాట్లాడండి. ఆపడానికి మళ్లీ నొక్కండి.', transcribing: 'మాటను గుర్తిస్తున్నాము...' },
  'ta-IN': { listening: 'இப்போது பேசுங்கள். நிறுத்த மீண்டும் தட்டவும்.', transcribing: 'குரலை உரையாக மாற்றுகிறது...' },
};

export function MicButton({
  locale,
  onTranscript,
  variant = 'default',
  label,
}: {
  locale: string;
  onTranscript: (text: string) => void;
  variant?: 'default' | 'hero';
  label?: string;
}) {
  const { supported, listening, transcribing, error, start, stop } = useSpeechRecognition(locale, onTranscript);
  const voiceStatus = VOICE_STATUS[locale] ?? VOICE_STATUS['en-IN'];
  if (!supported) {
    return (
      <div className="flex flex-col items-center">
        {variant === 'hero' ? (
          <button type="button" disabled className="grid size-[150px] place-items-center rounded-full bg-[#ffc21c] text-[#173471]" aria-label="Voice input unavailable">
            <svg viewBox="0 0 24 24" className="size-12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="9" y="2" width="6" height="13" rx="3" fill="currentColor" stroke="none" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" strokeLinecap="round" />
            </svg>
          </button>
        ) : null}
        {variant === 'hero' ? <p className="mt-3 text-lg font-bold text-[#d8e3ff]">{label}</p> : null}
      </div>
    );
  }
  return (
    <div className={variant === 'hero' ? 'flex flex-col items-center' : 'flex flex-col gap-2'}>
      <button
        type="button"
        aria-pressed={listening}
        disabled={transcribing}
        onClick={listening ? stop : start}
        className={
          variant === 'hero'
            ? 'grid size-[150px] place-items-center rounded-full bg-[#ffc21c] text-[#173471] shadow-[0_12px_28px_rgba(0,0,0,.35)] transition-transform active:scale-95'
            : 'inline-flex h-10 items-center rounded-md bg-secondary px-4 text-sm'
        }
      >
        {variant === 'hero' ? (
          <svg viewBox="0 0 24 24" className={`size-12 ${listening ? 'animate-pulse' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="9" y="2" width="6" height="13" rx="3" fill="currentColor" stroke="none" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" strokeLinecap="round" />
          </svg>
        ) : transcribing ? voiceStatus.transcribing : listening ? voiceStatus.listening : 'Speak question'}
      </button>
      {variant === 'hero' ? (
        <p className="mt-3 text-lg font-bold text-[#d8e3ff]">
          {transcribing ? voiceStatus.transcribing : listening ? voiceStatus.listening : label}
        </p>
      ) : null}
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
