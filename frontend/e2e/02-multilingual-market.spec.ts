import { expect, test } from '@playwright/test';

test('farmer can ask a grounded Hindi market question', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Demo password').fill('kisanvaani-demo');
  await page.getByRole('button', { name: /Ramesh Patel.*Farmer.*F0001.*Indore/i }).click();

  await page.getByRole('button', { name: 'हिन्दी' }).click();
  await page.getByRole('textbox', { name: '' }).fill(
    'इंदौर मंडी में आज सोयाबीन का भाव क्या है?',
  );
  await page.getByRole('button', { name: 'Ask' }).click();

  await expect(page.getByRole('heading', { name: /₹4,850|4850/ }).first()).toBeVisible({ timeout: 10_000 });
});
