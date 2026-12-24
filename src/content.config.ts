import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const text = z.string().trim().min(1);
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const https = z.string().url().refine(value => value.startsWith('https://'), 'Use an HTTPS source');
const opening = z.array(z.object({ text: z.string().min(1), id: id.optional() })).min(1);
const prose = z.array(z.object({ text: z.string(), url: https.optional() })).min(1);
const editorial = z.discriminatedUnion('status', [
  z.object({ status: z.literal('draft') }).strict(),
  z.object({ status: z.literal('approved'), approvedBy: text, approvedAt: z.string().datetime({ offset: true }) }).strict(),
]);
const readerReview = z.object({
  fairReading: prose,
  changeOurMind: text,
  check: z.object({ prompt: text, sourceLabel: text, sourceUrl: https }),
});
const cases = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/cases' }),
  schema: z.object({
    editorial,
    title: text, standfirst: text, summary: text, tags: z.array(text).min(1), regions: z.array(text).min(1).optional(), order: z.number(),
    headline: opening, paragraphs: z.array(opening).min(1), reveal: text, reflection: text.optional(), comparisonHeading: text.optional(),
    source: z.object({ url: https, title: text, credit: text, publication: text, location: text.optional(), revision: text.optional() }),
    points: z.array(z.object({
      id, headline: text, fictionQuote: text, sourceUrl: https, sourceQuote: text, note: text,
      question: text, context: text, assumption: text, take: text, evidence: prose,
      table: z.object({ caption: text, columns: z.array(text).min(2), rows: z.array(z.array(text)).min(1) })
        .refine(t => t.rows.every(row => row.length === t.columns.length), "Match each row to the column headings").optional()
    })).min(1),
    questions: z.array(text).min(1),
    interpretation: z.array(z.object({ label: text, body: prose })).optional(),
    readerReview: readerReview.optional(),
    aiDisclosure: text.optional(),
    illustration: z.object({ path: z.string().regex(/^illustrations\/[a-z0-9-]+\.jpg$/), width: z.number().int().positive(), height: z.number().int().positive(), alt: text, caption: text.optional() }).optional(),
    shareImage: z.object({ path: z.string().regex(/^social\/[a-z0-9-]+\.jpg$/), alt: text, artwork: z.boolean().optional() }).optional(),
  }).superRefine((entry, ctx) => {
    const refs = [...entry.headline, ...entry.paragraphs.flat()].filter(part => part.id);
    const pointIds = new Set();
    if (entry.editorial.status === 'approved' && !entry.readerReview) {
      ctx.addIssue({code:'custom', path:['readerReview'], message:'Approved cases need a fair reading and a sourced reader check'});
    }
    if (entry.readerReview) {
      const allowedSources = [entry.source.url, ...entry.points.flatMap(point => point.evidence.map(part => part.url))];
      if (!allowedSources.includes(entry.readerReview.check.sourceUrl)) {
        ctx.addIssue({code:'custom', path:['readerReview','check','sourceUrl'], message:'Use the original report or an existing evidence link'});
      }
    }
    if (entry.headline.map(part => part.text).join('') !== entry.title) ctx.addIssue({code:'custom', message:'Title must match the displayed headline'});
    for (const [i, point] of entry.points.entries()) {
      if (pointIds.has(point.id) || refs.filter(ref => ref.id === point.id && ref.text === point.fictionQuote).length !== 1) {
        ctx.addIssue({code:'custom', path:['points',i,'id'], message:'Give each point a unique ID matching one exact passage in the fictional brief'});
      }
      pointIds.add(point.id);
    }
    if (refs.length !== pointIds.size) ctx.addIssue({code:'custom', message:'Every marked passage must belong to exactly one point'});
  })
});

// Paired real reports have no fictional brief, reveal or invented quotations.
const report = z.object({
  publication: text, date: z.string().date(), credit: text, title: text, url: https,
  event: text, action: prose,
  reply: z.object({ label: text, speaker: text, url: https, quote: text, highlight: text })
    .refine(({quote, highlight}) => quote.split(highlight).length === 2, 'Highlight one exact passage in the reply'),
});
const analysis = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/cases/analysis' }),
  schema: z.object({
    editorial, title: text, standfirst: text, summary: text, teaser: text.max(130),
    tags: z.array(text).min(1), regions: z.array(text).min(1),
    reports: z.tuple([report, report]), context: prose,
    points: z.array(z.object({ id, headline: text, body: prose, closing: prose.optional() })).min(1),
    readerReview, aiDisclosure: text,
  }).strict().superRefine(({ reports, points, readerReview }, ctx) => {
    if (reports[0].url === reports[1].url || reports[0].date > reports[1].date) {
      ctx.addIssue({code:'custom', path:['reports'], message:'Use two distinct reports in chronological order'});
    }
    if (new Set(points.map(p => p.id)).size !== points.length) {
      ctx.addIssue({code:'custom', path:['points'], message:'Use unique section IDs'});
    }
    const links = reports.flatMap(r => [r.url, r.reply.url, ...r.action.map(part => part.url)]);
    if (!links.includes(readerReview.check.sourceUrl)) {
      ctx.addIssue({code:'custom', path:['readerReview','check'], message:'Link the check to a source in the comparison'});
    }
  }),
});
export const collections = { cases, analysis };
