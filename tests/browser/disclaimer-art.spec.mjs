import { expect, test } from '@playwright/test';

test('the disclaimer illustration leaves both cards balanced and preserves the deep link', async ({page,isMobile}) => {
  await page.goto('/disclaimer/#technically-true');
  const original = page.locator('#technically-true');
  const fiction = page.locator('#honestly-fake');
  const title = page.getByRole('heading', {name:'Disclaimer',level:1});
  await expect(original.getByRole('heading', {name:'Technically true'})).toBeVisible();
  await expect(original.getByText(/isn.t an endorsement/)).toBeVisible();
  const art = page.getByRole('img', {name:/fact-checker/i});
  await expect(art).toBeVisible();
  await expect.poll(() => art.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
  const [image,heading,first,second] = await Promise.all([art.boundingBox(),title.boundingBox(),fiction.boundingBox(),original.boundingBox()]);
  if (isMobile) {
    expect(image.y).toBeGreaterThan(second.y + second.height);
  } else {
    expect(image.x).toBeGreaterThanOrEqual(heading.x + heading.width);
    expect(image.y + image.height).toBeLessThan(first.y);
    expect(Math.abs(first.y-second.y)).toBeLessThan(1);
    expect(Math.abs(first.height-second.height)).toBeLessThan(1);
  }
  expect(image.width).toBeLessThanOrEqual(240);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await expect(page).toHaveURL(/#technically-true$/);
});
