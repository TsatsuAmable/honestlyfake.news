import editorialRegions from '../data/story-primary-regions.json';

export function storyRegion(id: string, regions: readonly string[] = []): string | undefined {
  const primary = (editorialRegions as Record<string, string>)[id];
  if (primary && !regions.includes(primary)) {
    throw new Error(`Card region for ${id} must match an archive region tag`);
  }
  return primary ?? regions[0];
}
