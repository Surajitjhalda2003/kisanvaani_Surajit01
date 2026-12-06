import { describe, expect, it } from 'vitest';
import { apiFailure, apiSuccess } from '@backend/services/api-response';

describe('API response contract', () => {
  it('uses the same envelope for successful and failed JSON responses', async () => {
    const success = await apiSuccess({ answer: 42 }).json();
    const failureResponse = apiFailure('Sign in first.', 401);
    const failure = await failureResponse.json();

    expect(success).toMatchObject({ data: { answer: 42 }, error: null });
    expect(success.requestId).toEqual(expect.any(String));
    expect(failureResponse.status).toBe(401);
    expect(failure).toMatchObject({
      data: null,
      error: { code: 'unauthorized', message: 'Sign in first.' },
    });
    expect(failure.requestId).toEqual(expect.any(String));
  });
});
