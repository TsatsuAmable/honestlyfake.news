import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fromFile, toFile } from './format.mjs';
import { makeConfig, verifyPrivateRepo } from './config.mjs';

const sample = JSON.parse(readFileSync('src/content/cases/venezuela.json', 'utf8'));
const draft = { ...sample, editorial: { status: 'draft' } };

test('existing nested story round trips without losing text, metadata or anchors', () => {
  assert.deepEqual(JSON.parse(toFile(fromFile(JSON.stringify(draft)))), draft);
});

test('saved text updates the title and matching fictional excerpts', () => {
  const form = fromFile(JSON.stringify(draft));
  form.headline[0].text += ' today';
  const p = form.paragraphs.flatMap(row => row.parts).find(part => part.id === draft.points[0].id);
  p.text += ' only';
  const edited = JSON.parse(toFile(form));
  assert.equal(edited.title, draft.title + ' today');
  assert.equal(edited.points[0].fictionQuote, p.text);
  assert.deepEqual(edited.editorial, { status: 'draft' });
});

test('refuses approved input and duplicate or missing quote targets', () => {
  assert.throws(() => fromFile(JSON.stringify(sample)), /draft/);
  const form = fromFile(JSON.stringify(draft));
  form.points[0].id = 'missing-target';
  assert.throws(() => toFile(form), /matching passage/);
  form.points[0].id = form.points[1].id;
  assert.throws(() => toFile(form), /Duplicate/);
});

test('CMS only writes to the private workspace drafts folder; uses Astro preview routes', () => {
  assert.throws(() => makeConfig('TsatsuAmable/honestlyfake.news'), /public/);
  const config = makeConfig('example/private-drafts');
  assert.equal(config.backend.repo, 'example/private-drafts');
  assert.equal(config.collections[0].folder, 'drafts');
  assert.equal(config.collections[0].preview_path, 'cases/{{slug}}/');
});

test('deployment requires proof that GitHub repository is private', async () => {
  await assert.rejects(verifyPrivateRepo('example/private-drafts', '', async () => {}), /token/);
  const github = data => async () => new Response(JSON.stringify(data));
  await assert.rejects(verifyPrivateRepo('example/private-drafts', 'fixture', github({
    private: false, full_name: 'example/private-drafts',
  })), /not verified/);
  await assert.rejects(verifyPrivateRepo('example/private-drafts', 'fixture', github({
    private: true, full_name: 'example/other',
  })), /not verified/);
  await verifyPrivateRepo('example/private-drafts', 'fixture', github({
    private: true, full_name: 'Example/Private-Drafts',
  }));
});

test('an edited synthetic draft renders in the actual Astro template and stays out of the release', async () => {
  const { mkdtemp, readFile, rm, writeFile, access } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { buildEditor } = await import('./build.mjs');
  const work = await mkdtemp(join(tmpdir(), 'hfn-test-'));
  try {
    const title = 'Private editor smoke test only';
    const form = fromFile(JSON.stringify(draft));
    form.headline = [{ text: title }];
    const name = 'editor-smoke-test-only';
    await writeFile(join(work, name + '.json'), toFile(form));
    const output = join(work, 'out');
    await buildEditor({ repo: 'example/private-drafts', origin: 'https://editor.example.com', output, draftFolder: work });
    const html = await readFile(join(output, 'cases', name, 'index.html'), 'utf8');
    assert.match(html, /<h1[^>]*>Private editor smoke test only<\/h1>/);
    assert.match(await readFile(join(output, 'editor/previews/index.html'), 'utf8'), /cases\/editor-smoke-test-only\//);
    const analysis = await readFile(join(output, 'analysis', 'belize-71-days', 'index.html'), 'utf8');
    assert.match(analysis, /Media analysis/);
    assert.match(analysis, /noindex,nofollow/);
    await access(join(output, 'editor', 'sveltia-cms.mjs'));
    await assert.rejects(access(join('dist', 'editor')));
    await assert.rejects(access(join('dist', 'cases', name)));
  } finally {
    await rm(work, { recursive: true, force: true });
  }
});

test('the draft editor exposes and preserves the article reader checks', () => {
  const field = makeConfig('example/private-drafts').collections[0].fields.find(item => item.name === 'readerReview');
  assert.deepEqual(field?.fields.map(item => item.name), ['fairReading', 'changeOurMind', 'check']);
  assert.deepEqual(JSON.parse(toFile(fromFile(JSON.stringify(draft)))).readerReview, draft.readerReview);
  const empty = fromFile(JSON.stringify(draft));
  empty.readerReview = { fairReading: [], check: {} };
  assert.ok(!('readerReview' in JSON.parse(toFile(empty))));
});
