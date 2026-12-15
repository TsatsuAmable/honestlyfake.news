import { expect, test } from '@playwright/test';

test('the disclaimer illustration spans the cards and follows the requested reading order', async ({page,isMobile}) => {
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
    expect(image.y).toBeGreaterThan(heading.y + heading.height);
    expect(image.y + image.height).toBeLessThan(first.y);
    expect(Math.abs(image.x - first.x)).toBeLessThan(1);
    expect(Math.abs(image.width - first.width)).toBeLessThan(1);
  } else {
    const corrections = await page.locator('.site-info-copy').boundingBox();
    expect(image.y).toBeGreaterThanOrEqual(corrections.y + corrections.height);
    expect(Math.abs(image.x - first.x)).toBeLessThan(1);
    expect(Math.abs(image.x + image.width - (second.x + second.width))).toBeLessThan(1);
    expect(Math.abs(first.y-second.y)).toBeLessThan(1);
    expect(Math.abs(first.height-second.height)).toBeLessThan(1);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await expect(page).toHaveURL(/#technically-true$/);
});
