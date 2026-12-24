import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const slug = 'belize-71-days';
const article = JSON.parse(readFileSync('src/content/cases/analysis/' + slug + '.json', 'utf8'));
const visible = process.env.HFN_PREVIEW === '1' || article.editorial.status === 'approved';
const path = '/analysis/' + slug + '/';

test('the two reports stay together from the homepage to the reader check', async ({ page }) => {
  test.skip(!visible, 'Draft is excluded from this build');
  await page.goto('/');
  await page.getByRole('link', { name: article.title, exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === path);
  const links = page.locator('main .report-title');
  const replies = page.locator('main blockquote');
  for (const [i, report] of article.reports.entries()) {
    await expect(links.nth(i)).toHaveAttribute('href', report.url);
    await expect(links.nth(i)).toContainText(report.title);
    await expect(replies.nth(i)).toContainText(report.reply.quote);
  }
  const [a,b] = await Promise.all([links.first().boundingBox(), links.last().boundingBox()]);
  if (page.viewportSize().width < 700) {
    expect(b.y).toBeGreaterThan(a.y);
    expect(b.y).toBeLessThan((await page.locator('.action').first().boundingBox()).y);
  } else {
    expect(b.x).toBeGreaterThan(a.x);
    expect(Math.abs(a.y - b.y)).toBeLessThan(2);
  }
  const toggle = page.locator('#reader-review-details summary');
  if (await toggle.isVisible()) await toggle.click();
  await expect(page.locator('#reader-review-details')).toHaveJSProperty('open', true);
  await expect(page.getByRole('link', {name: article.readerReview.check.sourceLabel})).toHaveAttribute('href', article.readerReview.check.sourceUrl);
  await page.goto(path + '#share-limits');
  await expect(page.locator('#share-limits')).toBeInViewport();
  await page.locator('#share-limits summary').click();
  await expect(page.locator('#share-limits [data-share]')).toHaveJSProperty('open', true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#share-limits [data-share]')).toHaveJSProperty('open', false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await page.goto('/archive/?q=Fonseca');
  const result = page.locator('#arc-results li').filter({ has: page.locator('a[href="' + path + '"]') });
  await expect(result).toContainText('Media analysis');
});

test('both headlines, the local reporting and the limits are readable without scripts', async ({ browser, baseURL, viewport }) => {
  test.skip(!visible, 'Draft is excluded from this build');
  const context = await browser.newContext({ baseURL, viewport, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(path);
    await expect(page.locator('main .report-title')).toHaveCount(2);
    await expect(page.getByRole('link', { name: /News Five/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Where the comparison stops' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'The view from Belize' })).toBeVisible();
  } finally {
    await context.close();
  }
});
