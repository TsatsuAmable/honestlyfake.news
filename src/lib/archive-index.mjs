// 0BSD. Rendered-page extraction adapted from astro-agalmic v0.1.0:
// https://github.com/TsatsuAmable/agalmicresearch/blob/a395fddb9c8dd5f7fdd6e9116ab7c37b80475c06/packages/astro-agalmic/src/core.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const decode = (value = '') => String(value)
  .replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/gi, '&')
  .replace(/&lt;/gi, '<')
  .replace(/&gt;/gi, '>')
  .replace(/&quot;/gi, '"')
  .replace(/&#39;|&apos;/gi, "'")
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)));

export function htmlToText(value = '') {
  return decode(value)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const attribute = (tag = '', name) => {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return decode(match?.[2] ?? '').trim();
};

const metadata = (html) => {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  const descriptionTag = metaTags.find((tag) => attribute(tag, 'name').toLowerCase() === 'description');
  const canonicalTag = linkTags.find((tag) => attribute(tag, 'rel').toLowerCase().split(/\s+/).includes('canonical'));
  return {
    description: attribute(descriptionTag, 'content'),
    canonical: attribute(canonicalTag, 'href'),
  };
};

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const target = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(target) : [target];
});

const routeFor = (dist, file) => {
  const rel = path.relative(dist, file).split(path.sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel.replace(/\.html$/, '/')}`;
};


export function writeArchiveIndex(outputDir) {
  const dir = fileURLToPath(outputDir);
  const published = JSON.parse(fs.readFileSync(path.join(dir, 'archive/catalog.json'), 'utf8'));
  const pages = new Map(['cases', 'analysis'].flatMap(section => {
    const folder = path.join(dir, section);
    return fs.existsSync(folder) ? walk(folder) : [];
  }).filter(file => file.endsWith('/index.html')).map(file => [routeFor(dir, file), file]));
  const entries = published.map(record => {
    const file = pages.get((record.kind === 'analysis' ? '/analysis/' : '/cases/') + record.id + '/');
    if (!file) throw new Error('Archive entry without rendered article: ' + record.id);
    const html = fs.readFileSync(file, 'utf8');
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? '';
    if (!main) throw new Error('Archive entry has no searchable main: ' + record.id);
    const { description } = metadata(html);
    return { ...record, description, body: htmlToText(main).slice(0, 24000) };
  });
  fs.writeFileSync(path.join(dir, 'archive/search-index.json'), JSON.stringify(entries) + '\n');
  return entries.length;
}
