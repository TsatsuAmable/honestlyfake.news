import { getCollection } from 'astro:content';
import articleArt from '../data/article-art.json';
import { evidenceArtPath, evidenceLabel, evidenceTarget } from './evidence-share-paths';

export async function getEvidenceShares() {
  const approved = await getCollection('cases', ({ data }) => data.editorial.status === 'approved');
  return approved.flatMap(({ id: slug, data }) => {
    const illustration = (articleArt as Record<string, typeof data.illustration>)[slug] ?? data.illustration;
    return data.points.map(point => {
      // Keep the Android-tested pilot image and URL unchanged.
      const pilot = slug === 'venezuela' && point.id === 'rescue';
      const summary = pilot
        ? 'Washington relaxed restrictions it had imposed. What did the oil licence let Venezuela decide for itself?'
        : [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(point.context)][0]?.segment.trim() || point.question;
      return {
        slug, target: evidenceTarget(point.id), question: point.question, summary, pilot, illustration,
        shareImage: {
          path: pilot ? 'social/venezuela-evidence-rescue-v2.jpg' : evidenceArtPath(slug, point.id),
          alt: `${evidenceLabel}: ${point.question}`,
        },
      };
    });
  });
}

export type EvidenceShare = Awaited<ReturnType<typeof getEvidenceShares>>[number];
