import { test, expect } from '@playwright/test';

const PHASE_MARKERS = {
  landing: 'GLOSS',
  onboard: 'ONBOARDING TOUR',
  identity: 'Identity',
  liveness: 'Liveness',
  env_scan: 'Environment',
  calibration: 'Calibration',
  interview: 'Interview',
};

for (const [phase, marker] of Object.entries(PHASE_MARKERS)) {
  test(`phase ${phase} navigates without crashing`, async ({ page }) => {
    const response = await page.goto(`/${phase}`);
    expect(response.ok()).toBe(true);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(300);
    const title = await page.title();
    expect(title.length).toBeGreaterThan(0);
  });
}

