import { randomUUID } from 'node:crypto';

export type ApiSuccess<T> = {
  data: T;
  error: null;
  requestId: string;
};

export type ApiFailure = {
  data: null;
  error: { code: string; message: string };
  requestId: string;
};

export type ApiEnvelope<T> = ApiSuccess<T> | ApiFailure;

export function successEnvelope<T>(data: T, requestId = randomUUID()): ApiSuccess<T> {
  return { data, error: null, requestId };
}

export function failureEnvelope(
  message: string,
  status: number,
  requestId = randomUUID(),
): ApiFailure {
  const codes: Record<number, string> = {
    400: 'invalid_request',
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    405: 'method_not_allowed',
    413: 'payload_too_large',
    415: 'unsupported_media_type',
    429: 'rate_limited',
    501: 'not_configured',
    502: 'upstream_failure',
    503: 'service_unavailable',
  };
  return { data: null, error: { code: codes[status] ?? 'request_failed', message }, requestId };
}

export function apiSuccess<T>(data: T, status = 200): Response {
  return Response.json(successEnvelope(data), { status });
}

export function apiFailure(message: string, status: number): Response {
  return Response.json(failureEnvelope(message, status), { status });
}
