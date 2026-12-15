import { test, expect } from '@playwright/test';

test('the comparison label fits beside Share in both states', async ({ page }) => {
  await page.goto('/cases/venezuela/');
  const toggle = page.locator('#compare > summary');
  await expect(toggle).toHaveText('Compare');
  await expect(toggle).toHaveAccessibleName('Compare with the source report');
  for (const open of [false, true]) {
    await expect(page.locator('#compare')).toHaveJSProperty('open', open);
    const geometry = await toggle.evaluate(summary => {
      const box = summary.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(summary);
      const textBoxes = [...range.getClientRects()];
      return {
        lines: textBoxes.length,
        left: Math.min(...textBoxes.map(r => r.left)) - box.left,
        right: box.right - Math.max(...textBoxes.map(r => r.right)),
        below: box.bottom - Math.max(...textBoxes.map(r => r.bottom)),
        markerLeft: summary.clientWidth - summary.scrollWidth,
        shareGap: summary.closest('.opening-actions').querySelector('.article-share > summary').getBoundingClientRect().left - box.right,
      };
    });
    expect(geometry.lines).toBe(1);
    expect(geometry.left).toBeGreaterThan(0);
    expect(geometry.right, 'leave space for the expand/collapse marker').toBeGreaterThanOrEqual(18);
    expect(geometry.below).toBeGreaterThan(0);
    expect(geometry.markerLeft).toBeGreaterThanOrEqual(0);
    expect(geometry.shareGap).toBeGreaterThanOrEqual(6);
    if (!open) await toggle.click();
  }
});

test('readers can reach the fair reading and verify the claim on narrow and wide screens', async ({ page }) => {
  await page.goto('/cases/ulez-price-cut/');
  const review = page.locator('#mistrust-editor');
  await expect(review).toBeHidden();
  await page.locator('#compare > summary').click();
  await page.getByRole('link', { name: /Mistrust the editor/ }).click();
  await expect(page).toHaveURL(/#mistrust-editor$/);
  await expect(review.getByRole('heading', { name: 'A fair reading' })).toBeVisible();
  await expect(review.getByRole('link', { name: /City Hall/ })).toHaveAttribute('href', /london.gov.uk/);
  await expect(review.getByRole('link', { name: /Report an error/ })).toHaveAttribute('href', /github.com/);
  expect(await review.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.goto('/cases/ulez-price-cut/#interpretation');
  await expect(review).toBeVisible();
});
