import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const url = process.env.STT_PROVIDER_URL?.trim();
  const apiKey = process.env.STT_API_KEY?.trim();
  if (!url || !apiKey) {
    return NextResponse.json({ error: 'Server STT is not configured. Use browser speech recognition.' }, { status: 501 });
  }

  const form = await request.formData();
  const file = form.get('audio');
  if (!(file instanceof Blob)) return NextResponse.json({ error: 'audio is required' }, { status: 400 });

  const upstream = new FormData();
  upstream.set('file', file, 'voice.webm');
  upstream.set('model', process.env.STT_MODEL?.trim() || 'whisper-1');
  upstream.set('language', String(form.get('language') || ''));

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
