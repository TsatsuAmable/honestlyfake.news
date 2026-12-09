import { existsSync, readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const home = readFileSync('dist/index.html', 'utf8');
const preview = process.env.HFN_PREVIEW === '1';
const dir = 'src/content/cases';
const cases = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => ({
  slug: f.slice(0, -5), data: JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))
}));
const visible = data => preview || data.editorial.status === 'approved';

test('homepage keeps the reveal inside the story', () => {
  assert.match(home, /<h1[^>]*>Fake news<\/h1>/);
  assert.doesNotMatch(home, /Same story\.|Different names\.|>Venezuela<|Semafor|role reversal/i);
});
test('mode controls both directory listings and direct article routes', () => {
  for (const { slug, data } of cases) {
    assert.equal(home.includes(`/cases/${slug}/"`), visible(data), `Homepage: ${slug}`);
    assert.equal(existsSync(`dist/cases/${slug}/index.html`), visible(data), `Direct route: ${slug}`);
  }
});
test('each visible story preserves disclosure, anchors and sharing', () => {
  for (const { slug, data } of cases.filter(({ data }) => visible(data))) {
    const story = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    assert.match(story, /<p class="label">In a parallel universe · Fiction<\/p>\s*<h1[^>]*id="headline"/);
    assert.doesNotMatch(story, /data-share="disclaimer"/);
    if (data.aiDisclosure) assert.match(story, /How this was made/);
    if (preview) assert.match(story, /noindex,nofollow/);
    for (const { id } of data.points) {
      for (const prefix of ['the-', 'share-', 'evidence-']) assert.ok(story.includes(`id="${prefix}${id}"`));
      assert.ok(story.includes(`href="#evidence-${id}"`));
      assert.ok(story.includes(`data-share="evidence-${id}"`));
    }
  }
});

test('stories with teaser art expose a large card and a real JPEG', () => {
  for (const { slug, data } of cases.filter(({ data }) => visible(data) && data.shareImage)) {
    const story = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    const url = story.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
    assert.ok(url, 'Missing og:image');
    assert.ok(new URL(url).pathname.endsWith('/' + data.shareImage.path));
    assert.match(story, /name="twitter:card" content="summary_large_image"/);
    assert.match(story, /property="og:image:alt"/);
    assert.match(story, /property="og:image:width" content="1200"/);
    assert.match(story, /property="og:image:height" content="630"/);
    const bytes = readFileSync(`dist/${data.shareImage.path}`);
    assert.deepEqual([...bytes.subarray(0,3)], [255,216,255]);
  }
});

test('plain share text leads with the article or card headline', () => {
  const script = readFileSync('src/components/Sharing.astro', 'utf8').match(/<script is:inline>([\s\S]+)<\/script>/)?.[1];
  assert.ok(script);
  for (const { slug, data } of cases.filter(({ data }) => visible(data))) {
    const story = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    const decode = value => value.replace(/&(amp|quot|apos|lt|gt|#39);/g, (_, key) => ({amp:'&',quot:'"',apos:"'",'#39':"'",lt:'<',gt:'>'})[key]);
    const actualTitle = story.match(/<details[^>]*data-share(?:="")?(?=\s|>)[^>]*data-title="([^"]+)"/)?.[1];
    assert.equal(actualTitle && decode(actualTitle), data.title, 'Whole-article share uses the story headline');
    const defs = [{ share: '', title: data.title, kind: 'fiction' }, ...data.points.map(point => ({ share: 'evidence-' + point.id, title: point.question, kind: 'analysis' }))];
    const native = [];
    const menus = defs.map(dataset => {
      const links = ['x','bluesky','whatsapp'].map(platform => ({ dataset: {platform} }));
      const selectors = {};
      const node = selector => selectors[selector] ??= { addEventListener: () => {} };
      node('[data-native]').addEventListener = (_, callback) => { node('[data-native]').click = callback; };
      return { dataset, links, addEventListener: () => {}, querySelector: node, querySelectorAll: () => links };
    });
    const location = new URL('https://honestlyfake.news/cases/' + slug + '/');
    runInNewContext(script, {
      URL, URLSearchParams, location,
      document: { querySelectorAll: () => menus, getElementById: () => null, addEventListener: () => {} },
      addEventListener: () => {}, navigator: { share: value => { native.push(value); } }
    });
    for (const menu of menus) {
      const expectedUrl = location.href + (menu.dataset.share ? '#' + menu.dataset.share : '');
      for(const link of menu.links) {
        const params = new URL(link.href).searchParams;
        assert.equal(params.get('text').split('\n')[0], menu.dataset.title);
        assert.match(params.get('text'), /fictional/i);
        if (link.dataset.platform === 'x') assert.equal(params.get('url'), expectedUrl);
        else assert.deepEqual(params.get('text').match(/https?:\/\/[^\s]+/g), [expectedUrl]);
      }
      menu.querySelector('[data-native]').click();
      assert.equal(native.at(-1).text.split('\n')[0], menu.dataset.title);
      assert.equal(native.at(-1).url, expectedUrl);
    }
  }
});

test('public methods explain selection and critique and link a reproducible pilot record', () => {
  const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
  assert.ok(home.includes('href="' + base + 'methods/"'));
  const html = readFileSync('dist/methods/index.html', 'utf8');
  for (const id of ['selection','critique','cuba-pilot']) assert.ok(html.includes('id="' + id + '"'), id);
  const url = base + 'methods/cuba-fuel-pilot.json';
  assert.ok(html.includes('href="' + url + '"'));
  const run = JSON.parse(readFileSync('dist/methods/cuba-fuel-pilot.json', 'utf8'));
  assert.equal(run.rows.length, 14);
  assert.equal(run.rows.filter(row => row.decision === 'eligible').length, 3);
  assert.equal(run.rows.filter(row => row.result === 'draft-finding').length, 1);
  assert.ok(!('draft' in run));
  assert.ok(!existsSync('dist/cases/cuba-fuel/index.html'));
});

test('comparison rows keep matched quotes and related evidence together', () => {
  for (const { slug, data } of cases.filter(({ data }) => visible(data))) {
    const html = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    const gate = html.match(/<details[^>]*id="compare"[^>]*>/)?.[0];
    assert.ok(gate && !/\sopen(?=[\s=>])/.test(gate), 'reveal is closed initially');
    for (const { id } of data.points) {
      const start = html.indexOf(`id="share-${id}"`);
      assert.ok(start >= 0);
      const row = html.slice(start, html.indexOf('</article>', start));
      for (const label of ['Honestly fake','Technically true','Our analysis']) assert.ok(row.includes(label), label);
      assert.doesNotMatch(row, /class="marker"|Margin note\s+\d/);
      assert.match(row, /<h3><span>\d+\.<\/span>/);
      assert.match(row, new RegExp('id="evidence-' + id + '"'));
      assert.ok(row.includes(`href="#the-${id}"`));
      assert.ok(row.includes(`data-share="evidence-${id}"`));
    }
  }
});

test('comparison reveal uses a descriptive label and groups the source with the introduction', () => {
  for (const { slug, data } of cases.filter(({ data }) => visible(data))) {
    const html = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    assert.match(html, /id="compare"><summary>Compare the stories<\/summary>/);
    assert.doesNotMatch(html, /fine print/i);
    assert.match(html, /class="reveal-lead"[\s\S]*?id="compare-title"[\s\S]*?class="source"[\s\S]*?id="investigate"/);
  }
});

test('the Venezuela rewrite keeps the fictional charge, role swap and source comparisons explicit', () => {
  const story = cases.find(({ slug }) => slug === 'venezuela');
  assert.ok(story);
  if (!visible(story.data)) return;
  const html = readFileSync('dist/cases/venezuela/index.html', 'utf8');
  assert.match(html, /We swapped the roles\./);
  assert.match(html, /charges in China and the US survey are fictional/);
  assert.match(html, /id="the-custody"[^>]*>citing drug-trafficking charges filed in China/);
  assert.match(html, /which has suffered in recent years from political repression and economic mismanagement\./);
  assert.ok(story.data.points.some(point => point.id === 'custody'));
});

test('comparison identifies the subject of the critique and preserves small-screen jumps', () => {
  for (const { slug, data } of cases.filter(({ data }) => visible(data))) {
    const html=readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    assert.match(html, />What the original leaves out<\/h2>/);
    for (const point of data.points) {
      assert.match(html, new RegExp('class="card-jump comparison-jump"><a href="#evidence-' + point.id));
      assert.match(html, new RegExp('class="card-jump comparison-jump"><a href="#share-' + point.id));
      if (point.illustration) {
        const base=(process.env.SITE_BASE || '/').replace(/\/?$/, '/');
        assert.ok(html.includes('src="' + base + point.illustration.path + '"'));
        assert.deepEqual([...readFileSync('dist/' + point.illustration.path).subarray(0,3)], [255,216,255]);
      }
    }
  }
});
