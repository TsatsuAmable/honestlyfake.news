import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

// Ship only the names of published routes to the Worker, never the articles.
const directory = new URL('../src/content/cases/', import.meta.url);
const targets = {};
for (const file of readdirSync(directory).filter(name => name.endsWith('.json')).sort()) {
  const { editorial, points } = JSON.parse(readFileSync(new URL(file, directory), 'utf8'));
  if (editorial.status === 'approved') targets[file.slice(0,-5)] = points.map(point => point.id);
}
writeFileSync(new URL('../intake/targets.json', import.meta.url), JSON.stringify(targets, null, 2) + '\n');
