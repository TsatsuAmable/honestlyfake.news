import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { getEvidenceShares, type EvidenceShare } from '../../../lib/evidence-share';

export async function getStaticPaths() {
  return (await getEvidenceShares()).filter(share => !share.pilot).map(share => ({
    params: { slug: share.slug, card: share.target + '-v1' },
    props: { share },
  }));
}

const ink = '#251f19';
const paper = '#faf6e9';
const escape = (content: string) => content.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const GET: APIRoute = async ({ props }) => {
  const { question, illustration } = props.share as EvidenceShare;
  const masthead = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <text text-anchor="middle" x="600" y="48" font-family="serif" font-size="32" font-weight="bold" fill="${ink}">honestlyfake<tspan fill="#913524">.news</tspan></text>
    <rect x="382" y="67" width="436" height="41" fill="#d6e9ef" stroke="#5a737f" stroke-width="2"/>
    <text text-anchor="middle" x="600" y="95" font-family="sans-serif" font-size="21" font-weight="bold" letter-spacing="2" fill="${ink}">EVIDENCE BEHIND THE SATIRE</text>
    ${illustration ? '<path d="M0 282H1200" stroke="#251f19" stroke-width="4"/>' : ''}
  </svg>`);
  // Measure rendered type, not characters. Reduce size for long future questions.
  let text;
  for (let size = 53; size >= 17; size -= 4) {
    text = await sharp({ text: {
      text: `<span foreground="${ink}"><b>${escape(question)}</b></span>`,
      font: 'serif ' + size, dpi: 72, width: 980, align: 'centre', rgba: true,
    } }).png().toBuffer({ resolveWithObject: true });
    if (text.info.height <= 143) break;
  }
  if (!text || text.info.height > 143) throw new Error('Evidence share question does not fit: ' + question);
  const overlays = [];
  if (illustration) {
    const input = await sharp(await readFile('public/' + illustration.path))
      .resize(1200, 348, { fit: 'cover' }).jpeg().toBuffer();
    overlays.push({ input, left: 0, top: 282 });
  }
  overlays.push(
    { input: masthead, left: 0, top: 0 },
    { input: text.data, left: Math.floor((1200 - text.info.width) / 2), top: Math.round(120 + (143 - text.info.height) / 2) },
  );
  const jpeg = await sharp({ create: { width: 1200, height: 630, channels: 3, background: paper } })
    .composite(overlays).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': 'image/jpeg' } });
};
