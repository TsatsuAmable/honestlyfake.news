import { test, expect } from '@playwright/test';

import { readdirSync, readFileSync } from 'node:fs';

const sharePage = '/share/venezuela/evidence-rescue/';
const destination = '/cases/venezuela/#evidence-rescue';
const casesDir = 'src/content/cases';
for (const file of readdirSync(casesDir).filter(name => name.endsWith('.json'))) {
  const slug = file.slice(0, -5);
  const story = JSON.parse(readFileSync(casesDir + '/' + file, 'utf8'));
  if (story.editorial.status !== 'approved') continue;
  test(`each evidence share for ${slug} opens its matching card`, async ({ page, request }) => {
    for (const point of story.points) {
      const target = 'evidence-' + point.id;
      const path = `/share/${slug}/${target}/`;
      const articlePath = `/cases/${slug}/#${target}`;
      const metadata = await request.get(path);
      expect(metadata.ok()).toBeTruthy();
      const imageUrl = (await metadata.text()).match(/property="og:image" content="([^"]+)"/)?.[1];
      const image = await request.get(new URL(imageUrl).pathname);
      expect(image.headers()['content-type']).toContain('image/jpeg');
      expect((await image.body()).subarray(0, 3)).toEqual(Buffer.from([255, 216, 255]));
      await page.goto(path);
      await expect(page).toHaveURL(url => url.pathname + url.hash === articlePath);
      await expect(page.locator('details#compare')).toHaveJSProperty('open', true);
      const evidence = page.locator('#' + target);
      await expect(evidence.getByRole('heading', { name: point.question, exact: true })).toBeVisible();
      await expect(evidence).toBeInViewport();
      await expect(evidence.locator('[data-share]')).toHaveAttribute('data-whatsapp-preview', path);
    }
  });
}

test('the pilot has a usable link without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    expect((await page.goto(sharePage)).status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Who gets credit for lifting a restriction they imposed?' })).toBeVisible();
    const onward = page.getByRole('link', { name: 'Read the evidence in the article' });
    await expect(onward).toHaveAttribute('href', destination);
    await onward.click();
    await expect(page).toHaveURL(url => url.pathname + url.hash === destination);
  } finally {
    await context.close();
  }
});

test('legacy section links still open the right section without a Share button', async ({ page }) => {
  for (const target of ['compare', 'investigate', 'interpretation', 'toolkit']) {
    // Open a clean page each time to exercise a directly received share URL.
    await page.goto('about:blank');
    await page.goto('/cases/venezuela/#' + target);
    const section = page.locator('#' + target);
    await expect(page.locator('details#compare')).toHaveJSProperty('open', true);
    await expect(section).toBeInViewport();
    await expect(page.locator(`[data-share="${target}"]`)).toHaveCount(0);
    if (target === 'interpretation') await expect(section).toHaveJSProperty('open', true);
  }
});
