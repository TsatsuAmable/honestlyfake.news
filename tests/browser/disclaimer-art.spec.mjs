import { expect, test } from '@playwright/test';

test('the original-report disclaimer has its own illustration without losing the deep link', async ({page}) => {
  await page.goto('/disclaimer/#technically-true');
  const card = page.locator('#technically-true');
  await expect(card.getByRole('heading', {name:'Technically true'})).toBeVisible();
  await expect(card.getByText(/isn.t an endorsement/)).toBeVisible();
  const art = card.getByRole('img', {name:/fact-checker/i});
  await expect(art).toBeVisible();
  await expect.poll(() => art.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
  const [image,section] = await Promise.all([art.boundingBox(),card.boundingBox()]);
  expect(image.width).toBeLessThanOrEqual(section.width - 16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await expect(page).toHaveURL(/#technically-true$/);
});
