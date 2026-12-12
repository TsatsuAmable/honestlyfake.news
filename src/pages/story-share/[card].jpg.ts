import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { getStoryShareImage } from '../../lib/story-share-image';

export async function getStaticPaths() {
  const stories = await getCollection('cases', ({ data }) =>
    !!data.shareImage?.artwork && (data.editorial.status === 'approved' || process.env.HFN_PREVIEW === '1'));
  return stories.map(({ id, data }) => {
    const path = getStoryShareImage(id, data.title, data.shareImage)!.path;
    return { params: { card: path.slice('story-share/'.length, -'.jpg'.length) },
      props: { title: data.title, path: data.shareImage!.path } };
  });
}

const artTop = 333;
const paper = '#faf6e9';
const ink = '#251f19';
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const masthead = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <text text-anchor="middle" x="600" y="48" font-family="serif" font-size="32" font-weight="bold" fill="${ink}">honestlyfake<tspan fill="#913524">.news</tspan></text>
  <rect x="474" y="68" width="252" height="55" fill="#f6d764" stroke="${ink}" stroke-width="2"/>
  <text text-anchor="middle" x="600" y="106" font-family="sans-serif" font-size="33" font-weight="bold" letter-spacing="3" fill="${ink}">SATIRE</text>
  <path d="M0 ${artTop}H1200" stroke="${ink}" stroke-width="4"/>
</svg>`);

export const GET: APIRoute = async ({ props }) => {
  const { title, path } = props as { title: string; path: string };
  // Keep every line inside the central square and fit based on rendered text.
  let text;
  for (let size = 47; size >= 27; size -= 4) {
    text = await sharp({ text: {
      text: `<span foreground="${ink}"><b>${escape(title)}</b></span>`,
      font: 'serif ' + size, dpi: 72, width: 580, align: 'centre', rgba: true,
    } }).png().toBuffer({ resolveWithObject: true });
    if (text.info.width <= 580 && text.info.height <= 175) break;
  }
  if (!text || text.info.width > 580 || text.info.height > 175) throw new Error('Story share headline does not fit: ' + title);

  const illustration = await sharp(await readFile('public/' + path))
    .resize(1200, 630 - artTop, { fit: 'cover' }).jpeg().toBuffer();
  const jpeg = await sharp({ create: { width: 1200, height: 630, channels: 3, background: paper } })
    .composite([
      { input: illustration, left: 0, top: artTop },
      { input: masthead, left: 0, top: 0 },
      { input: text.data, left: Math.floor((1200 - text.info.width) / 2), top: Math.round(138 + (175 - text.info.height) / 2) },
    ]).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': 'image/jpeg' } });
};
