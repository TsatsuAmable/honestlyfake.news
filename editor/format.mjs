const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function fromFile(raw) {
  const { editorial, paragraphs, ...data } = JSON.parse(raw);
  if (editorial?.status !== 'draft') throw new Error('Only drafts can be edited here.');
  return { ...data, paragraphs: paragraphs.map(parts => ({ parts })) };
}
export function toFile(form) {
  const { editorial, paragraphs, ...data } = structuredClone(form);
  const rows = paragraphs.map(({ parts }) => parts);
  const passages = new Map();
  for (const part of [data.headline, ...rows].flat()) {
    if (!part.text) throw new Error('Each passage needs text.');
    if (!part.id) { delete part.id; continue; }
    if (!idPattern.test(part.id)) throw new Error('Use lowercase hyphenated passage IDs.');
    if (passages.has(part.id)) throw new Error('Duplicate passage ID: ' + part.id);
    passages.set(part.id, part.text);
  }
  const matched = new Set();
  for (const point of data.points) {
    if (matched.has(point.id)) throw new Error('Duplicate comparison ID: ' + point.id);
    if (!passages.has(point.id)) throw new Error('Give ' + point.id + ' a matching passage in the brief.');
    matched.add(point.id);
    point.fictionQuote = passages.get(point.id);
  }
  if (matched.size !== passages.size) throw new Error('Every marked passage needs a matching comparison.');
  const review = data.readerReview;
  if (review && ![...review.fairReading ?? [], review.changeOurMind, ...Object.values(review.check ?? {})].some(value =>
    typeof value === 'string' ? value.trim() : value?.text?.trim() || value?.url?.trim()
  )) delete data.readerReview;
  for (const section of [...data.points.map(p => p.evidence), ...(data.interpretation ?? []).map(p => p.body), ...(data.readerReview?.fairReading ? [data.readerReview.fairReading] : [])]) {
    for (const field of section) {
      field.text ??= '';
      if (!field.url) delete field.url;
    }
  }
  for (const key of ['illustration', 'shareImage']) if (!data[key]?.path) delete data[key];
  if (data.illustration && !data.illustration.caption) delete data.illustration.caption;
  for (const key of ['regions', 'interpretation', 'aiDisclosure']) if (!data[key]?.length) delete data[key];
  if (data.comparisonHeading?.trim()) data.comparisonHeading = data.comparisonHeading.trim();
  else delete data.comparisonHeading;
  data.title = data.headline.map(part => part.text).join('');
  if (!data.title.trim() || data.title !== data.title.trim()) throw new Error('Headline cannot start or end with spaces.');
  return JSON.stringify({ ...data, paragraphs: rows, editorial: { status: 'draft' } }, null, 2) + '\n';
}
