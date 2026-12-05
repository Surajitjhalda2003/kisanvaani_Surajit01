'use client';

import { Button } from '@/components/ui/button';
import { useSpeechRecognition } from '@/hooks/use-speech';

export function MicButton({ locale, onTranscript }: { locale: string; onTranscript: (text: string) => void }) {
  const { supported, listening, error, start, stop } = useSpeechRecognition(locale, onTranscript);
  if (!supported) {
    return <p className="text-sm text-muted-foreground">Voice input needs a browser with speech recognition.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="secondary" aria-pressed={listening} onClick={listening ? stop : start}>
        {listening ? 'Listening. Tap to stop' : 'Speak question'}
      </Button>
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
