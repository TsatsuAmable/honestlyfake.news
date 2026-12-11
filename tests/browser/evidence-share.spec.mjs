import { test, expect } from '@playwright/test';

const sharePage = '/share/venezuela/evidence-rescue/';
const destination = '/cases/venezuela/#evidence-rescue';

test('the pilot URL opens the Venezuela evidence card', async ({ page }) => {
  await page.goto(sharePage);
  await expect(page).toHaveURL(url => url.pathname + url.hash === destination);
  await expect(page.locator('details#compare')).toHaveJSProperty('open', true);
  await expect(page.locator('#evidence-rescue')).toBeInViewport();
});

test('the pilot has a usable link without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    expect((await page.goto(sharePage)).status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Who gets credit for lifting a restriction they imposed?' })).toBeVisible();
    const onward = page.getByRole('link', { name: 'Read the evidence in the Venezuela article' });
    await expect(onward).toHaveAttribute('href', destination);
    await onward.click();
    await expect(page).toHaveURL(url => url.pathname + url.hash === destination);
  } finally {
    await context.close();
  }
});
