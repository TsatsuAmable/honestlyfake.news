const area = document.querySelector('[data-archive]');
const api = area.dataset.archive;
const filters = document.getElementById('archive-filters');
const query = new URLSearchParams(location.search);
const q = (query.get('q') || '').trim().slice(0, 160);
const region = query.get('region') || '';
const theme = query.get('theme') || '';
const input = document.getElementById('arc-q');
const regionField = document.getElementById('arc-region');
const themeField = document.getElementById('arc-theme');
const toggle = filters.querySelector('summary');
const reveal = () => { filters.open = true; };
input.addEventListener('focus', reveal);
input.addEventListener('click', reveal);
const outsideForm = target => target instanceof Node && !input.form.contains(target);
document.addEventListener('click', event => {
  if (filters.open && outsideForm(event.target)) filters.open = false;
});
input.form.addEventListener('focusout', event => {
  if (filters.open && matchMedia('(min-width:52rem)').matches && outsideForm(event.relatedTarget)) filters.open = false;
});
input.form.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !filters.open) return;
  event.preventDefault();
  filters.open = false;
  if (filters.contains(document.activeElement) && document.activeElement !== toggle) toggle.focus();
});
input.value = q;
if ([...regionField.options].some(item => item.value === region)) regionField.value = region;
if ([...themeField.options].some(item => item.value === theme)) themeField.value = theme;

const status = document.getElementById('arc-status');
const list = document.getElementById('arc-results');
const pagination = document.getElementById('arc-pages');
const dateLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const norm = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const terms = [...new Set(norm(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean))];

function score(record) {
  const headline = norm(record.title);
  const summary = norm([record.summary, ...record.themes, ...record.regions].join(' '));
  const body = norm(record.body || '');
  const weights = terms.map(term => headline.includes(term) ? 8 : summary.includes(term) ? 4 : body.includes(term) ? 1 : 0);
  return weights.some(weight => weight === 0) ? -1 : weights.reduce((a,b) => a + b, 0);
}
function node(name, text) {
  const element = document.createElement(name);
  element.textContent = text;
  return element;
}
function card(story) {
  const li = node('li', ''), heading = node('h2', ''), anchor = node('a', story.title);
  anchor.href = story.href;
  heading.append(anchor);
  const copy = node('div', '');
  copy.className = 'arc-story';
  if (story.kind === 'analysis') {
    const label = node('span', 'Media analysis');
    label.className = 'label';
    copy.append(label);
  }
  copy.append(heading, node('p', story.teaser ?? story.summary));
  li.append(copy);
  if (story.date) {
    const date = node('time', dateLabel.format(new Date(story.date)));
    date.dateTime = story.date;
    const metadata = node('span', '');
    metadata.className = 'card-date';
    metadata.append(date);
    if (story.primaryRegion) {
      const regions = node('span', story.primaryRegion);
      regions.className = 'card-regions';
      metadata.append(' · ', regions);
    }
    if (story.sourceLocation) metadata.append(' · Based on reporting about ' + story.sourceLocation);
    copy.append(metadata);
  }
  if (story.thumbnail) {
    li.className = 'arc-has-thumb';
    const picture = node('picture', ''), source = node('source', ''), image = node('img', '');
    picture.className = 'arc-thumb';
    source.media = '(min-width:52rem)';
    source.srcset = story.thumbnail;
    image.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    image.alt = '';
    image.width = 144;
    image.height = 72;
    image.loading = 'lazy';
    image.decoding = 'async';
    picture.append(source, image);
    li.append(picture);
  }
  return li;
}
const applied = document.getElementById('arc-applied');
const filterLinks = document.getElementById('arc-filter-links');
const clear = document.getElementById('arc-clear');
const empty = document.getElementById('arc-empty');
const emptyNote = document.getElementById('arc-empty-note');
const detective = empty.querySelector('.arc-empty-detective');
const emptyActions = document.getElementById('arc-empty-actions');
const active = { q, region: regionField.value, theme: themeField.value };

function archiveHref(overrides = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...active, ...overrides })) {
    if (value) params.set(key, String(value));
  }
  const suffix = params.toString();
  return suffix ? api + '?' + suffix : api;
}
function link(label, href) {
  const anchor = node('a', label);
  anchor.href = href;
  return anchor;
}
const clearHref = archiveHref({ region: '', theme: '' });
for (const key of ['region', 'theme']) {
  if (!active[key]) continue;
  const remove = link(active[key], archiveHref({ [key]: '' }));
  remove.setAttribute('aria-label', 'Remove ' + key + ': ' + active[key]);
  const cross = node('span', '×');
  cross.setAttribute('aria-hidden', 'true');
  remove.append(cross);
  filterLinks.append(remove);
}
clear.href = clearHref;
applied.hidden = !filterLinks.childElementCount;

function showEmpty(statusText, note, ...actions) {
  status.textContent = statusText;
  emptyNote.textContent = note;
  emptyActions.replaceChildren(...actions);
  empty.hidden = false;
}
function showNoMatches(reason, statusText, ...actions) {
  empty.dataset.reason = reason;
  if (reason === 'search') detective.src = detective.dataset.src;
  showEmpty(statusText,
    reason === 'search'
      ? 'We make up the news, not the search results.'
      : 'It is right that we respect your filters. However, we are pleased to report that not a single story got through.',
    ...actions);
}
async function filter() {
  status.textContent = 'Searching…';
  try {
    const response = await fetch(api + (terms.length ? 'search-index.json' : 'catalog.json'));
    if (!response.ok) throw new Error('Archive index unavailable');
    const records = await response.json();
    const matches = q && !terms.length ? [] : records
      .map((record, order) => ({ record, order, score: score(record) }))
      .filter(hit => hit.score >= 0);
    const hits = matches.filter(({ record }) => (!active.region || record.regions.includes(active.region)) &&
      (!active.theme || record.themes.includes(active.theme)))
      .sort((a,b) => b.score - a.score || a.order - b.order);
    const size = 20, max = Math.max(1, Math.ceil(hits.length / size));
    const at = Math.max(1, Math.min(max, Number.parseInt(query.get('p'), 10) || 1));
    list.replaceChildren(...hits.slice((at - 1) * size, at * size).map(hit => card(hit.record)));
    if (hits.length) {
      status.textContent = hits.length + (hits.length === 1 ? ' story found.' : ' stories found.');
    } else if (matches.length && (active.region || active.theme)) {
      clear.hidden = true;
      showNoMatches('filters', 'No stories match these filters.', link('Clear filters', clearHref));
    } else if (q) {
      showNoMatches('search', 'No stories match that search.',
        link('Edit search', '#arc-q'), link('Browse all stories', api));
    } else {
      showEmpty('No stories are in the archive yet.', 'Check back after the next edition.');
    }
    pagination.replaceChildren();
    if (at > 1) pagination.append(link('← Previous', archiveHref({ p: at - 1 })));
    if (max > 1) pagination.append(node('span', 'Page ' + at + ' of ' + max));
    if (at < max) pagination.append(link('Next →', archiveHref({ p: at + 1 })));
  } catch {
    status.textContent = 'Search is unavailable. You can still browse the stories below.';
  }
}
if (q || active.region || active.theme) filter();
