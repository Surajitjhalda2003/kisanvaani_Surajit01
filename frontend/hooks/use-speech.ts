'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '@backend/services/access';

export const SPEECH_LOCALE: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
  te: 'te-IN',
  ta: 'ta-IN',
};

interface RecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

type RecognitionConstructor = new () => RecognitionLike;

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export function useSpeechRecognition(locale: string, onTranscript: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const transcriptRef = useRef(onTranscript);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimeoutNow = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
  }, []);

  useEffect(() => {
    transcriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    setSupported(recognitionConstructor() !== null);
    return () => {
      clearTimeoutNow();
      recognitionRef.current?.stop();
    };
  }, [clearTimeoutNow]);

  const start = useCallback(() => {
    const Recognition = recognitionConstructor();
    if (!Recognition) return;
    setError(null);
    const recognition = new Recognition();
    recognition.lang = locale;
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      clearTimeoutNow();
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) transcriptRef.current(transcript);
    };
    recognition.onend = () => {
      clearTimeoutNow();
      setListening(false);
    };
    recognition.onerror = (event) => {
      clearTimeoutNow();
      const errorEvent = event as { error?: string };
      const message =
        errorEvent.error === 'not-allowed' || errorEvent.error === 'service-not-allowed'
          ? 'Microphone permission was denied. Allow microphone access and try again.'
          : errorEvent.error === 'no-speech'
            ? 'No speech was detected. Try again closer to the microphone.'
            : errorEvent.error === 'network'
              ? 'Speech recognition network failed. Type the question or try again.'
              : 'Speech recognition timed out or was unavailable. Please try again.';
      setError(message);
      setListening(false);
    };
    recognitionRef.current = recognition;
    setListening(true);
    timeoutRef.current = setTimeout(() => {
      recognition.stop();
      setListening(false);
      setError('Speech recognition timed out. Please try again or type the question.');
    }, 15_000);
    try {
      recognition.start();
    } catch {
      clearTimeoutNow();
      setListening(false);
      setError('Microphone could not be started. Check permission and try again.');
    }
  }, [clearTimeoutNow, locale]);

  const stop = useCallback(() => {
    clearTimeoutNow();
    recognitionRef.current?.stop();
    setListening(false);
  }, [clearTimeoutNow]);

  return { supported, listening, error, start, stop };
}

export function speak(text: string, locale: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale;
  window.speechSynthesis.speak(utterance);
  return true;
}
