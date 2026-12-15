import { test, expect } from '@playwright/test';

for (const slug of ['huawei-backup', 'delhi-electoral-bonds']) {
  test(`${slug}: quotes are plain text with separate action links`, async ({ page }) => {
    await page.goto(`/cases/${slug}/#investigate`);
    for (const card of await page.locator('.comparison-grid :is(.fictional,.original-panel)').all()) {
      const quote = card.locator('.comparison-quote');
      const source = await card.evaluate(el => el.classList.contains('original-panel'));
      const link = card.getByRole('link', { name: source ? 'Original source (opens in a new tab)' : 'In our story', exact: true });
      await expect(quote).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(quote).toHaveCSS('text-decoration-line', 'none');
      await expect(quote.locator('a,mark')).toHaveCount(0);
      await expect(link).toHaveCSS('text-decoration-line', 'underline');
      await expect(link.locator('svg[aria-hidden=true]')).toBeVisible();
      expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect((await link.boundingBox()).y).toBeGreaterThanOrEqual((await quote.boundingBox()).y + (await quote.boundingBox()).height - 1);
      if (source) {
        await expect(link).toHaveAttribute('href', /^https:/);
        await expect(link).toHaveAttribute('target', '_blank');
      } else {
        await expect(link).toHaveAttribute('href', /^#the-/);
      }
    }
  });

  test(`${slug}: desktop analysis is compact and the full reading remains reachable`, async ({ page }) => {
    await page.goto(`/cases/${slug}/#investigate`);
    const panel = page.locator('.analysis-panel').first();
    const more = panel.locator('details.analysis-more');
    const summary = more.locator(':scope > summary');
    const details = more.locator('.analysis-context');
    const review = page.locator('#mistrust-editor');
    const wide = page.viewportSize().width >= 944;
    await expect(panel.locator('.analysis-take')).toBeVisible();
    await expect(more).toHaveJSProperty('open', !wide);
    if (wide) {
      await expect(details).toBeHidden();
      const gap = await page.evaluate(() => {
        const margin = document.querySelector('.comparison-row:last-of-type .comparison-note').getBoundingClientRect();
        const review = document.querySelector('#mistrust-editor').getBoundingClientRect();
        return review.top - margin.bottom;
      });
      expect(gap).toBeLessThan(165);
      await summary.focus();
      await page.keyboard.press('Enter');
    }
    await expect(details).toBeVisible();
    await expect(more.getByText('The evidence', { exact: true })).toBeVisible();
    const panelId = await panel.getAttribute('id');
    await page.goto(`/cases/${slug}/#${panelId}`);
    await expect(more).toHaveJSProperty('open', true);
    await expect(details).toBeVisible();
    await expect(review).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
