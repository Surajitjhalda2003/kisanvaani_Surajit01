import { expect, test } from '@playwright/test';

test('sign-in creates a farmer workspace session', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Choose an account' })).toBeVisible();

  await page.getByLabel('Demo password').fill('kisanvaani-demo');
  await page.getByRole('button', { name: /Ramesh Patel.*Farmer.*F0001.*Indore/i }).click();

  await expect(page.getByRole('heading', { name: 'Ask KisanVaani' })).toBeAttached();
  const session = await page.evaluate(async () => {
    const response = await fetch('/api/session');
    return { status: response.status, body: await response.json() };
  });
  expect(session.status).toBe(200);
  expect(session.body.error).toBeNull();
  expect(session.body.data.principal.id).toBe('F0001');
  expect(session.body.requestId).toBeTruthy();
});
