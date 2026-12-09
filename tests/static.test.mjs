import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const home = readFileSync('dist/index.html','utf8');
const story = readFileSync('dist/cases/venezuela/index.html','utf8');
test('home indexes the real pilot and links to its page', () => {
  assert.match(home,/href="[^"]*\/cases\/venezuela\/"/);
  assert.match(home,/Americans optimistic about future, poll shows/);
  assert.match(home,/<h1[^>]*>Fake news<\/h1>/);
  assert.doesNotMatch(home,/Same story\.|Different names\.|>Venezuela<|Semafor|role reversal/i);
});
test('each matched point has a quote, cross-link and share target', () => {
  for(const id of ['rescue','mandate','halo']) {
    for(const anchor of ['the-', 'share-', 'evidence-']) assert.ok(story.includes('id="'+anchor+id+'"'));
    assert.ok(story.includes('href="#evidence-'+id+'"'));
    assert.ok(story.includes('data-share="evidence-'+id+'"'));
  }
});
test('reader disclosures survive the template, without sharing the footer', () => {
  assert.match(story,/Fictional role reversal/);
  assert.match(story,/How this was made/);
  assert.doesNotMatch(story,/data-share="disclaimer"/);
  assert.match(story,/noindex,nofollow/);
});
