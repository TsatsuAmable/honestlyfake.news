function assertRepo(repo) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '') || repo.toLowerCase() === 'tsatsuamable/honestlyfake.news')
    throw new Error('Set the separate private draft repository, never the public site repository.');
}
export async function verifyPrivateRepo(repo, token, request = fetch) {
  assertRepo(repo);
  if (!token) throw new Error('Repository verification requires a GitHub metadata-read token.');
  const response = await request('https://api.github.com/repos/' + repo, {
    headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token },
    redirect: 'error',
  });
  if (!response.ok) throw new Error('Cannot verify private draft repository: HTTP ' + response.status);
  const data = await response.json();
  if (data.private !== true || data.full_name?.toLowerCase() !== repo.toLowerCase())
    throw new Error('Draft repository was not verified as private.');
}
const f = (name, label, widget = 'string', settings = {}) => ({ name, label, widget, ...settings });
const text = (name, label) => f(name, label, 'text');
const opt = (name, label, widget) => f(name, label, widget, { required: false });
const group = (name, label, fields, settings) => f(name, label, 'object', { fields, ...settings });
const list = (name, label, fields, settings) => f(name, label, 'list', { fields, min: 1, ...settings });
const integer = (name, label) => f(name, label, 'number', { value_type: 'int' });
const exactText = (required = true) => f('text', 'Text', 'code', { required, output_code_only: true, allow_language_selection: false });
const prose = (name, label) => list(name, label, [exactText(false), opt('url', 'Source URL')]);
const parts = (name, label) => list(name, label, [
  exactText(),
  f('id', 'Comparison ID', 'string', { required: false, hint: 'Set only on the exact excerpt. Keep surrounding punctuation and spaces.' }),
]);
export function makeConfig(repo, branch = 'main') {
  assertRepo(repo);
  return {
    backend: { name: 'github', repo, branch },
    media_folder: 'public/editor-media', public_folder: '/editor-media',
    collections: [{
      name: 'drafts', label: 'Story drafts', folder: 'drafts', create: false, delete: false,
      format: 'hfn-draft', preview_path: 'cases/{{slug}}/', editor: { preview: false },
      fields: [
        f('title', 'Story name', 'hidden'), parts('headline', 'Headline'),
        text('standfirst', 'Standfirst'), text('summary', 'Summary for shares'),
        list('paragraphs', 'Article paragraphs', [parts('parts', 'Passages in this paragraph')]),
        text('reveal', 'Reveal'), opt('comparisonHeading', 'Comparison section heading'), text('reflection', 'Reflection'),
        group('source', 'Original article', [f('title', 'Title'), f('credit', 'Byline'), f('publication', 'Publication'), f('url', 'Article URL')]),
        list('points', 'Comparisons and evidence', [
          f('id', 'Comparison ID'), f('headline', 'Card headline'), f('sourceUrl', 'Source URL'),
          text('sourceQuote', 'Source excerpt'), text('note', 'Comparison note'),
          f('question', 'Evidence question'), text('context', 'Context'), text('assumption', 'Assumption'),
          text('take', 'Our take'), prose('evidence', 'Evidence'),
        ]),
        group('readerReview', 'Mistrust the editor', [
          prose('fairReading', 'A fair reading'),
          text('changeOurMind', 'What would change our minds'),
          group('check', 'Check it yourself', [
            text('prompt', 'Reader check'), f('sourceLabel', 'Source link text'), f('sourceUrl', 'Existing evidence or original article URL'),
          ]),
        ], { required: false }),
        f('questions', 'Questions worth keeping', 'list', { min: 1 }),
        list('interpretation', 'Additional interpretation', [f('label', 'Heading'), prose('body', 'Prose')], { required: false, min: 0 }),
        f('tags', 'Themes', 'list', { min: 1 }), opt('regions', 'Regions', 'list'),
        integer('order', 'Sort order'), opt('aiDisclosure', 'AI disclosure', 'text'),
        group('illustration', 'Illustration', [
          f('path', 'Existing illustrations/ path'), f('alt', 'Alternative text'),
          integer('width', 'Width'), integer('height', 'Height'), opt('caption', 'Caption'),
        ], { required: false }),
        group('shareImage', 'Share image', [f('path', 'Existing social/ path'), f('alt', 'Alternative text')], { required: false }),
      ],
    }],
  };
}
