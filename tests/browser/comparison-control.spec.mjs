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

test('reader review spans the editorial grid and stacks in reading order on phones', async ({ page }) => {
  await page.goto('/cases/delhi-electoral-bonds/#mistrust-editor');
  const review = page.locator('#mistrust-editor');
  await expect(review).toBeVisible();
  const boxes = await page.evaluate(() => {
    const box = selector => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height };
    };
    return { review: box('#mistrust-editor'), comparison: box('#investigate'), fair: box('.reader-fair'), checks: box('.reader-checks') };
  });
  const { width } = page.viewportSize();
  expect(boxes.fair).not.toBeNull();
  expect(boxes.checks).not.toBeNull();
  expect(Math.abs(boxes.review.width - boxes.comparison.width)).toBeLessThan(3);
  if (width >= 944) {
    expect(Math.abs(boxes.fair.y - boxes.checks.y)).toBeLessThan(3);
    expect(boxes.checks.x).toBeGreaterThan(boxes.fair.x + boxes.fair.width - 1);
  } else {
    expect(boxes.checks.y).toBeGreaterThanOrEqual(boxes.fair.y + boxes.fair.height);
    expect(Math.abs(boxes.checks.x - boxes.fair.x)).toBeLessThan(2);
  }
});

test('the reader review starts collapsed on phones, stays open on desktop, and honours direct links', async ({ page }) => {
  await page.goto('/cases/delhi-electoral-bonds/');
  await page.locator('#compare > summary').click();
  const panel = page.locator('#reader-review-details');
  const summary = panel.locator(':scope > summary');
  const content = panel.locator('.reader-review-grid');
  if (page.viewportSize().width < 944) {
    await expect(panel).toHaveJSProperty('open', false);
    await expect(content).toBeHidden();
    await expect(summary).toBeVisible();
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(content).toBeVisible();
    await summary.click();
    await expect(content).toBeHidden();
    await page.getByRole('link', { name: /Mistrust the editor/ }).click();
    await expect(content).toBeVisible();
  } else {
    await expect(content).toBeVisible();
    await expect(summary).toBeHidden();
  }
  await page.goto('/cases/delhi-electoral-bonds/#mistrust-editor');
  await expect(content).toBeVisible();
});
