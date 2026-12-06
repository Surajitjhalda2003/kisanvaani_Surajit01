import { NextResponse } from 'next/server';
import { isLanguage } from '@backend/services/access';
import { SESSION_COOKIE } from '@backend/services/auth';
import { currentPrincipal } from '@backend/services/session';
import { apiFailure } from '@backend/services/api-response';

export async function POST(request: Request) {
  const { cookies } = await import('next/headers');
  const store = await cookies();
  const principal = currentPrincipal(store.get(SESSION_COOKIE)?.value);
  if (!principal) {
    return apiFailure('Sign in first.', 401);
  }

  const url = process.env.TTS_PROVIDER_URL?.trim();
  const apiKey = process.env.TTS_API_KEY?.trim();
  if (!url || !apiKey) {
    return apiFailure('Server TTS is not configured. Use browser speech synthesis.', 501);
  }

  const body = await request.json().catch(() => null) as { text?: unknown; language?: unknown } | null;
  if (typeof body?.text !== 'string') return apiFailure('text is required', 400);
  if (body.language !== undefined && !isLanguage(body.language)) {
    return apiFailure('Unsupported language.', 400);
  }
  const language = isLanguage(body.language) ? body.language : principal.language;
  const languageVoice = process.env[`TTS_VOICE_${language.toUpperCase()}`]?.trim();
  const voice = languageVoice || process.env.TTS_VOICE?.trim() || (language === 'en' ? 'alloy' : '');
  if (!voice) {
    return apiFailure(`No server TTS voice is configured for ${language}. Use browser speech synthesis.`, 501);
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: process.env.TTS_MODEL?.trim() || 'tts-1',
      voice,
      input: body.text.slice(0, 700),
      response_format: 'mp3',
    }),
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  if (!response) return apiFailure('Speech provider is temporarily unavailable.', 502);
  if (!response.ok) return apiFailure('Speech provider failed.', 502);
  return new NextResponse(await response.arrayBuffer(), {
    headers: { 'content-type': response.headers.get('content-type') || 'audio/mpeg', 'cache-control': 'no-store' },
  });
}
