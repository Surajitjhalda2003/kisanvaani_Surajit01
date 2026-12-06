import { failureEnvelope } from '@backend/services/api-response';

export async function proxyAssistantApi(
  request: Request,
  path: string,
): Promise<Response | null> {
  const serviceUrl = process.env.KISANVAANI_API_URL?.trim();
  if (!serviceUrl) return null;
  const cookie = request.headers.get('cookie');

  try {
    const target = new URL(path, serviceUrl);
    const body = request.method === 'GET' ? undefined : await request.text();
    const upstream = await fetch(target, {
      method: request.method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(cookie ? { cookie } : {}),
      },
      body,
      signal: AbortSignal.timeout(60_000),
    });
    return new Response(await upstream.arrayBuffer(), {
      status: upstream.status,
      headers: { 'content-type': upstream.headers.get('content-type') || 'application/json' },
    });
  } catch (error) {
    console.error(
      '[kv-api-proxy]',
      JSON.stringify({
        path,
        error: error instanceof Error ? error.name : 'unknown',
      }),
    );
    return Response.json(failureEnvelope('Assistant API is temporarily unavailable.', 503), { status: 503 });
  }
}
