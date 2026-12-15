import { expect, test } from '@playwright/test';

test('reader challenges appear under Mistrust the editor without publishing the demo', async ({ page }) => {
  await page.goto('/cases/venezuela/#mistrust-editor');
  const review = page.locator('#mistrust-editor');
  await expect(review.getByRole('heading', { name: 'A fair reading' })).toBeVisible();
  if (process.env.HFN_PREVIEW !== '1') {
    await expect(page.locator('[data-challenge-demo]')).toHaveCount(0);
    await expect(review.getByText('Example only, not a reader submission')).toHaveCount(0);
    return;
  }
  const panel = review.locator('#reader-challenges');
  await expect(panel).toBeVisible();
  const answer = panel.getByText(/The cited audit says sanctions likely contributed/);
  await expect(answer).toBeHidden();
  await panel.locator(':scope > summary').click();
  const header = panel.locator('#objection-preview-example > summary');
  await expect(header).toBeVisible();
  await expect(answer).toBeHidden();
  await header.click();
  await expect(answer).toBeVisible();
  await expect(panel.getByText('Example only, not a reader submission')).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Send a private challenge' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('a reader-objection link opens the comparison and both nested panels', async ({ page }) => {
  test.skip(process.env.HFN_PREVIEW !== '1', 'the example only exists in preview');
  await page.goto('/cases/venezuela/#objection-preview-example');
  await expect(page.locator('#compare')).toHaveJSProperty('open', true);
  await expect(page.locator('#reader-review-details')).toHaveJSProperty('open', true);
  await expect(page.locator('#reader-challenges')).toHaveJSProperty('open', true);
  await expect(page.locator('#objection-preview-example')).toHaveJSProperty('open', true);
});
