import { existsSync, readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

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
    assert.match(story, /<p class="label">Fiction<\/p>\s*<h1[^>]*id="headline"/);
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
