import { apiFailure, apiSuccess } from '@backend/services/api-response';
import { databaseHealth } from '@backend/services/persistence';

export async function GET() {
  const database = await databaseHealth();
  if (database.configured && !database.reachable) {
    return apiFailure('Database is temporarily unavailable.', 503);
  }
  return apiSuccess({
    status: 'ok',
    service: 'kisanvaani-app',
    referenceDate: process.env.KISANVAANI_REFERENCE_DATE || '2026-12-01',
    database,
  });
}
