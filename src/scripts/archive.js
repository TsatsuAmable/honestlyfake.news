const area = document.querySelector('[data-archive]');
const api = area.dataset.archive;
const filters = document.getElementById('archive-filters');
const desktop = matchMedia('(min-width:52rem)');
const sizeFilters = () => { filters.open = desktop.matches; };
sizeFilters();
desktop.addEventListener('change', sizeFilters);
const query = new URLSearchParams(location.search);
const q = (query.get('q') || '').trim().slice(0, 160);
const region = query.get('region') || '';
const theme = query.get('theme') || '';
const input = document.getElementById('arc-q');
const regionField = document.getElementById('arc-region');
const themeField = document.getElementById('arc-theme');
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
function pageLink(page, label) {
  const params = new URLSearchParams(query);
  params.set('p', String(page));
  const link = node('a', label);
  link.href = api + '?' + params;
  return link;
}
async function filter() {
  status.textContent = 'Searching…';
  try {
    const response = await fetch(api + (terms.length ? 'search-index.json' : 'catalog.json'));
    if (!response.ok) throw new Error('Archive index unavailable');
    const records = await response.json();
    const hits = records.filter(record => (!regionField.value || record.regions.includes(regionField.value)) &&
      (!themeField.value || record.themes.includes(themeField.value)))
      .map((record, order) => ({ record, order, score: score(record) }))
      .filter(hit => hit.score >= 0).sort((a,b) => b.score - a.score || a.order - b.order);
    const size = 20, max = Math.max(1, Math.ceil(hits.length / size));
    const at = Math.max(1, Math.min(max, Number.parseInt(query.get('p'), 10) || 1));
    list.replaceChildren(...hits.slice((at - 1) * size, at * size).map(hit => card(hit.record)));
    status.textContent = hits.length ? hits.length + (hits.length === 1 ? ' story found.' : ' stories found.') : 'No stories match. Try clearing a filter.';
    pagination.replaceChildren();
    if (at > 1) pagination.append(pageLink(at - 1, '← Previous'));
    if (max > 1) pagination.append(node('span', 'Page ' + at + ' of ' + max));
    if (at < max) pagination.append(pageLink(at + 1, 'Next →'));
  } catch {
    status.textContent = 'Search is unavailable. You can still browse the stories below.';
  }
}
if (q || regionField.value || themeField.value) filter();
