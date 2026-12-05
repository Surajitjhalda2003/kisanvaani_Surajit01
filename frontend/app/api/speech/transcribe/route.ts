import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@backend/services/auth';
import { currentPrincipal } from '@backend/services/session';

export async function POST(request: Request) {
  const { cookies } = await import('next/headers');
  const store = await cookies();
  if (!currentPrincipal(store.get(SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  }

  const url = process.env.STT_PROVIDER_URL?.trim();
  const apiKey = process.env.STT_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: 'A valid audio form is required.' }, { status: 400 });
  const file = form.get('audio');
  if (!(file instanceof Blob)) return NextResponse.json({ error: 'audio is required' }, { status: 400 });
  if (file.size === 0 || file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: 'Audio must be between 1 byte and 10 MB.' }, { status: 400 });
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
    return NextResponse.json({ error: 'This browser audio format is not supported. Try another browser.' }, { status: 415 });
  }
  const language = String(form.get('language') || '');

  if (url && apiKey) {
    const upstream = new FormData();
    upstream.set('file', file, `voice.${extension}`);
    upstream.set('model', process.env.STT_MODEL?.trim() || 'whisper-1');
    upstream.set('language', language);

    const response = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}` },
      body: upstream,
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) return NextResponse.json({ error: 'Transcription provider failed.' }, { status: 502 });
    const payload = await response.json() as { text?: string };
    return NextResponse.json({ text: payload.text?.trim() || '' });
  }

  if (!geminiKey) {
    return NextResponse.json({ error: 'Voice transcription is not configured. Type your question instead.' }, { status: 501 });
  }

  const languageName: Record<string, string> = {
    'en-IN': 'English',
    'hi-IN': 'Hindi',
    'mr-IN': 'Marathi',
    'te-IN': 'Telugu',
    'ta-IN': 'Tamil',
  };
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
            text: `Transcribe this audio exactly as spoken in ${languageName[language] || 'the spoken language'}. Preserve mixed-language words. Do not translate, answer, summarize, or add punctuation beyond what is necessary. Return only the transcript.`,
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
    return NextResponse.json({ error: 'Voice transcription failed. Please try again or type your question.' }, { status: 502 });
  }
  const payload = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text?.trim())
    .filter((part): part is string => Boolean(part))
    .join(' ')
    .trim();
  return NextResponse.json({ text: text || '' });
}
