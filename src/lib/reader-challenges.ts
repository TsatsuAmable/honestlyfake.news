import { z } from 'astro/zod';
import config from '../data/challenge-pilot.json';

import targets from '../../intake/targets.json';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const line = z.string().trim().min(1).max(1500);
const externalSource = z.string().url().refine(url => url.startsWith('https://'));
const approvedChallenge = z.object({
  id: slug, article: slug, point: slug, publicationConsent: z.literal(true),
  disputed: line, objection: line, reply: line, source: externalSource.optional()
}).strict();
const intake = z.object({
  article: slug, point: slug,
  enabled: z.boolean(),
  endpoint: z.string().url().refine(value => {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password &&
      url.pathname === '/api/reader-challenges' && !url.search && !url.hash;
  }).nullable()

}).strict().parse(config);

const records = Object.entries(import.meta.glob('../data/reader-challenges/*.json', { eager: true, import: 'default' }))
  .map(([filename, value]) => {
    const parsed = approvedChallenge.safeParse(value);
    if (!parsed.success) throw new Error(filename + ': ' + parsed.error.message);
    return parsed.data;
  });
if (new Set(records.map(record => record.id)).size !== records.length) {
  throw new Error('Reader challenge IDs must be unique.');
}

const sample = {
  id: 'preview-example', disputed: 'Calling it an opening leaves out who closed the market in the first place.',
  objection: 'Other policies and market conditions can close off trade too. How do you know this restriction was the cause?',
  reply: 'The cited audit says sanctions likely contributed to the decline, not that they caused all of it. The narrower point is about credit for lifting a restriction the same actor imposed.',
  source: undefined
};

export type Challenge = typeof sample | z.infer<typeof approvedChallenge>;

export function challengesFor(article: string, point: string) {
  const pilot = article === intake.article && point === intake.point;
  const items: Challenge[] = records.filter(item => item.article === article && item.point === point);
  const demo = pilot && items.length === 0 && process.env.HFN_PREVIEW === '1';
  const preview = process.env.HFN_PREVIEW === '1';
  const supported = Object.hasOwn(targets, article) && targets[article as keyof typeof targets].includes(point);
  return {
    items: demo ? [sample] : items, demo, preview,
    intake: supported && (intake.enabled || preview),
    endpoint: intake.endpoint || '/api/reader-challenges'
  };
}

export function validateChallengeTargets(cases: Map<string, Set<string>>) {
  const pairs = Object.entries(targets).flatMap(([article, points]) => points.map(point => ({ article, point })));
  for (const item of [...records, intake, ...pairs]) {
    if (!cases.get(item.article)?.has(item.point)) {
      throw new Error('Unknown reader challenge target: ' + item.article + '/' + item.point);
    }
  }
}
