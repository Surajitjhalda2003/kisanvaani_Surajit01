'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SPEECH_LOCALE } from '@backend/services/speech';
import type { ApiEnvelope } from '@backend/services/api-response';

export { SPEECH_LOCALE };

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
type MediaRecorderLike = MediaRecorder;

const MAX_RECORDING_BYTES = 10 * 1024 * 1024;
const MAX_RECORDING_MS = 15_000;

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
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorderLike | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fallbackStartingRef = useRef(false);
  const browserRecognitionUnavailableRef = useRef(false);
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
    setSupported(
      recognitionConstructor() !== null ||
        (Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined'),
    );
    return () => {
      clearTimeoutNow();
      recognitionRef.current?.stop();
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [clearTimeoutNow]);

  const startRecording = useCallback(async () => {
    fallbackStartingRef.current = true;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('Microphone recording is not supported by this browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        setError('Microphone recording failed. Check permission and try again.');
        setListening(false);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };
      recorder.onstop = async () => {
        clearTimeoutNow();
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setListening(false);
        const recording = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        if (!recording.size) {
          setError('No speech was recorded. Try again closer to the microphone.');
          return;
        }
        if (recording.size > MAX_RECORDING_BYTES) {
          setError('Recording is too large. Keep voice questions under 15 seconds.');
          return;
        }

        setTranscribing(true);
        setError(null);
        try {
          const form = new FormData();
          const mimeType = recording.type.split(';')[0] || 'audio/webm';
          const extension = mimeType === 'audio/mp4' ? 'm4a' : mimeType.split('/')[1] || 'webm';
          form.set('audio', recording, `voice.${extension}`);
          form.set('language', locale);
          const response = await fetch('/api/speech/transcribe', { method: 'POST', body: form });
          const payload = await response.json() as ApiEnvelope<{ text?: string }>;
          if (!response.ok || payload.error) {
            throw new Error(payload.error?.message || 'Transcription service failed.');
          }
          const transcript = payload.data.text?.trim();
          if (!transcript) {
            setError('No speech was detected. Try again closer to the microphone.');
            return;
          }
          transcriptRef.current(transcript);
        } catch (transcriptionError) {
          setError(
            transcriptionError instanceof Error
              ? transcriptionError.message
              : 'Could not transcribe the recording. Please type your question.',
          );
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setListening(true);
      fallbackStartingRef.current = false;
      timeoutRef.current = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, MAX_RECORDING_MS);
    } catch (recordingError) {
      fallbackStartingRef.current = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setListening(false);
      setError(
        recordingError instanceof DOMException && recordingError.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Allow microphone access and try again.'
          : recordingError instanceof Error
            ? recordingError.message
            : 'Could not start microphone recording. Please type your question.',
      );
    }
  }, [clearTimeoutNow, locale]);

  const start = useCallback(() => {
    const Recognition = recognitionConstructor();
    if (!Recognition || browserRecognitionUnavailableRef.current) {
      setError(null);
      void startRecording();
      return;
    }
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
      if (!fallbackStartingRef.current && recorderRef.current?.state !== 'recording') {
        clearTimeoutNow();
        setListening(false);
      }
    };
    recognition.onerror = (event) => {
      clearTimeoutNow();
      const errorEvent = event as { error?: string };
      if (errorEvent.error === 'network') {
        browserRecognitionUnavailableRef.current = true;
        recognitionRef.current = null;
        setError(null);
        void startRecording();
        return;
      }
      const message =
        errorEvent.error === 'not-allowed' || errorEvent.error === 'service-not-allowed'
          ? 'Microphone permission was denied. Allow microphone access and try again.'
          : errorEvent.error === 'no-speech'
            ? 'No speech was detected. Try again closer to the microphone.'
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
  }, [clearTimeoutNow, locale, startRecording]);

  const stop = useCallback(() => {
    clearTimeoutNow();
    recognitionRef.current?.stop();
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    setListening(false);
  }, [clearTimeoutNow]);

  return { supported, listening, transcribing, error, start, stop };
}

export function speak(text: string, locale: string): boolean {
  if (typeof window === 'undefined') return false;
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    window.speechSynthesis.speak(utterance);
    return true;
  }

  const language = locale === 'hi-IN'
    ? 'hi'
    : locale === 'mr-IN'
      ? 'mr'
      : locale === 'te-IN'
        ? 'te'
        : locale === 'ta-IN'
          ? 'ta'
          : 'en';
  void fetch('/api/speech/synthesize', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, language }),
  }).then(async (response) => {
    if (!response.ok) throw new Error('Server speech synthesis is unavailable.');
    const blob = await response.blob();
    const audio = new Audio(URL.createObjectURL(blob));
    audio.addEventListener('ended', () => URL.revokeObjectURL(audio.src), { once: true });
    await audio.play();
  }).catch((error) => {
    console.warn('[kv-tts]', error instanceof Error ? error.message : 'Speech synthesis failed.');
  });
  return true;
}
