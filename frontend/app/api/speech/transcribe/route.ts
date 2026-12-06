import { SESSION_COOKIE } from '@backend/services/auth';
import { currentPrincipal } from '@backend/services/session';
import { speechSetting, transcriptionPrompt } from '@backend/services/speech';
import { apiFailure, apiSuccess } from '@backend/services/api-response';

export async function POST(request: Request) {
  const { cookies } = await import('next/headers');
  const store = await cookies();
  if (!currentPrincipal(store.get(SESSION_COOKIE)?.value)) {
    return apiFailure('Sign in first.', 401);
  }

  const url = process.env.STT_PROVIDER_URL?.trim();
  const apiKey = process.env.STT_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const form = await request.formData().catch(() => null);
  if (!form) return apiFailure('A valid audio form is required.', 400);
  const file = form.get('audio');
  if (!(file instanceof Blob)) return apiFailure('audio is required', 400);
  if (file.size === 0 || file.size > 10 * 1024 * 1024) {
    return apiFailure('Audio must be between 1 byte and 10 MB.', 400);
  }

  const mimeType = file.type.split(';')[0].trim().toLowerCase();
  const audioExtensions: Record<string, string> = {
    'audio/wav': 'wav',
    'audio/mp3': 'mp3',
    'audio/mpeg': 'mp3',
    'audio/aiff': 'aiff',
    'audio/aac': 'aac',
    'audio/ogg': 'ogg',
    'audio/flac': 'flac',
    'audio/m4a': 'm4a',
    'audio/mp4': 'm4a',
    'audio/webm': 'webm',
    'audio/opus': 'opus',
  };
  const extension = audioExtensions[mimeType];
  if (!extension) {
    return apiFailure('This browser audio format is not supported. Try another browser.', 415);
  }
  const language = String(form.get('language') || '');
  const speech = speechSetting(language);
  if (!speech) return apiFailure('Unsupported speech language. Type your question instead.', 400);

  if (url && apiKey) {
    const upstream = new FormData();
    upstream.set('file', file, `voice.${extension}`);
    upstream.set('model', process.env.STT_MODEL?.trim() || 'whisper-1');
    upstream.set('language', speech.whisperCode);
    upstream.set('prompt', transcriptionPrompt(speech.language));

    const response = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}` },
      body: upstream,
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) return apiFailure('Transcription provider failed.', 502);
    const payload = await response.json() as { text?: string };
    return apiSuccess({ text: payload.text?.trim() || '' });
  }

  if (!geminiKey) {
    return apiFailure('Voice transcription is not configured. Type your question instead.', 501);
  }

  const bytes = Buffer.from(await file.arrayBuffer()).toString('base64');
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-flash-lite-latest';
  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}` +
    ':generateContent';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': geminiKey },
    body: JSON.stringify({
      contents: [{
        role: 'user',
        parts: [
          {
            text: transcriptionPrompt(speech.language),
          },
          { inlineData: { mimeType, data: bytes } },
        ],
      }],
      generationConfig: { temperature: 0, maxOutputTokens: 200 },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    console.error('[kv-stt]', JSON.stringify({ status: response.status, model }));
    return apiFailure('Voice transcription failed. Please try again or type your question.', 502);
  }
  const payload = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text?.trim())
    .filter((part): part is string => Boolean(part))
    .join(' ')
    .trim();
  return apiSuccess({ text: text || '' });
}
