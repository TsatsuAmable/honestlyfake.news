export const evidenceLabel = 'Evidence behind the satire';

export const evidenceTarget = (pointId: string) => 'evidence-' + pointId;
export const evidencePagePath = (slug: string, pointId: string) => `share/${slug}/${evidenceTarget(pointId)}/`;
export const evidenceArtPath = (slug: string, pointId: string) => `share-art/${slug}/${evidenceTarget(pointId)}-v1.jpg`;
