import editorialTeasers from '../data/story-teasers.json';

type StoryOpening = {
  standfirst: string;
  paragraphs: ReadonlyArray<ReadonlyArray<{ text?: string }>>;
};

const limit = 130;
const routingLine = /^(to|from) the office\b/i;
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });

export function storyTeaser(id: string, data: StoryOpening): string {
  const edited = (editorialTeasers as Record<string, string>)[id]?.trim();
  if (edited) {
    if (edited.length > limit) throw new Error(`Listing teaser for ${id} exceeds ${limit} characters`);
    return edited;
  }

  const standfirst = data.standfirst.trim();
  const opening = data.paragraphs.map(parts => parts.map(part => part.text ?? '').join('').trim())
    .find(line => line.length >= 45 && !routingLine.test(line));
  const text = (!standfirst || routingLine.test(standfirst) || standfirst.length < 45)
    ? opening ?? standfirst : standfirst;
  const first = [...sentences.segment(text)].map(({ segment }) => segment.trim())
    .find(sentence => sentence.length >= 32) ?? text;
  if (first.length <= limit) return first;
  const boundary = first.lastIndexOf(' ', limit - 1);
  return first.slice(0, boundary > 32 ? boundary : limit - 1).replace(/[,:;]$/, '') + '…';
}
