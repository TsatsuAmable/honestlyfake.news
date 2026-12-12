import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import sharp from 'sharp';

const base = (process.env.SITE_BASE || '/').replace(/\/?$/, '/');
const casesDir = 'src/content/cases';
const preview = process.env.HFN_PREVIEW === '1';
const normalize = value => value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const read = (area, label, html) => {
  const match = html.match(new RegExp(`<meta ${area}="${label}" content="([^"]*)"`));
  return match?.[1].replace(/&(amp|quot|apos|lt|gt|#39);/g, (_, key) =>
    ({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>','#39':"'"})[key]);
};
const ocr = (bytes, segmentation = '11') =>
  execFileSync('tesseract', ['stdin', 'stdout', '-l', 'eng', '--psm', segmentation], {
    input: bytes, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
  });
const openImage = (html, how) => {
  const url = new URL(read('property', 'og:image', html));
  assert.ok(url.pathname.startsWith(base), how);
  return readFileSync('dist/' + url.pathname.slice(base.length));
};

// The images are tested, not just their alt text. These two crops model a
// landscape card and a centred square at 320px, not any one third-party app.
async function checkMobileCue(bytes, label, how, bandStart, bandEnd) {
  const { width, height } = await sharp(bytes).metadata();
  assert.deepEqual([width, height], [1200, 630], how);
  for (const [w, h] of [[320, 168], [320, 320]]) {
    const crop = await sharp(bytes).resize(w, h, { fit: 'cover', position: 'centre' }).png().toBuffer();
    // Inspect the badge band rather than asking OCR to segment photographs and
    // low-resolution text together. The bands contain the full label in both crops.
    const scale = Math.max(w / 1200, h / 630);
    const bandWidth = Math.round(520 * scale);
    const band = await sharp(crop).extract({
      left: Math.floor((w - bandWidth) / 2), width: bandWidth,
      top: Math.floor(bandStart * scale), height: Math.ceil((bandEnd - bandStart) * scale),
    }).resize(bandWidth * 5).grayscale().normalise().extend({ top: 12, bottom: 12, left: 12, right: 12, background: '#ffffff' }).png().toBuffer();
    assert.match(normalize(ocr(band, '7')), label, `${how} at ${w}×${h}`);
  }
}

for (const file of readdirSync(casesDir).filter(name => name.endsWith('.json'))) {
  const slug = file.slice(0, -5);
  const story = JSON.parse(readFileSync(`${casesDir}/${file}`, 'utf8'));
  if (!preview && story.editorial.status !== 'approved') continue;
  test(`${slug}: shared headline matches the current article and artwork`, async () => {
    const html = readFileSync(`dist/cases/${slug}/index.html`, 'utf8');
    const expected = `Satire: ${story.title} | HonestlyFake.news`;
    assert.equal(read('property', 'og:title', html), expected);
    assert.equal(read('name', 'twitter:title', html), expected);
    if (!story.shareImage) {
      assert.equal(read('property', 'og:image', html), undefined);
      return;
    }
    const bytes = openImage(html, slug);
    // On generated cards the headline is one clean block. OCR just that area:
    // scanning the whole poster can interleave the illustration and title rows.
    const headlineImage = story.shareImage.artwork
      ? await sharp(bytes).extract({ left: 290, top: 133, width: 620, height: 188 })
          .grayscale().normalise().png().toBuffer()
      : bytes;
    const detected = ocr(headlineImage, story.shareImage.artwork ? '6' : '11');
    const lettersAndDigits = text => normalize(text).replaceAll(' ', '');
    assert.ok(lettersAndDigits(detected).includes(lettersAndDigits(story.title)),
      `${slug}: stale or missing headline in the image; OCR read ${JSON.stringify(detected.trim())}`);
    await checkMobileCue(bytes, /\bsatire\b/, slug, ...(story.shareImage.artwork ? [77, 113] : [110, 139]));
  });
  if (story.editorial.status !== 'approved') continue;
  test(`${slug}: evidence badges survive representative mobile crops`, async () => {
    for (const { id } of story.points) {
      const route = `share/${slug}/evidence-${id}`;
      const html = readFileSync(`dist/${route}/index.html`, 'utf8');
      const bytes = openImage(html, route);
      await checkMobileCue(bytes, /\bevidence [a-z]{4,8} the satire\b/, route, ...(slug === 'venezuela' && id === 'rescue' ? [110, 136] : [76, 101]));
    }
  });
}
