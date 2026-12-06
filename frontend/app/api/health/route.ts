import { apiSuccess } from '@backend/services/api-response';

export async function GET() {
  return apiSuccess({
    status: 'ok',
    service: 'kisanvaani-app',
    referenceDate: process.env.KISANVAANI_REFERENCE_DATE || '2026-12-01',
  });
}
