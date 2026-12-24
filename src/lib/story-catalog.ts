import { getCollection } from 'astro:content';
import articleArt from '../data/article-art.json';
import archiveThumbnails from '../data/archive-thumbnails.json';
import illustrationVariants from '../data/illustration-variants.json';
import { storyRegion } from './story-region';
import { storyTeaser } from './story-teaser';
export async function getAnalyses() {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const entries = await getCollection('analysis', ({ data }) =>
    process.env.HFN_PREVIEW === '1' || data.editorial.status === 'approved');
  return entries.map(({ id, data }) => ({
    id, kind: 'analysis' as const, href: base + 'analysis/' + id + '/',
    title: data.title, summary: data.standfirst, teaser: data.teaser,
    date: data.editorial.status === 'approved' ? data.editorial.approvedAt : '',
    themes: data.tags, regions: data.regions, primaryRegion: data.regions[0],
    thumbnail: undefined, sourceLocation: undefined,
  })).sort(byDate);
}

function byDate(a: {date: string; id: string}, b: {date: string; id: string}) {
  return (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0) || a.id.localeCompare(b.id);
}

export async function getStoryCatalog() {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const stories = await getCollection('cases', ({data}) => process.env.HFN_PREVIEW === '1' || data.editorial.status === 'approved');
  const satire = stories.map(({ id, data }) => {
    const illustration = (articleArt as Record<string, typeof data.illustration>)[id] ?? data.illustration;
    const path = illustration?.path;
    const smallVariant = path && (illustrationVariants as Record<string, number[]>)[path]?.[0];
    const thumbnail = path && ((archiveThumbnails as Record<string, string>)[path]
      ?? (smallVariant ? path.replace(/\.jpg$/, '-' + smallVariant + '.webp') : path));
    return {
      id, kind: 'satire' as const, sourceLocation: data.source.location, title: data.title, summary: data.standfirst, teaser: storyTeaser(id, data),
      date: data.editorial.status === 'approved' ? data.editorial.approvedAt : '',
      themes: data.tags, regions: data.regions ?? [], primaryRegion: storyRegion(id, data.regions),
      thumbnail: thumbnail ? base + thumbnail : undefined,
      href: base + 'cases/' + id + '/',
    };
  });
  return [...satire, ...await getAnalyses()].sort(byDate);
}
