import { createHash } from 'node:crypto';

type Art = { path: string; alt: string; artwork?: boolean };

// Version only the generated cards. Existing finished cards retain their
// URLs and are checked against the current headline by the image audit.
export function getStoryShareImage(slug: string, title: string, shareImage?: Art) {
  if (!shareImage?.artwork) return shareImage;
  const version = createHash('sha256')
    .update(JSON.stringify(['v1', title, shareImage.path]))
    .digest('hex').slice(0, 12);
  return {
    path: `story-share/${slug}-${version}.jpg`,
    alt: `Satire: ${title}. ${shareImage.alt}`,
  };
}
