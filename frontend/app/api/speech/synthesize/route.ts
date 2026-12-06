import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@backend/services/auth';
import { currentPrincipal } from '@backend/services/session';

export async function POST(request: Request) {
  const { cookies } = await import('next/headers');
  const store = await cookies();
  if (!currentPrincipal(store.get(SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  }

  const url = process.env.TTS_PROVIDER_URL?.trim();
  const apiKey = process.env.TTS_API_KEY?.trim();
  if (!url || !apiKey) {
    return NextResponse.json({ error: 'Server TTS is not configured. Use browser speech synthesis.' }, { status: 501 });
  }

  const body = await request.json().catch(() => null) as { text?: unknown; language?: unknown } | null;
  if (typeof body?.text !== 'string') return NextResponse.json({ error: 'text is required' }, { status: 400 });
  const response = await fetch(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: process.env.TTS_MODEL?.trim() || 'tts-1',
      voice: process.env.TTS_VOICE?.trim() || 'alloy',
      input: body.text.slice(0, 700),
      response_format: 'mp3',
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) return NextResponse.json({ error: 'Speech provider failed.' }, { status: 502 });
  return new NextResponse(await response.arrayBuffer(), {
    headers: { 'content-type': response.headers.get('content-type') || 'audio/mpeg', 'cache-control': 'no-store' },
  });
}
