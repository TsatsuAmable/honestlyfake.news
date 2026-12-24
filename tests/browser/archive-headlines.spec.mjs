import { expect, test } from '@playwright/test';

const headline = '#arc-results .arc-story h2 a';

test('archive card headlines are bold links without underlines', async ({ page }) => {
  await page.goto('/archive/');
  const first = page.locator(headline).first();
  await expect(first).toBeVisible();
  await expect(first).toHaveAttribute('href', /\/(?:cases|analysis)\//);
  await expect(first).toHaveCSS('font-weight', '700');
  await expect(first).toHaveCSS('text-decoration-line', 'none');
  if (!(await page.evaluate(() => matchMedia('(hover: none)').matches))) {
    await first.hover();
    await expect(first).toHaveCSS('text-decoration-line', 'none');
  }
  await page.keyboard.press('Tab');
  await first.focus();
  await expect(first).toBeFocused();
  await expect(first).toHaveCSS('outline-style', 'solid');
  await expect(first).toHaveCSS('outline-width', '3px');
});

test('search-generated archive headline links use the same style', async ({ page }) => {
  await page.goto('/archive/?q=huawei');
  const results = page.locator(headline);
  await expect(results).toHaveCount(1);
  await expect(results.first()).toContainText(/huawei/i);
  await expect(results.first()).toHaveCSS('text-decoration-line', 'none');
  await expect(results.first()).toHaveAttribute('href', /\/cases\/huawei-backup\//);
});
