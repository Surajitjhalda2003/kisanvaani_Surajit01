import type { ApiEnvelope } from '@backend/services/api-response';

export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const envelope = await response.json() as ApiEnvelope<T>;
  if (!response.ok || envelope.error) {
    throw new Error(envelope.error?.message || `Request failed with status ${response.status}`);
  }
  return envelope.data;
}
