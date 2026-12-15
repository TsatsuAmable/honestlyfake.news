import { test, expect } from '@playwright/test';

for (const slug of ['huawei-backup', 'delhi-electoral-bonds']) {
  test(`${slug}: linked comparison quotes sit directly on their cards`, async ({ page }) => {
    await page.goto(`/cases/${slug}/#investigate`);
    for (const anchor of await page.locator('.comparison-grid .quote-link').all()) {
      const mark = anchor.locator('mark');
      await expect(mark).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(anchor).toHaveCSS('text-decoration-line', 'underline');
      await expect(anchor.locator('.quote-direction')).toBeVisible();
      if (page.viewportSize().width >= 944) {
        await anchor.hover();
        await expect(mark).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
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
