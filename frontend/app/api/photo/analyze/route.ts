import { SESSION_COOKIE } from '@backend/services/auth';
import { currentPrincipal } from '@backend/services/session';
import { isLanguage } from '@backend/services/access';
import { analyzeCropPhoto } from '@backend/services/photo';
import { apiFailure, apiSuccess } from '@backend/services/api-response';

export async function POST(request: Request) {
  const { cookies } = await import('next/headers');
  const store = await cookies();
  const principal = currentPrincipal(store.get(SESSION_COOKIE)?.value);
  if (!principal) return apiFailure('Sign in first.', 401);

  const form = await request.formData().catch(() => null);
  const file = form?.get('photo');
  if (!(file instanceof Blob)) return apiFailure('photo is required', 400);
  if (file.size < 1 || file.size > 10 * 1024 * 1024) {
    return apiFailure('Photo must be between 1 byte and 10 MB.', 400);
  }
  const mimeType = file.type.toLowerCase();
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    return apiFailure('Use a JPEG, PNG or WebP image.', 415);
  }
  const requestedLanguage = form?.get('language');
  const language = isLanguage(requestedLanguage) ? requestedLanguage : principal.language;
  const result = await analyzeCropPhoto(Buffer.from(await file.arrayBuffer()), mimeType, language);
  if ('error' in result) {
    return apiFailure(
      result.error,
      'configured' in result && result.configured ? 502 : 501,
    );
  }
  return apiSuccess(result);
}
