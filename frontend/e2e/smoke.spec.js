import { test, expect } from '@playwright/test';

test('frontend loads at the dev server', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(800);
  const title = await page.title();
  expect(title.length).toBeGreaterThan(0);
});

