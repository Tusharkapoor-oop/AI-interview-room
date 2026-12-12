import { test, expect } from '@playwright/test';

test('frontend dev server is reachable at root', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(500);
  const title = await page.title();
  expect(title.length).toBeGreaterThan(0);
});

test('onboard route renders content', async ({ page }) => {
  await page.goto('/onboard');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(700);
  const text = await page.locator('body').innerText();
  expect(text.length).toBeGreaterThan(0);
});

