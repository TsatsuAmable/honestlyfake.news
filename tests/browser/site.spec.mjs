import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';

const caseDir = new URL('../../src/content/cases/', import.meta.url);
const art = JSON.parse(readFileSync(new URL('../../src/data/article-art.json', import.meta.url), 'utf8'));
const published = readdirSync(caseDir).filter(name => name.endsWith('.json')).sort()
  .map(name => ({
    slug: name.slice(0, -5),
    data: JSON.parse(readFileSync(new URL(name, caseDir), 'utf8')),
  }))
  .filter(({ data }) => data.editorial.status === 'approved');
const plainText = parts => parts.map(part => part.text).join('');
const homepageCard = '[data-case]';

async function expectNoHorizontalScroll(page) {
  await expect.poll(() => page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth
  )).toBeLessThanOrEqual(1);
}

test('homepage shows its masthead and gets to the stories promptly', async ({ page, isMobile }) => {
  await page.goto('/');
  const masthead = page.locator('.brand-sidebar');
  await expect(masthead.getByRole('link', { name: 'honestlyfake.news' })).toBeVisible();
  const setup = masthead.getByRole('link', { name: /Honestly fake/ });
  const payoff = masthead.getByRole('link', { name: /Technically true/ });
  await expect(setup).toBeVisible();
  await expect(payoff).toBeVisible();
  const a = await setup.boundingBox();
  const b = await payoff.boundingBox();
  expect(Math.abs(a.y - b.y), 'the two halves of the tagline stay on the same row').toBeLessThan(9);

  const firstCard = page.locator(homepageCard).first();
  await expect(firstCard.getByRole('heading')).toBeInViewport();
  const cardTop = (await firstCard.boundingBox()).y;
  expect(cardTop, 'navigation should not push the first story down').toBeLessThan(isMobile ? 240 : 320);

  if (isMobile) {
    const archiveLink = page.getByRole('link', { name: 'Search and browse stories' });
    await expect(archiveLink).toBeVisible();
    await expect(archiveLink.locator('svg')).toBeVisible();
    const target = await archiveLink.boundingBox();
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.height).toBeGreaterThanOrEqual(44);
    const mark = await masthead.getByRole('link', { name: 'honestlyfake.news' }).boundingBox();
    const tagline = await masthead.locator('.tag').boundingBox();
    expect(target.y + target.height / 2).toBeGreaterThan(mark.y + mark.height);
    expect(Math.abs(target.y + target.height / 2 - tagline.y - tagline.height / 2)).toBeLessThan(4);
    expect(target.x).toBeGreaterThanOrEqual(tagline.x + tagline.width);
    await expect(archiveLink).toHaveCSS('border-top-width', '0px');
    await expect(archiveLink).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(page.getByRole('searchbox', { name: 'Find a story' })).toBeHidden();
  } else {
    await expect(page.getByRole('link', { name: 'Search and browse stories' })).toBeHidden();
    await expect(page.getByRole('searchbox', { name: 'Find a story' })).toBeVisible();
    const mark = masthead.getByRole('link', { name: 'honestlyfake.news' });
    const clearance = await mark.evaluate(e => {
      const range = document.createRange();
      range.selectNodeContents(e);
      return e.closest('aside').getBoundingClientRect().right - range.getBoundingClientRect().right;
    });
    expect(clearance, 'wordmark must not run into the divider').toBeGreaterThan(8);
    const bubbleClearance = await masthead.locator('.tag').evaluate(e =>
      e.closest('aside').getBoundingClientRect().right - e.getBoundingClientRect().right
    );
    expect(bubbleClearance, 'the one-line bubble stays clear of the divider').toBeGreaterThan(6);
  }
  await expectNoHorizontalScroll(page);
});

test('story-card tag pills use red fill and white text when interacted with', async ({ page, isMobile }) => {
  await page.goto('/');
  const tag = page.locator(`${homepageCard} .topics a`).first();
  await expect(tag).toHaveCSS('text-decoration-line', 'none');
  await expect(tag).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  if (!isMobile) {
    await tag.hover();
    await expect(tag).toHaveCSS('background-color', 'rgb(150, 48, 33)');
    await expect(tag).toHaveCSS('color', 'rgb(255, 255, 255)');
    await page.mouse.move(0, 0);
    await tag.focus();
    await expect(tag).toHaveCSS('outline-style', 'solid');
    await expect(tag).toHaveCSS('outline-width', '2px');
  } else {
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('DOM.enable');
    await devtools.send('CSS.enable');
    const { root } = await devtools.send('DOM.getDocument');
    const { nodeId } = await devtools.send('DOM.querySelector', { nodeId: root.nodeId, selector: `${homepageCard} .topics a` });
    await devtools.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] });
    await expect(tag).toHaveCSS('background-color', 'rgb(150, 48, 33)');
    await expect(tag).toHaveCSS('color', 'rgb(255, 255, 255)');
  }
});

test('story-card tags open the archive with exact matches and a removable filter', async ({ page, isMobile }) => {
  await page.goto('/');
  const catalog = await (await page.request.get('/archive/catalog.json')).json();
  const tag = 'Public policy';
  const tagLink = page.locator(`${homepageCard} .topics`).getByRole('link', { name: tag, exact: true }).first();
  await expect(tagLink).toBeVisible();
  if (isMobile) await tagLink.tap();
  else {
    await tagLink.focus();
    await tagLink.press('Enter');
  }
  await expect(page).toHaveURL(url => url.pathname === '/archive/' && url.searchParams.get('theme') === tag);
  const matches = catalog.filter(story => story.themes.includes(tag));
  await expect(page.locator('#arc-status')).toHaveText(`${matches.length} stories found.`);
  const headlines = page.locator('#arc-results h2 a');
  await expect(headlines).toHaveCount(matches.length);
  expect((await headlines.evaluateAll(links => links.map(link => link.getAttribute('href')))).sort())
    .toEqual(matches.map(story => story.href).sort());
  const remove = page.getByRole('link', { name: 'Remove theme: ' + tag });
  await expect(remove).toBeVisible();
  await expectNoHorizontalScroll(page);
  await remove.click();
  await expect(page).toHaveURL(url => url.pathname === '/archive/' && !url.searchParams.has('theme'));
  await expect(page.locator('#arc-applied')).toBeHidden();
  await expect(headlines).toHaveCount(Math.min(20, catalog.length));
});

test('archive search finds a story by its real-world subject', async ({ page, isMobile }) => {
  await page.goto('/');
  if (isMobile) {
    await page.getByRole('link', { name: 'Search and browse stories' }).click();
    await expect(page).toHaveURL(/\/archive\//);

  }
  const search = page.getByRole('searchbox', { name: isMobile ? 'Search & filter' : 'Find a story' });
  await search.fill('Chagos');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/archive\/\?.*\bq=Chagos/);
  await expect(page.locator('#arc-status')).toContainText(/stor(?:y|ies) found/i);
  const match = page.locator('#arc-results a[href="/cases/island-return-agreement/"]');
  await expect(match).toBeVisible();
  await expect(match).not.toContainText(/Chagos/i);
  await expectNoHorizontalScroll(page);
  await match.click();
  await expect(page).toHaveURL(/\/cases\/island-return-agreement\//);
});

for (const { slug, data } of published) {
  test('shared article layout and comparison links work: ' + slug, async ({ page, isMobile }) => {
    await page.goto('/cases/' + slug + '/');
    const opening = page.locator('.opening');
    const satireLabel = opening.locator('article > .label');
    await expect(satireLabel).toBeVisible();
    await expect(satireLabel).toHaveText('Satire · From a parallel universe');
    await expect(opening.getByRole('heading', { level: 1 })).toHaveText(data.title);
    await expect(opening.locator('.standfirst')).toHaveText(data.standfirst);
    await expect(opening.locator('article > p:not(.label):not(.standfirst):not(.source-line)'))
      .toHaveText(data.paragraphs.map(plainText));

    const sourceLine = opening.locator('.source-line');
    await expect(sourceLine.getByRole('link')).toHaveAttribute('href','#compare');
    await expect(sourceLine).toContainText(data.source.publication);
    await expect(sourceLine.locator('time')).toHaveAttribute('datetime',data.editorial.approvedAt);
    const illustration = art[slug] ?? data.illustration;
    expect(illustration, 'approved articles have lead art').toBeDefined();
    const lead = opening.getByRole('img', { name: illustration.alt });
    await expect(lead).toBeVisible();
    await expect.poll(() => lead.evaluate(e => e.complete && e.naturalWidth > 0)).toBe(true);

    const comparison = page.locator('details#compare');
    await expect(comparison.getByRole('heading', { name: 'The original reporting' })).toBeHidden();
    await comparison.getByText('Compare', { exact: true }).click();
    await expect(comparison.getByRole('heading', { name: 'The original reporting' })).toBeVisible();
    for (const { id } of data.points) {
      await expect(comparison.locator('#share-' + id)).toBeVisible();
    }
    const point = data.points[0];
    const row = comparison.locator('#share-' + point.id);
    const original = row.locator('.original-panel');
    const fictional = row.locator('.fictional');
    const source = original.getByRole('link', { name: 'Original source (opens in a new tab)', exact: true });
    await expect(source).toHaveAttribute('href', point.sourceUrl);
    await expect(source).toHaveAttribute('target', '_blank');
    const left = await fictional.boundingBox();
    const right = await original.boundingBox();
    if (isMobile && Math.max(point.fictionQuote.length, point.sourceQuote.length) > 100) {
      expect(right.y).toBeGreaterThan(left.y);
    } else {
      expect(right.x).toBeGreaterThan(left.x);
    }
    await fictional.getByRole('link', { name: 'In our story', exact: true }).click();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#the-' + point.id);
    await expect(page.locator('#the-' + point.id)).toBeInViewport();

    const footer = page.locator('.site-footer-inner');
    await expect(footer.getByRole('link', { name: 'Methods & screening log' })).toBeVisible();
    if (!isMobile) {
      expect((await footer.boundingBox()).width).toBeGreaterThan((await opening.boundingBox()).width);
    }
    await expectNoHorizontalScroll(page);
  });
}

test.describe('story recommendations without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('readers can reach another published story from before the footer', async ({ page }) => {
    const current = published[0]?.slug;
    test.skip(!current || published.length < 2, 'Requires two published stories');
    await page.goto('/cases/' + current + '/');
    const panel = page.getByRole('navigation', { name: 'More stories' });
    await expect(panel.getByRole('heading', { name: 'More stories', level: 2 })).toBeVisible();
    const cardLinks = panel.getByRole('link');
    await expect(cardLinks).toHaveCount(Math.min(3, published.length - 1));
    const articleBottom = (await page.locator('main').boundingBox()).y + (await page.locator('main').boundingBox()).height;
    const { y, height } = await panel.boundingBox();
    const footerTop = (await page.locator('footer').boundingBox()).y;
    expect(y).toBeGreaterThanOrEqual(articleBottom);
    expect(y + height).toBeLessThanOrEqual(footerTop);
    await expectNoHorizontalScroll(page);
    const rail = panel.locator('.story-rail');
    await expect(cardLinks.locator('img')).toHaveCount(await cardLinks.count());
    const firstImage = cardLinks.first().locator('img');
    await firstImage.scrollIntoViewIfNeeded();
    await expect.poll(() => firstImage.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    const blurbs = await cardLinks.locator('.card-teaser').allTextContents();
    expect(blurbs.every(text => text.trim().length >= 30 && !text.startsWith('From the office'))).toBe(true);
    if (await cardLinks.count() > 1) {
      if (page.viewportSize().width < 600) {
        const peek = await rail.boundingBox();
        const second = await cardLinks.nth(1).boundingBox();
        expect(second.x).toBeLessThan(peek.x + peek.width);
        expect(second.x + second.width).toBeGreaterThan(peek.x + peek.width);
        await rail.focus();
        await page.keyboard.press('ArrowRight');
        await expect.poll(() => rail.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
        await cardLinks.last().focus();
      } else {
        expect(await rail.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThan(2);
      }
    }
    const next = await cardLinks.first().getAttribute('href');
    expect(next).not.toBe('/cases/' + current + '/');
    await cardLinks.first().click();
    await expect(page).toHaveURL(next);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

test('keyboard can skip the masthead on each public template', async ({ page }) => {
  for (const route of ['/', '/archive/', '/cases/venezuela/', '/methods/']) {
    await page.goto(route);
    const link = page.getByRole('link', { name: 'Skip to content' });
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  }
});

test('missing article routes offer a way back to the archive', async ({ page, isMobile }) => {
  const response = await page.goto('/cases/missing-article-for-test/');
  expect(response.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('404: Page not found');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Missing page referred to another department');
  const drawing = page.locator('img.missing-spot');
  await expect(drawing).toBeVisible();
  await expect.poll(() => drawing.evaluate(e => e.naturalWidth)).toBeGreaterThan(0);
  const art = await drawing.boundingBox();
  expect(art.width).toBeGreaterThanOrEqual(isMobile ? 125 : 160);
  expect(art.width).toBeLessThanOrEqual(260);
  if (isMobile) {
    const standfirst = await page.locator('.missing .standfirst').boundingBox();
    const body = await page.getByText('Asked why the link was there,', { exact: false }).boundingBox();
    expect(art.x + art.width).toBeLessThan(standfirst.x);
    expect(Math.abs((art.y + art.height / 2) - (standfirst.y + standfirst.height / 2))).toBeLessThan(4);
    expect(body.y).toBeGreaterThanOrEqual(Math.max(art.y + art.height, standfirst.y + standfirst.height));
  }
  await expectNoHorizontalScroll(page);
  const comparison = page.locator('.missing-comparison');
  const cards = comparison.locator('.panel');
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText('Honestly fake');
  await expect(cards.nth(1)).toContainText('Technically true');
  await expect(cards.nth(0)).toHaveClass(/\bfictional\b/);
  await expect(cards.nth(1)).toHaveClass(/\boriginal-panel\b/);
  const postscript = page.locator('p.missing-postscript');
  await expect(postscript.locator('strong')).toHaveText('P.S.');
  await expect(postscript).toContainText('Officials promised an inquiry into why you clicked the link.');
  expect(await postscript.evaluate(e => !!(e.previousElementSibling?.classList.contains('missing-comparison')))).toBe(true);
  await expect(comparison.getByText('The server answered.', { exact: true })).toBeVisible();
  await expect(comparison.getByText('The matter is resolved.', { exact: true })).toBeVisible();
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Honestly fake: about the fiction' })).toHaveAttribute('href', '/disclaimer/#honestly-fake');
  await page.getByRole('link', { name: 'Browse all stories' }).click();
  await expect(page).toHaveURL(/\/archive\/$/);
});

test('archive sidebar links provide roomy tap targets on desktop', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The methods sidebar link is desktop-only');
  await page.goto('/archive/');
  const methodsLink = page.getByRole('navigation', { name: 'Browse stories' })
    .getByRole('link', { name: 'How we choose stories' });
  expect((await methodsLink.boundingBox()).height).toBeGreaterThanOrEqual(44);
});

test('article header search sits beside the tagline and opens the archive', async ({ page }) => {
  await page.goto('/cases/venezuela/');
  const header = page.locator('.brand-header');
  const search = header.getByRole('link', { name: 'Search and browse stories' });
  await expect(search).toBeVisible();
  await expect(search.locator('svg')).toBeVisible();
  const target = await search.boundingBox();
  const tag = await header.locator('.tag').boundingBox();
  // The printed bubble is tilted. Measure the normal-flow rows, not the
  // painted vertical displacement from that intentional rotation.
  const rowOffset = await header.locator('.tag').evaluate(tag => {
    const setup = tag.querySelector('.tag-setup');
    const payoff = tag.querySelector('.tag-payoff');
    if (setup.offsetParent !== payoff.offsetParent) throw new Error('Tagline halves must share a layout reference');
    return Math.abs(setup.offsetTop - payoff.offsetTop);
  });
  expect(rowOffset, 'the tagline must stay on one layout row').toBeLessThanOrEqual(1);
  expect(target.x).toBeGreaterThanOrEqual(tag.x + tag.width);
  expect(Math.abs(target.y + target.height / 2 - tag.y - tag.height / 2)).toBeLessThan(4);
  expect(target.width).toBeGreaterThanOrEqual(44);
  expect(target.height).toBeGreaterThanOrEqual(44);
  await expectNoHorizontalScroll(page);
  await expect(page.locator('#compare')).not.toHaveAttribute('open', '');
  await search.focus();
  await expect(search).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/archive\/$/);
  await expect(page.getByRole('searchbox', { name: 'Search & filter' })).toBeVisible();
});

test('a key source is available without expanding the rest of the evidence', async ({ page }) => {
  await page.goto('/cases/venezuela/#evidence-rescue');
  const panel = page.locator('#evidence-rescue');
  const fullEvidence = panel.locator('.analysis-sources');
  const source = panel.getByRole('link', { name: 'U.S. Treasury oil licence (General License 46A)' });
  await expect(source).toBeVisible();
  await expect(source).toHaveAttribute('href', 'https://ofac.treasury.gov/media/935001/download?inline=');
  await expect(fullEvidence).toBeVisible();
  await expect(fullEvidence.getByRole('link', { name: 'Treasury’s downstream guidance' })).toBeVisible();
  await expect(source).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test('homepage shows eight desktop cards and keeps the six-card mobile limit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const cards = page.locator(homepageCard);
  const desktopCount = Math.min(published.length, 8);
  await expect(cards.filter({ visible: true })).toHaveCount(desktopCount);
  await expectNoHorizontalScroll(page);
  await expect(page.locator('#home-archive').filter({ visible: true })).toHaveCount(published.length > 8 ? 1 : 0);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(cards.filter({ visible: true })).toHaveCount(Math.min(published.length, 6));
  await expect(page.locator('#home-archive').filter({ visible: true })).toHaveCount(published.length > 6 ? 1 : 0);
  await expectNoHorizontalScroll(page);
});

test('three newest desktop leads share a row and alone carry the artwork', async ({ page, isMobile }) => {
  const artRequests = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/illustrations/')) artRequests.push(request.url());
  });
  await page.goto('/');
  const leads = page.locator('[data-case][data-lead]');
  await expect(leads).toHaveCount(3);
  await expect(page.locator('[data-case]:not([data-lead]) picture')).toHaveCount(0);
  if (isMobile) {
    await expect(leads.locator('picture').filter({ visible: true })).toHaveCount(0);
    expect(artRequests).toEqual([]);
  } else {
    for (const img of await leads.locator('img').all()) {
      await expect(img).toBeVisible();
      await expect.poll(() => img.evaluate(el => el.complete && el.naturalWidth > 1)).toBe(true);
    }
    const leadBoxes = await Promise.all((await leads.all()).map(card => card.boundingBox()));
    const below = await page.locator('[data-case]:not([data-lead])').first().boundingBox();
    expect(leadBoxes.every(box => box.y === leadBoxes[0].y)).toBe(true);
    expect(leadBoxes.every(box => box.width > below.width && box.y < below.y)).toBe(true);
  }
  await expectNoHorizontalScroll(page);
});

test('lead images and bold headlines link to different destinations', async ({ page, isMobile }) => {
  await page.goto('/');
  const card = page.locator(homepageCard).first();
  const headline = card.getByRole('heading').getByRole('link');
  await expect(headline).toHaveAttribute('href', /\/cases\/[^/]+\/$/);
  await expect(headline).toHaveCSS('text-decoration-line', 'none');
  const imageLink = card.getByRole('link', { name: /^Enlarge image for / });
  if (isMobile) {
    await expect(imageLink).toHaveCount(0);
  } else {
    await expect(page.getByRole('link', { name: /^Enlarge image for / })).toHaveCount(3);
    await expect(imageLink.getByText('Enlarge image')).toBeVisible();
    const href = await imageLink.getAttribute('href');
    expect(href).toMatch(/\/illustrations\/.+\.jpg$/);
    await imageLink.focus();
    await expect(imageLink).toBeFocused();
    await imageLink.press('Enter');
    await expect(page).toHaveURL(new URL(href, 'http://127.0.0.1:4173').href);
    await page.goBack();
    await headline.click();
    await expect(page).toHaveURL(/\/cases\/[^/]+\/$/);
  }
});

test('homepage and archive use the same compact teaser', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: page.viewportSize().width, height: 640 });
  await page.goto('/');
  const cards = page.locator('[data-case]');
  const first = cards.first();
  const headline = await first.getByRole('heading').innerText();
  const teaser = await first.locator('.listing-teaser').innerText();
  expect(teaser.length).toBeLessThanOrEqual(130);
  if (isMobile && await cards.count() > 1) {
    await expect(cards.nth(1).getByRole('heading')).toBeInViewport();
  }
  await page.goto('/archive/');
  const row = page.locator('#arc-results li').filter({ has: page.getByRole('heading', { name: headline, exact: true }) });
  await expect(row.locator('p')).toHaveText(teaser);
});

test('dated cards show one primary region and keep all archive filters', async ({ page }) => {
  const primaryRegions = {
    'cuba-tariff-order': 'Latin America & Caribbean',
    'island-return-agreement': 'Africa',
    'namibia-hall': 'Africa',
    'venezuela': 'Latin America & Caribbean',
    'wine-duties': 'Oceania',
  };
  async function check(metadata, { slug, data }) {
    await expect(metadata).toBeVisible();
    await expect(metadata.locator('time')).toHaveAttribute('datetime', data.editorial.approvedAt);
    await expect(metadata.locator('time')).toHaveText(new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(data.editorial.approvedAt)));
    const regions = data.regions ?? [];
    if (regions.length) await expect(metadata.locator('.card-regions')).toHaveText(primaryRegions[slug] ?? regions[0]);
    else await expect(metadata.locator('.card-regions')).toHaveCount(0);
  }
  await page.goto('/');
  for (const card of await page.locator(homepageCard).filter({ visible: true }).all()) {
    const href = await card.getByRole('heading').getByRole('link').getAttribute('href');
    const story = published.find(({ slug }) => href.endsWith('/' + slug + '/'));
    if (story) await check(card.locator('.card-date'), story);
  }
  await expectNoHorizontalScroll(page);

  const multiRegion = published.find(({ slug }) => slug === 'wine-duties');
  for (const url of ['/archive/', '/archive/?region=' + encodeURIComponent(multiRegion.data.regions[0])]) {
    await page.goto(url);
    if (url.includes('?')) await expect(page.locator('#arc-status')).toContainText('found.');
    const row = page.locator('#arc-results > li').filter({ has: page.getByRole('link', { name: multiRegion.data.title, exact: true }) });
    await check(row.locator('.card-date'), multiRegion);
    await expectNoHorizontalScroll(page);
  }
});

test('archive art appears beside desktop stories without downloading it on phones', async ({ page, isMobile }) => {
  const imageRequests = [];
  page.on('request', req => {
    if (req.resourceType() === 'image' && new URL(req.url()).pathname.includes('/illustrations/')) imageRequests.push(req.url());
  });
  for (const url of ['/archive/', '/archive/?q=Chagos']) {
    await page.goto(url);
    if (url.includes('?')) await expect(page.locator('#arc-status')).toContainText('found.');
    const rows = page.locator('#arc-results > li').filter({ has: page.locator('a[href^="/cases/"]') });
    const row = rows.first();
    await expect(row).toBeVisible();
    const img = row.locator('.arc-thumb img');
    if (isMobile) {
      await expect(img).toBeHidden();
      expect(imageRequests).toEqual([]);
    } else {
      await expect(rows.locator('.arc-thumb img')).toHaveCount(await rows.count());
      await expect(img).toBeVisible();
      await expect.poll(() => img.evaluate(e => e.naturalWidth)).toBeGreaterThan(1);
      await expect(img).toHaveAttribute('alt', '');
      const art = await img.boundingBox();
      const text = await row.locator('.arc-story').boundingBox();
      expect(art.x + art.width).toBeLessThanOrEqual(text.x);
      expect(text.x - art.x - art.width).toBeLessThanOrEqual(24);
      expect(art.width).toBeLessThanOrEqual(160);
    }
    await expectNoHorizontalScroll(page);
  }
});

test('archive distinguishes filters that excluded matches from words with no matches', async ({ page }) => {
  await page.goto('/archive/?q=Chagos&region=Asia&theme=Security&p=7');
  const applied = page.getByRole('region', { name: 'Active filters' });
  const empty = page.locator('#arc-empty');
  await expect(applied.getByRole('link', { name: 'Remove region: Asia' })).toBeVisible();
  await expect(applied.getByRole('link', { name: 'Remove theme: Security' })).toBeVisible();
  await expect(page.locator('#arc-status')).toHaveText('No stories match these filters.');
  await expect(empty).toContainText('However, we are pleased to report that not a single story got through.');
  const art = empty.locator('svg.arc-empty-art');
  const detective = empty.locator('.arc-empty-detective');
  await expect(detective).toBeHidden();
  await expect(detective).not.toHaveAttribute('src', /./);
  if (page.viewportSize().width >= 375) await expect(art).toBeVisible();
  else await expect(art).toBeHidden();
  await expect(art).toHaveAttribute('aria-hidden', 'true');
  await expect(empty.getByRole('link', { name: 'Clear filters' })).toBeInViewport();
  await expectNoHorizontalScroll(page);
  await applied.getByRole('link', { name: 'Remove region: Asia' }).click();
  await expect(page.locator('#arc-status')).toContainText('found.');
  await expect(page).toHaveURL(/\?q=Chagos&theme=Security$/);
  await page.goBack();
  await expect(page.locator('#arc-status')).toHaveText('No stories match these filters.');
  await page.reload();
  await empty.getByRole('link', { name: 'Clear filters', exact: true }).click();
  await expect(page).toHaveURL(/\?q=Chagos$/);
  await expect(page.locator('#arc-results a[href="/cases/island-return-agreement/"]')).toBeVisible();

  // A valid search with an excluded match needs a different remedy from a search with no matches anywhere.
  await page.goto('/archive/');
  const search = page.getByRole('searchbox');
  await search.fill('lalaland');
  await search.press('Enter');
  await expect(page).toHaveURL(/\?q=lalaland(?:&|$)/);
  await expect(page.locator('#arc-status')).toHaveText('No stories match that search.');
  await expect(empty).toContainText('We make up the news, not the search results.');
  await expect(art).toBeHidden();
  if (page.viewportSize().width >= 375) {
    await expect(detective).toBeVisible();
    await expect.poll(() => detective.evaluate(img => img.naturalWidth)).toBeGreaterThan(1);
  } else await expect(detective).toBeHidden();
  await expect(detective).toHaveAttribute('alt', '');
  await expect(empty.getByRole('link', { name: 'Clear filters' })).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  await empty.getByRole('link', { name: 'Edit search' }).click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('lalaland');

  await page.goto('/archive/?q=zzzznoarchivehits&region=Asia');
  await expect(page.locator('#arc-status')).toHaveText('No stories match that search.');
  await expect(empty).toContainText('We make up the news, not the search results.');
  await expect(empty.getByRole('link', { name: 'Clear filters' })).toHaveCount(0);
  await empty.getByRole('link', { name: 'Browse all stories' }).click();
  await expect(page).toHaveURL(/\/archive\/$/);
  await expect(page.locator('#arc-results > li').first()).toBeVisible();
});

test('archive filter and search state survives pagination in a 300-story index', async ({ page }) => {
  await page.route('**/archive/search-index.json', route => route.fulfill({ json: Array.from({ length: 300 }, (_, i) => ({
    title: 'Fixture signal ' + (i + 1), summary: 'Pagination example', date: '2026-12-01',
    regions: ['Asia'], themes: ['Trade'], href: '/cases/example-' + i + '/',
  })) }));
  await page.goto('/archive/?q=signal&region=Asia&theme=Trade&p=15');
  const rows = page.locator('#arc-results > li');
  await expect(rows).toHaveCount(20);
  await expect(rows.first()).toContainText('Fixture signal 281');
  await expect(page.getByRole('navigation', { name: 'Archive pages' })).toContainText('Page 15 of 15');
  await page.getByRole('link', { name: 'Previous' }).click();
  await expect(page).toHaveURL(/\?q=signal&region=Asia&theme=Trade&p=14$/);
  await expect(rows.first()).toContainText('Fixture signal 261');
  await page.goBack();
  await page.reload();
  await expect(rows.first()).toContainText('Fixture signal 281');
  await page.getByRole('region', { name: 'Active filters' }).getByRole('link', { name: 'Clear filters', exact: true }).click();
  await expect(page).toHaveURL(/\?q=signal$/);
  await expect(rows.first()).toContainText('Fixture signal 1');
});

test('archive search reveals Latest and filters without blocking ordinary search', async ({ page }) => {
  await page.goto('/archive/');
  const field = page.getByRole('searchbox', { name: 'Search & filter' });
  const region = page.getByLabel('Region', { exact: true });
  const theme = page.getByLabel('Theme', { exact: true });
  const latest = page.getByRole('link', { name: 'Latest stories' });
  const toggle = page.locator('#archive-filters summary');
  await expect(field).toBeVisible();
  const allowedHeadingSize = 20;
  expect(await page.getByRole('heading', {name:'All stories'}).evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeLessThanOrEqual(allowedHeadingSize);
  expect((await page.locator('label[for="arc-q"]').boundingBox()).height).toBeLessThanOrEqual(1);
  await expect(region).toBeHidden();
  const firstStory = page.locator('#arc-results > li').first();
  const before = (await firstStory.boundingBox()).y;
  await field.click();
  await expect(latest).toHaveAttribute('href', '/');
  const after = (await firstStory.boundingBox()).y;
  if (page.viewportSize().width >= 832) expect(after).toBeCloseTo(before, 0);
  else expect(after).toBeGreaterThan(before);
  await expect(region).toBeVisible();
  await expect(theme).toBeVisible();
  await field.fill('Chagos');
  await field.press('Escape');
  await expect(region).toBeHidden();
  await expect(field).toHaveValue('Chagos');
  await toggle.click();
  await region.selectOption('Europe');
  await theme.selectOption('Security');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page).toHaveURL(/\?q=Chagos&region=Europe&theme=Security$/);
  await expect(page.getByRole('region', { name: 'Active filters' })).toContainText('Europe');
  await expect(page.locator('#arc-results a[href="/cases/island-return-agreement/"]')).toBeVisible();
  await expect(region).toBeHidden();
  await field.focus();
  await expect(region).toBeVisible();
  await expect(region).toHaveValue('Europe');
  await page.getByRole('heading', { name: 'All stories' }).click();
  await expect(region).toBeHidden();
  await expectNoHorizontalScroll(page);
});

test('shared footer keeps both summaries visible and puts Methods one click away', async ({ page, isMobile }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  const about = footer.getByRole('region', { name: 'About this site' });
  const disclaimer = footer.getByRole('region', { name: 'Disclaimer' });
  await expect(about).toBeVisible();
  await expect(disclaimer).toBeVisible();
  const a = await about.boundingBox();
  const d = await disclaimer.boundingBox();
  if (isMobile) expect(d.y).toBeGreaterThanOrEqual(a.y + a.height);
  else expect(d.x).toBeGreaterThan(a.x);
  await expectNoHorizontalScroll(page);
  await footer.getByRole('link', { name: 'Methods & screening log' }).click();
  await expect(page).toHaveURL(/\/methods\/$/);
  await page.getByRole('link', { name: 'Technically true: about the reporting' }).click();
  await expect(page).toHaveURL(/\/disclaimer\/#technically-true$/);
  await expect(page.locator('main #technically-true')).toBeInViewport();
  await expectNoHorizontalScroll(page);
});

test('desktop article masthead gives search its own space', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The wider gap is only for desktop.');
  await page.goto('/cases/ulez-price-cut/');
  const header = page.locator('.brand-header');
  const tag = await header.locator('.tag').boundingBox();
  const search = await header.getByRole('link', {name:'Search and browse stories'}).boundingBox();
  expect(search.x - (tag.x + tag.width)).toBeGreaterThanOrEqual(20);
  expect(Math.abs(search.y + search.height / 2 - tag.y - tag.height / 2)).toBeLessThan(4);
  await expectNoHorizontalScroll(page);
});
