import { existsSync, readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const articleArt = JSON.parse(readFileSync('src/data/article-art.json', 'utf8'));
const artFor = ({slug, data}) => articleArt[slug] ?? data.illustration;
const home = readFileSync('dist/index.html', 'utf8');
const preview = process.env.HFN_PREVIEW === '1';
const dir = 'src/content/cases';
const cases = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => ({
  slug: f.slice(0, -5), data: JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))
}));
const analyses = readdirSync(dir + '/analysis').filter(f => f.endsWith('.json')).map(f => ({
  slug: f.slice(0, -5), data: JSON.parse(readFileSync(dir + '/analysis/' + f, 'utf8'))
}));
const visible = data => preview || data.editorial.status === 'approved';
const decode = value => value.replace(/&(amp|quot|apos|lt|gt|#39);/g, (_, key) => ({amp:'&',quot:'"',apos:"'",'#39':"'",lt:'<',gt:'>'})[key]);

test('rendered pages link to the speech-bubble favicon under the site base', () => {
  const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
  const iconTag = `<link rel="icon" type="image/svg+xml" href="${base}favicon.svg">`;
  const pages = ['index.html', 'archive/index.html', 'methods/index.html',
    ...cases.filter(({ data }) => visible(data)).map(({ slug }) => `cases/${slug}/index.html`)];
  for (const page of pages) {
    const head = readFileSync(`dist/${page}`, 'utf8').split('</head>')[0];
    assert.ok(head.includes(iconTag), `Missing favicon in ${page}`);
  }
  assert.match(readFileSync('dist/favicon.svg', 'utf8'), /<svg[^>]*viewBox="0 0 32 32"/);
});

test('homepage keeps the reveal inside the story', () => {
  assert.match(home, /<h1[^>]*>News from a parallel universe<\/h1>/);
  assert.doesNotMatch(home, /Same story\.|Different names\.|>Venezuela<|Semafor|role reversal/i);
});
test('the homepage highlights only the newest story and restores the comic tagline', () => {
  assert.match(home, /aria-label="Browse stories"/);
  assert.match(home, /id="story-region"/);
  assert.match(home, /id="story-theme"/);
  assert.doesNotMatch(home, /class="case-card featured"/);
  assert.equal([...home.matchAll(/class="case-card latest"/g)].length, 1);
  const firstStory = home.match(/<li\b[^>]*\bdata-case(?=[\s=>])[^>]*>/)?.[0];
  assert.match(firstStory ?? '', /class="case-card latest"/);
  assert.match(home, /class="tag-fake" href="[^"]*disclaimer\/#honestly-fake"/);
  assert.match(home, /class="tag-true" href="[^"]*disclaimer\/#technically-true"/);
  const approved = cases.filter(({ data }) => data.editorial.status === 'approved').sort((a, b) => Date.parse(b.data.editorial.approvedAt) - Date.parse(a.data.editorial.approvedAt) || a.slug.localeCompare(b.slug));
  assert.ok(approved.length > 1);
  const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
  const positions = approved.slice(0, 8).map(({ slug }) => home.indexOf('href="' + base + 'cases/' + slug + '/"'));
  assert.ok(positions.every((pos, i) => pos >= 0 && (i === 0 || pos > positions[i - 1])));
});
const archiveRecords = JSON.parse(readFileSync('dist/archive/catalog.json', 'utf8'));
test('each displayed story-card tag links to its exact archive theme', () => {
  const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
  const topicLists = [...home.matchAll(/<ul class="topics" aria-label="Topics"[^>]*>([\s\S]*?)<\/ul>/g)];
  const expected = cases.filter(({ data }) => visible(data))
    .sort((a, b) => Date.parse((b.data.editorial.status === 'approved' ? b.data.editorial.approvedAt : '') || '1970-01-01') -
      Date.parse((a.data.editorial.status === 'approved' ? a.data.editorial.approvedAt : '') || '1970-01-01') || a.slug.localeCompare(b.slug))
    .slice(0, 8);
  assert.equal(topicLists.length, expected.length);
  topicLists.forEach(([, html], index) => {
    const links = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)];
    assert.deepEqual(links.map(([, , tag]) => decode(tag)), expected[index].data.tags);
    for (const [, href, tag] of links) {
      const url = new URL(decode(href), 'https://example.test');
      assert.equal(url.pathname, base + 'archive/');
      assert.deepEqual([...url.searchParams], [['theme', decode(tag)]]);
    }
  });
});

test('the rendered archive index finds Chagos beyond the fictional headline', () => {
  const archive = readFileSync('dist/archive/index.html', 'utf8');
  const indexed = JSON.parse(readFileSync('dist/archive/search-index.json', 'utf8'));
  assert.match(archive, /All stories/);
  assert.match(home, /class="mobile-browse" href="[^"]*archive\/" aria-label="Search and browse stories"[^>]*>\s*<svg[^>]*aria-hidden="true"/);
  assert.match(archive, /<details[^>]*id="archive-filters"[^>]*>\s*<summary[^>]*>\s*<span[^>]*>Browse and filter stories<\/span>/);
  assert.deepEqual(indexed.map(entry => entry.id), archiveRecords.map(entry => entry.id));
  const island = indexed.find(entry => entry.id === 'island-return-agreement');
  assert.ok(island);
  assert.doesNotMatch(island.title, /Chagos/i);
  assert.match(island.body, /Chagos/i);
  assert.ok(indexed.every(entry => entry.href.startsWith((process.env.SITE_BASE || '/').replace(/\/?$/, '/') + (entry.kind === 'analysis' ? 'analysis/' : 'cases/'))));
  const expected = Math.min(cases.filter(({ data }) => visible(data)).length, 8);
  assert.equal([...home.matchAll(/data-case(?=[\s=>])/g)].length, expected);
  assert.equal([...home.matchAll(/class="case-card desktop-only-card"/g)].length, Math.max(0, expected - 6));
});
test('mode controls both directory listings and direct article routes', () => {
  for (const { slug, data } of cases) {
    assert.equal(archiveRecords.some(record => record.id === slug), visible(data), `Archive visibility: ${slug}`);
    assert.equal(existsSync(`dist/cases/${slug}/index.html`), visible(data), `Direct route: ${slug}`);
  }
});
test('each visible story preserves disclosure, anchors and sharing', () => {
  for (const { slug, data } of cases.filter(({ data }) => visible(data))) {
    const story = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    assert.doesNotMatch(story, /Go to our analysis|Back to the comparison/);
    assert.match(story, /<p class="label">Satire · From a parallel universe<\/p>\s*<h1[^>]*id="headline"/);
    const socialTitle = `Satire: ${data.title} | HonestlyFake.news`;
    assert.equal(decode(story.match(/property="og:title" content="([^"]+)"/)?.[1] ?? ''), socialTitle, slug);
    assert.equal(decode(story.match(/name="twitter:title" content="([^"]+)"/)?.[1] ?? ''), socialTitle, slug);
    assert.match(story, /property="og:description" content="Satire · From a parallel universe\. /);
    assert.doesNotMatch(story, /data-share="disclaimer"/);
    if (data.aiDisclosure) assert.match(story, /How this was made/);
    if (preview) assert.match(story, /noindex,nofollow/);
    for (const { id } of data.points) {
      for (const prefix of ['the-', 'share-', 'evidence-']) assert.ok(story.includes(`id="${prefix}${id}"`));
      assert.ok(story.includes(`data-share="share-${id}"`));
      assert.ok(story.includes(`data-share="evidence-${id}"`));
    }
  }
});

test('stories with teaser art expose a large card and a real JPEG', () => {
  for (const { slug, data } of cases.filter(({ data }) => visible(data) && data.shareImage)) {
    const story = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    const url = story.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
    assert.ok(url, 'Missing og:image');
    const path = new URL(url).pathname;
    const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
    assert.ok(path.startsWith(base));
    if (data.shareImage.artwork) assert.match(path.slice(base.length), new RegExp('^story-share/' + slug + '-[a-f0-9]{12}\\.jpg$'));
    else assert.equal(path.slice(base.length), data.shareImage.path);
    assert.match(story, /name="twitter:card" content="summary_large_image"/);
    assert.match(story, /property="og:image:alt"/);
    assert.match(story, /property="og:image:width" content="1200"/);
    assert.match(story, /property="og:image:height" content="630"/);
    const bytes = readFileSync(`dist/${path.slice(base.length)}`);
    assert.deepEqual([...bytes.subarray(0,3)], [255,216,255]);
  }
});

test('plain share text leads with a cue and has just one destination URL', () => {
  for (const { slug, data } of [...cases, ...analyses].filter(({ data }) => visible(data))) {
    const section = data.reports ? 'analysis' : 'cases';
    const story = readFileSync(`dist/${section}/${slug}/index.html`, 'utf8');
    const script = [...story.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(([, body]) => body.includes('const shareMenus ='))?.[1];
    assert.ok(script, 'Rendered sharing script');
    const actualTitle = story.match(/<details[^>]*data-share(?:="")?(?=\s|>)[^>]*data-title="([^"]+)"/)?.[1];
    assert.equal(actualTitle && decode(actualTitle), data.title, 'Whole-article share uses the story headline');
    const defs = data.reports ? [{ share: '', title: data.title, kind: 'report' },
      ...data.points.map(p => ({ share: 'share-' + p.id, title: data.title + ' — ' + p.headline, kind: 'report' }))
    ] : [{ share: '', title: data.title, kind: 'fiction' }, ...data.points.flatMap(point => [
      { share: 'evidence-' + point.id, title: point.question, kind: 'analysis' },
      { share: 'share-' + point.id, title: point.headline, kind: 'comparison' },
    ])];
    const native = [];
    const menus = defs.map(dataset => {
      const dedicated = data.editorial.status === 'approved' && dataset.kind === 'analysis';
      const attrs = story.match(new RegExp('<details[^>]*data-share="' + dataset.share + '"[^>]*>'))?.[0];
      if (dedicated) dataset.whatsappPreview = attrs?.match(/data-whatsapp-preview="([^"]+)"/)?.[1];
      const links = ['x','bluesky','whatsapp'].map(platform => ({ dataset: {platform} }));
      const selectors = {};
      const node = selector => selectors[selector] ??= { addEventListener: () => {} };
      node('[data-native]').addEventListener = (_, callback) => { node('[data-native]').click = callback; };
      return { dataset, links, addEventListener: () => {}, querySelector: node, querySelectorAll: () => links };
    });
    const location = new URL('https://honestlyfake.news/' + section + '/' + slug + '/');
    runInNewContext(script, {
      URL, URLSearchParams, location,
      document: { querySelectorAll: () => menus, getElementById: () => null, addEventListener: () => {} },
      addEventListener: () => {}, navigator: { share: value => { native.push(value); } }
    });
    for (const menu of menus) {
      const expectedUrl = location.href + (menu.dataset.share ? '#' + menu.dataset.share : '');
      const label = { report: 'Media analysis', fiction: 'Satire · From a parallel universe', analysis: 'Analysis of a satirical story', comparison: 'Satire vs. the original report' }[menu.dataset.kind];
      const expectedTitle = label + ': ' + menu.dataset.title;
      for(const link of menu.links) {
        const params = new URL(link.href).searchParams;
        if (link.dataset.platform === 'x') {
          assert.equal(params.get('text'), expectedTitle);
          assert.equal(params.get('url'), expectedUrl);
        } else {
          const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
          const target = data.editorial.status === 'approved' && menu.dataset.kind === 'analysis' && link.dataset.platform === 'whatsapp'
            ? location.origin + base + 'share/' + slug + '/' + menu.dataset.share + '/' : expectedUrl;
          assert.equal(params.get('text'), expectedTitle + '\n' + target);
        }
      }
      menu.querySelector('[data-native]').click();
      assert.equal(native.at(-1).text, expectedTitle);
      assert.equal(native.at(-1).title, expectedTitle);
      assert.equal(native.at(-1).url, expectedUrl);
    }
  }
});

test('article share controls appear only on the whole article and distinct cards', () => {
  for (const { slug, data } of cases.filter(({ data }) => visible(data))) {
    const html = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    const targets = [...html.matchAll(/<details[^>]*?\sdata-share(?:="([^"]*)")?(?=\s|>)/g)]
      .map(match => match[1] ?? '');
    assert.deepEqual(targets, ['', ...data.points.flatMap(({ id }) => ['share-' + id, 'evidence-' + id])], slug);
    const sectionTitle = html.match(/id="investigate-title">([^<]+)<\/h2>/)?.[1];
    assert.equal(sectionTitle && decode(sectionTitle), data.comparisonHeading ?? 'What the framing suggests', slug);
    for (const { id, headline } of data.points) {
      const comparison = html.match(new RegExp('<details[^>]*data-share="share-' + id + '"[^>]*data-title="([^"]+)"'))?.[1];
      assert.equal(comparison && decode(comparison), headline, slug + '/' + id);
    }
    for (const target of ['compare', 'investigate', 'toolkit', ...(data.interpretation?.length ? ['interpretation'] : [])]) {
      assert.match(html, new RegExp('id="' + target + '" data-legacy-share-target(?=\\s|=|>)'));
    }
  }
});

test('each approved evidence card has its own JPEG preview and exact onward link', () => {
  const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
  const seen = new Set();
  for (const { slug, data } of cases) {
    const approved = data.editorial.status === 'approved';
    const articlePath = `dist/cases/${slug}/index.html`;
    const article = existsSync(articlePath) ? readFileSync(articlePath, 'utf8') : '';
    assert.equal([...article.matchAll(/data-whatsapp-preview=/g)].length, approved ? data.points.length : 0, slug);
    for (const point of data.points) {
      const target = 'evidence-' + point.id;
      const route = `share/${slug}/${target}/`;
      const file = `dist/${route}index.html`;
      assert.equal(existsSync(file), approved, route);
      if (!approved) {
        assert.ok(!existsSync(`dist/share-art/${slug}/${target}-v1.jpg`));
        continue;
      }
      assert.ok(article.includes(`data-whatsapp-preview="${base}${route}"`));
      const html = readFileSync(file, 'utf8');
      const meta = key => decode(html.match(new RegExp('property="og:' + key + '" content="([^"]+)"'))?.[1] ?? '');
      assert.equal(meta('title'), point.question, route);
      assert.match(meta('description'), /^Evidence behind the satire\. /);
      assert.match(html, /name="robots" content="noindex,nofollow"/);
      assert.equal(new URL(meta('url')).pathname, base + route);
      assert.ok(html.includes(`href="${base}cases/${slug}/#${target}"`));
      const image = new URL(meta('image')).pathname;
      assert.ok(image.startsWith(base));
      assert.ok(!seen.has(image), 'Every evidence card has distinct art');
      seen.add(image);
      assert.deepEqual([...readFileSync('dist/' + image.slice(base.length)).subarray(0,3)], [255,216,255]);
    }
  }
  assert.doesNotMatch(readFileSync('dist/archive/index.html', 'utf8'), /share\/[^/]+\/evidence-/);
});

test('public methods expose the selection, evidence and detached-share safeguards', () => {
  const html = readFileSync('dist/methods/index.html', 'utf8');
  for (const id of ['consistency', 'evidence-before-fiction', 'fiction-in-shares']) {
    assert.ok(html.includes('id="' + id + '"'), id);
    assert.ok(html.includes('href="#' + id + '"'), id + ' navigation');
  }
  assert.match(html, /We have not yet demonstrated that we apply the same standards across political targets/);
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
  const havana = cases.find(c => c.slug === 'cuba-tariff-order');
  assert.equal(run.rows.find(row => row.result === 'draft-finding').url, havana.data.source.url);
  assert.equal(html.split('href="' + base + 'cases/cuba-tariff-order/"').length - 1, 2);
  assert.doesNotMatch(html, /draft is not published|pending review/i);
  assert.ok(readFileSync('dist/cases/cuba-tariff-order/index.html', 'utf8').includes('href="' + base + 'methods/#cuba-pilot"'));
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
      assert.match(row, /In our story<svg class="quote-direction" aria-hidden="true"/);
      assert.match(row, /Original source<svg class="quote-direction" aria-hidden="true"/);
      assert.ok(row.includes(`data-share="evidence-${id}"`));
    }
  }
});

test('comparison reveal uses a descriptive label and groups the source with the introduction', () => {
  for (const { slug, data } of cases.filter(({ data }) => visible(data))) {
    const html = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    assert.match(html, /id="compare" data-legacy-share-target><summary aria-label="Compare with the source report">Compare<\/summary>/);
    assert.doesNotMatch(html, /fine print|Compare the wording|Share any comparison or analysis|We changed the names|Tap a quote to find it|Read the source in its own words|Select Compare the stories to see/i);
    assert.match(html, /id="compare-title">The original reporting<\/h2>/);
    assert.match(html, /class="reveal-lead"[\s\S]*?id="compare-title"[\s\S]*?class="source"[\s\S]*?id="investigate"/);
  }
});

test('release retains the published Venezuela article and its archive listing', { skip: preview }, () => {
  assert.ok(existsSync('dist/cases/venezuela/index.html'), 'Release would remove the published Venezuela article. Keep the approved version until its replacement is approved.');
  assert.ok(archiveRecords.some(story => story.id === 'venezuela'), 'Release archive lost its published Venezuela story');
});

test('the oil cartoon leads the Venezuela story with descriptive alt text', () => {
  const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
  const story = readFileSync('dist/cases/venezuela/index.html', 'utf8');
  const standfirst = story.indexOf('class="standfirst"');
  const figure = story.indexOf('class="lead-illustration"');
  const firstParagraph = story.indexOf('HOUSTON.');
  const comparison = story.indexOf('id="compare"');
  assert.ok(standfirst >= 0 && standfirst < figure && figure < firstParagraph && firstParagraph < comparison);
  const opening = story.slice(figure, firstParagraph);
  assert.ok(opening.includes('src="' + base + 'illustrations/oil-and-locked-till.jpg"'));
  assert.match(opening, /alt="A dockworker receives a receipt from a giant till[^"]*"/);
  assert.doesNotMatch(story.slice(comparison), /venezuela-clearance\.jpg/);
  assert.deepEqual([...readFileSync('dist/illustrations/oil-and-locked-till.jpg').subarray(0, 3)], [255, 216, 255]);
});

test('lead illustrations retain alt text without boilerplate or empty captions', () => {
  for (const { slug, data } of cases.filter(({ slug, data }) => visible(data) && artFor({slug, data}))) {
    const html = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    const figure = html.match(/<figure class="lead-illustration"[^>]*>[\s\S]*?<\/figure>/)?.[0];
    assert.ok(figure, slug);
    assert.match(figure, /alt="[^"]+"/);
    assert.doesNotMatch(figure, /Illustration of the fictional scenario\./);
    if (!artFor({slug, data}).caption) assert.doesNotMatch(figure, /<figcaption/);
    assert.match(html, /class="label">Satire · From a parallel universe<\/p>/);
  }
});

test('private feedback matches every approved target and the demo never ships in release', () => {
  const pilot = JSON.parse(readFileSync('src/data/challenge-pilot.json', 'utf8'));
  const rendered = ['cases', 'analysis'].filter(dir => existsSync('dist/' + dir)).flatMap(dir => readdirSync('dist/' + dir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && existsSync(`dist/${dir}/${entry.name}/index.html`))
    .map(entry => ({ slug: entry.name, html: readFileSync(`dist/${dir}/${entry.name}/index.html`, 'utf8') })));
  const html = rendered.find(page => page.slug === pilot.article)?.html;
  assert.ok(html, 'the pilot article must exist');
  const forms = rendered.flatMap(({ slug, html }) =>
    [...html.matchAll(/<form[^>]*\sdata-native-challenge(?=[\s=>])[^>]*>/g)].map(([form]) => ({ slug, form })));
  const targets = JSON.parse(readFileSync('intake/targets.json', 'utf8'));
  const approved = [...cases, ...analyses].filter(({data}) => data.editorial.status === 'approved');
  const expected = Object.fromEntries(approved.map(({slug, data}) => [slug, data.points.map(p => p.id)]));
  assert.deepEqual(targets, expected, 'Intake and the approved article catalogue must agree');
  const expectedPairs = Object.entries(expected).flatMap(([slug, points]) => points.map(point => slug + '/' + point));
  const actualPairs = forms.map(({slug, form}) => {
    const attr = name => form.match(new RegExp(name + '="([^"]*)"'))?.[1];
    const page = rendered.find(item => item.slug === slug).html;
    const point = attr('data-point');
    assert.equal(attr('data-preview'), String(preview));
    assert.equal(attr('data-article'), slug);
    assert.equal(decode(attr('data-endpoint') ?? ''), pilot.endpoint ?? '/api/reader-challenges');
    assert.equal(attr('data-pilot') === 'true', slug === pilot.article && point === pilot.point);
    assert.ok(page.includes('href="#challenge-' + point + '"'));
    assert.ok(page.indexOf('id="mistrust-editor"') >= 0 &&
      page.indexOf('id="mistrust-editor"') < page.indexOf('id="challenges-' + point + '"') &&
      page.indexOf('id="challenges-' + point + '"') < page.indexOf(form));
    return slug + '/' + point;
  });
  assert.deepEqual(actualPairs.sort(), preview || pilot.enabled ? expectedPairs.sort() : []);
  const approvedDir = 'src/data/reader-challenges';
  const hasApproved = existsSync(approvedDir) && readdirSync(approvedDir).filter(file => file.endsWith('.json'))
    .map(file => JSON.parse(readFileSync(`${approvedDir}/${file}`, 'utf8')))
    .some(record => record.article === pilot.article && record.point === pilot.point);
  const demo = rendered.flatMap(({ slug, html }) =>
    [...html.matchAll(/data-challenge-demo(?=[\s=>])/g)].map(() => slug));
  assert.deepEqual(demo, preview && !hasApproved ? [pilot.article] : []);
  assert.doesNotMatch(html, /https:\/\/docs\.google\.com\/forms\//);
  if (preview && !hasApproved) {
    assert.match(html, /<details[^>]*id="objection-preview-example"[^>]*>\s*<summary[^>]*>[^<]+<\/summary>/);
    assert.match(html, /Example only, not a reader submission/);
  } else {
    assert.doesNotMatch(html, /id="objection-preview-example"|Example only, not a reader submission/);
  }
});

const illustrationVariants = JSON.parse(readFileSync('src/data/illustration-variants.json', 'utf8'));
test('illustrations offer smaller WebP files while preserving JPEG fallback', () => {
  for (const { slug, data } of cases.filter(({ slug, data }) => visible(data) && illustrationVariants[artFor({slug, data})?.path])) {
    const story = readFileSync('dist/cases/' + slug + '/index.html', 'utf8');
    const jpg = artFor({slug, data}).path;
    const fallback = readFileSync('dist/' + jpg);
    assert.match(story, /<source[^>]+type="image\/webp"/);
    assert.ok(story.includes(jpg + '"'));
    for (const width of illustrationVariants[jpg]) {
      const variant = jpg.replace(/\.jpg$/, '-' + width + '.webp');
      assert.ok(story.includes(variant + ' ' + width + 'w'));
      const webp = readFileSync('dist/' + variant);
      assert.equal(webp.toString('ascii', 8, 12), 'WEBP');
      assert.ok(webp.length < fallback.length * (width === 640 ? 0.25 : 0.65));
    }
  }
});

test('every approved story has a lead illustration', () => {
  for (const entry of cases.filter(({data}) => data.editorial.status === 'approved')) {
    assert.ok(artFor(entry), 'Missing editorial art for ' + entry.slug);
  }
});

test('story recommendations sit before the footer and only link to other approved stories', () => {
  const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
  const approved = new Set(cases.filter(({ data }) => data.editorial.status === 'approved').map(({ slug }) => slug));
  const linksFor = new Map();
  for (const { slug, data } of cases.filter(({ data }) => visible(data))) {
    const html = readFileSync('dist/cases/' + slug + '/index.html', 'utf8');
    const count = Math.min(3, approved.size - Number(approved.has(slug)));
    const panel = html.match(/<nav\b[^>]*aria-labelledby="more-stories-heading"[^>]*>[\s\S]*?<\/nav>/)?.[0];
    if (!count) {
      assert.equal(panel, undefined, 'No empty panel');
      continue;
    }
    assert.ok(panel, slug + ': missing story recommendations');
    assert.ok(html.indexOf('</main>') < html.indexOf(panel) && html.indexOf(panel) < html.indexOf('<footer'), 'Panel must appear between the story and footer');
    assert.match(panel, /<h2[^>]*id="more-stories-heading"[^>]*>More stories<\/h2>/);
    assert.doesNotMatch(panel, /<script|target="_blank"/);
    assert.equal((panel.match(/<img\b/g) ?? []).length, count);
    assert.equal((panel.match(/<p\b/g) ?? []).length, count);
    const links = [...panel.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);
    assert.equal(links.length, count);
    assert.equal(new Set(links).size, count, 'Do not repeat suggestions');
    for (const href of links) {
      assert.ok(href.startsWith(base + 'cases/'), 'Use the site base: ' + href);
      const candidate = decodeURIComponent(href.slice((base + 'cases/').length, -1));
      assert.notEqual(candidate, slug, 'Do not recommend this article');
      assert.ok(approved.has(candidate), 'Do not recommend drafts: ' + candidate);
      assert.ok(existsSync('dist/cases/' + candidate + '/index.html'));
      const art = artFor(cases.find(entry => entry.slug === candidate));
      assert.ok(panel.includes('src="' + base + art.path + '"'), 'Reuse the article lead art');
      for (const width of illustrationVariants[art.path] ?? []) {
        assert.ok(panel.includes(base + art.path.replace(/\.jpg$/, '-' + width + '.webp') + ' ' + width + 'w'));
      }
    }
    if (data.editorial.status === 'approved') linksFor.set(slug, links);
  }
  if (approved.size > 4) {
    assert.ok(new Set([...linksFor.values()].map(links => [...links].sort().join(','))).size > 2, 'Selections vary between articles');
  }
  for (const html of [home, ...['archive', 'methods'].map(page => readFileSync('dist/' + page + '/index.html', 'utf8'))]) {
    assert.doesNotMatch(html, /id="more-stories-heading"/);
  }
});

test('public templates offer a skip link to a focusable main landmark', () => {
  const pages = ['index.html', 'archive/index.html', 'methods/index.html', 'cases/venezuela/index.html'];
  for (const page of pages) {
    const html = readFileSync('dist/' + page, 'utf8');
    const target = html.match(/<a class="skip-link" href="#([^"]+)"/)?.[1];
    assert.ok(target, 'Missing skip link on ' + page);
    assert.ok(html.match(/<main\b[^>]*>/)?.[0].includes('id="' + target + '"'), 'Wrong skip target on ' + page);
    assert.match(html.match(/<main\b[^>]*>/)[0], /tabindex="-1"/);
  }
});

test('missing pages have a branded 404 with base-safe recovery links', () => {
  const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
  const html = readFileSync('dist/404.html', 'utf8');
  assert.match(html, /<title>Page not found · HonestlyFake.news<\/title>/);
  assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
  const links = new Map([...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(([, href, label]) => [label, href]));
  assert.match(html, /<h1[^>]*>404: Page not found<\/h1>/);
  assert.match(html, /<h2[^>]*>Missing page referred to another department<\/h2>/);
  assert.ok(html.includes('src="' + base + 'illustrations/missing-page-spot.webp"'));
  assert.match(html, /Officials promised an inquiry into why you clicked the link\./);
  assert.doesNotMatch(html, /missing-page-briefing/);
  const cards = html.indexOf('class="comic-duo missing-comparison"');
  assert.ok(cards > -1, '404 comparison must use the article card layout');
  const fake = html.indexOf('The matter is resolved.', cards);
  const trueResponse = html.indexOf('The server answered.', cards);
  const postscript = html.indexOf('Officials promised an inquiry into why you clicked the link.', cards);
  assert.ok(cards < fake && fake < trueResponse && trueResponse < postscript);
  assert.match(html, /<p[^>]*class="missing-postscript"[^>]*>/);
  assert.match(html, /<strong[^>]*>P\.S\.<\/strong>/);
  assert.doesNotMatch(html, /<footer\b/);
  for (const fragment of ['honestly-fake', 'technically-true']) {
    assert.ok(html.includes('href="' + base + 'disclaimer/#' + fragment + '"'), 'Missing working masthead link: ' + fragment);
  }
  assert.equal(links.get('Back to Latest'), base);
  assert.equal(links.get('Browse all stories'), base + 'archive/');
});

test('article mastheads expose the searchable archive under the site base', () => {
  const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
  const article = readFileSync('dist/cases/venezuela/index.html', 'utf8');
  const header = article.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
  assert.ok(header && header.includes('href="' + base + 'archive/" aria-label="Search and browse stories"'));
  assert.match(header, /class="article-archive-search"[^>]*>\s*<svg[^>]*aria-hidden="true"/);
  for (const path of ['404.html', 'methods/index.html', 'archive/index.html']) {
    assert.doesNotMatch(readFileSync('dist/' + path, 'utf8'), /class="article-archive-search"/);
  }
});

test('a named source is visible before the extended evidence for the oil-sales analysis', () => {
  const html = readFileSync('dist/cases/venezuela/index.html', 'utf8');
  const start = html.indexOf('id="evidence-rescue"');
  const end = html.indexOf('class="analysis-sources"', start);
  const visibleEvidence = html.slice(start, end);
  assert.match(visibleEvidence, /class="key-source"/);
  assert.match(visibleEvidence, /href="https:\/\/ofac\.treasury\.gov\/media\/935001\/download\?inline="/);
  assert.match(visibleEvidence, /U\.S\. Treasury oil licence/);
});

test('listing teasers are short while the original description stays searchable', () => {
  const records = JSON.parse(readFileSync('dist/archive/catalog.json', 'utf8'));
  const indexed = JSON.parse(readFileSync('dist/archive/search-index.json', 'utf8'));
  const sourceBySlug = new Map([...cases, ...analyses].map(c => [c.slug, c.data]));
  for (const record of records) {
    assert.ok(record.teaser?.trim() && record.teaser.length <= 130, 'Missing or long teaser: ' + record.id);
    assert.equal(record.summary, sourceBySlug.get(record.id).standfirst);
    assert.equal(indexed.find(row => row.id === record.id)?.teaser, record.teaser);
    assert.equal(indexed.find(row => row.id === record.id)?.summary, record.summary);
  }
  const newest = records[0];
  if (newest) {
    const archive = readFileSync('dist/archive/index.html', 'utf8');
    assert.ok(home.includes(newest.teaser.replaceAll('&', '&amp;').replaceAll('<', '&lt;')));
    assert.ok(archive.includes(newest.teaser.replaceAll('&', '&amp;').replaceAll('<', '&lt;')));
  }
});

test('About, Disclaimer and Methods have distinct shared-footer destinations', () => {
  const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
  const about = readFileSync('dist/about/index.html', 'utf8');
  const disclaimer = readFileSync('dist/disclaimer/index.html', 'utf8');
  assert.match(about, /<h1[^>]*>About this site<\/h1>/);
  assert.match(about, /proposed founding constitution/);
  assert.match(disclaimer, /<h1[^>]*>Disclaimer<\/h1>/);
  for (const fragment of ['honestly-fake', 'technically-true']) {
    assert.equal([...disclaimer.matchAll(new RegExp('id="' + fragment + '"', 'g'))].length, 1);
  }
  for (const path of ['index.html', 'archive/index.html', 'cases/venezuela/index.html', 'methods/index.html']) {
    const html = readFileSync('dist/' + path, 'utf8');
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0] ?? '';
    for (const route of ['about/', 'disclaimer/', 'methods/']) {
      assert.ok(footer.includes('href="' + base + route + '"'), path + ': missing ' + route);
    }
    for (const fragment of ['honestly-fake', 'technically-true']) {
      assert.ok(html.includes('href="' + base + 'disclaimer/#' + fragment + '"'), path + ': missing tagline link');
    }
  }
});

test('the shared masthead uses a decorative line-drawn wink', () => {
  for (const path of ['index.html', 'archive/index.html', 'cases/venezuela/index.html']) {
    const html = readFileSync('dist/' + path, 'utf8');
    const tagline = html.match(/<div class="tag"[^>]*>[\s\S]*?<\/div>/)?.[0] ?? '';
    assert.match(tagline, /<svg aria-hidden="true" class="wink-mark"[^>]*>/, path);
    assert.doesNotMatch(tagline, /😉/, path);
  }
});

test('published cases expose a fair reading and a sourced way to challenge our take', () => {
  for (const { slug, data } of cases.filter(({ data }) => data.editorial.status === 'approved')) {
    const story = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    const review = data.readerReview;
    assert.ok(review?.fairReading.length && review?.changeOurMind && review?.check.prompt, slug);
    const validSources = [data.source.url, ...data.points.flatMap(point => point.evidence.map(part => part.url))];
    assert.ok(validSources.includes(review.check.sourceUrl), slug);
    const section = story.match(/<section[^>]*id="mistrust-editor"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(section, slug);
    assert.match(section, /A fair reading/);
    assert.match(section, /What would change our minds/);
    assert.match(section, /Check it yourself/);
    assert.match(section, /Report an error or request a reply/);
    assert.ok(decode(section).includes(review.check.sourceUrl), slug);
    assert.match(story, /href="#mistrust-editor"/);
    const disclosure = story.match(/<p class="ai-disclosure"[^>]*>[\s\S]*?<\/p>/)?.[0] ?? '';
    assert.doesNotMatch(disclosure, /generat\w+ the (?:image|illustration)|AI-generated (?:image|illustration)/i, slug);
    if (data.aiDisclosure) assert.match(disclosure, /How this was made/);
  }
});

test('previews, error and duplicate pages stay out of search', () => {
  for (const path of readdirSync('dist', {recursive:true}).filter(path => path.endsWith('.html'))) {
    const exclude = preview || path === '404.html' || path.startsWith('share/');
    const html = readFileSync('dist/' + path, 'utf8');
    const directives = [...html.matchAll(/<meta name="robots" content="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(directives, [exclude ? 'noindex,nofollow' : 'index,follow'], path);
  }
});

test('each published comparison has an early route to the source and distinct copy', t => {
  const questions = new Set();
  const selections = JSON.parse(readFileSync('src/data/key-sources.json','utf8'));
  for (const {slug,data} of cases.filter(c => c.data.editorial.status === 'approved')) {
    const html = readFileSync('dist/cases/' + slug + '/index.html', 'utf8');
    const lead = html.slice(0, html.indexOf('<figure class="lead-illustration"'));
    assert.ok(lead.includes('href="#compare"'), slug);
    assert.match(lead, /<time datetime="[\dT:.Z-]+">/);
    const line = lead.match(/class="source-line"[\s\S]*?<\/p>/)?.[0] ?? '';
    assert.ok(decode(line).includes(data.source.publication), slug);
    for (const year of data.source.credit.match(/\b(?:19|20)\d{2}\b/g) ?? []) assert.ok(line.includes(year));
    assert.doesNotMatch(html, /## Compare|\*require\*|The number answers the practical question raised by the story\./);
    for (const p of data.points) {
      assert.notEqual(p.headline, p.question, slug);
      assert.notEqual(p.note, p.take, slug);
      assert.notEqual(data.reflection, p.take, slug);
      const section = html.split('id="evidence-' + p.id + '"')[1].split('</section>')[0];
      const selected = selections[slug]?.[p.id];
      if (selected) {
        assert.ok(section.includes('class="key-source"'), slug + '/' + p.id);
        assert.ok(decode(section).includes(selected.url));
      } else t.diagnostic('Check whether a key source would be useful on ' + slug + '/' + p.id);
      assert.doesNotMatch(section, /(?:^|\n)\s*(?:## |[-*] )/);
    }
    for (const question of data.questions) {
      if (questions.has(question)) t.diagnostic('Repeated closing question in ' + slug + ' — ' + question);
      questions.add(question);
    }
  }
  assert.match(home, /Satire first\. Then check the real reporting\./);
  assert.match(readFileSync('dist/archive/index.html','utf8'), analyses.some(({data}) => visible(data))
    ? /Browse satire and factual media analysis/ : /Satire first\. Then check the real reporting\./);
});

test('the Geneva comparison keeps the unmatched pass, both no-findings and all ranked results', () => {
  const html = readFileSync('dist/methods/index.html','utf8');
  const audit = JSON.parse(readFileSync('dist/methods/geneva-tariffs-2025.json','utf8'));
  assert.deepEqual(audit.passes.map(pass => pass.result), ['unmatched','matched']);
  assert.deepEqual(audit.assessments.map(item => item.result), ['no-supported-omission','no-supported-omission']);
  assert.deepEqual(audit.searches.flatMap(s => s.id), audit.passes.flatMap(p => p.queries));
  const urls = new Set();
  for (const search of audit.searches) {
    assert.deepEqual(search.results.map(row => row.rank), [1,2,3,4,5]);
    for (const row of search.results) {
      assert.ok(row.reason && row.url.startsWith('https://'));
      if (row.decision !== 'excluded') assert.ok(decode(html).includes(row.url));
      urls.add(row.url);
    }
  }
  assert.equal(urls.size,21);
  assert.ok(html.includes('methods/geneva-tariffs-2025.json'));
});

test('media analysis keeps both sources, factual labels and the editorial boundary', () => {
  const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
  const indexed = JSON.parse(readFileSync('dist/archive/search-index.json', 'utf8'));
  for (const { slug, data } of analyses) {
    const route = 'analysis/' + slug + '/';
    const record = indexed.find(item => item.id === slug);
    assert.equal(existsSync('dist/' + route + 'index.html'), visible(data));
    assert.equal(!!record, visible(data));
    if (!visible(data)) {
      assert.ok(!home.includes(route) && !home.includes(data.title));
      assert.ok(!archiveRecords.some(item => item.id === slug));
      continue;
    }
    assert.equal(record.href, base + route);
    assert.equal(record.kind, 'analysis');
    assert.ok(record.body.includes(data.reports[0].reply.speaker));
    const html = readFileSync('dist/' + route + 'index.html', 'utf8');
    assert.match(html, /property="og:title" content="Media analysis/);
    assert.match(html, /name="twitter:title" content="Media analysis/);
    assert.doesNotMatch(html, /The opening is fiction|Draft satire|data-kind="fiction"|Satire · From a parallel universe<\/p>/);
    assert.equal((html.match(/data-kind="report"/g) ?? []).length, data.points.length + 1);
    assert.doesNotMatch(html.slice(html.indexOf('<footer')), /data-share=/);
    for (const report of data.reports) {
      for (const url of [report.url,report.reply.url]) assert.ok(decode(html).includes('href="' + url + '"'));
      assert.ok(record.body.includes(report.title));
    }
    for (const point of data.points) assert.ok(html.includes('id="share-' + point.id + '"'));
    assert.ok(html.includes('href="' + data.readerReview.check.sourceUrl + '"'));
    assert.match(html, /How this was made/);
    if (data.editorial.status === 'draft') assert.match(html, /noindex,nofollow/);
  }
});
