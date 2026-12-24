import { cp, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeConfig, verifyPrivateRepo } from './config.mjs';
import { fromFile, toFile } from './format.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const escaped = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);

export async function buildEditor({ repo, origin, output, draftFolder, workspace = root }) {
  const config = { ...makeConfig(repo), site_url: origin, display_url: origin + "/editor/previews/" };
  const temp = await mkdtemp(join(tmpdir(), 'hfn-editor-build-'));
  try {
    for (const path of ['src', 'public', 'intake/targets.json', 'astro.config.mjs', 'package.json']) {
      await cp(resolve(workspace, path), join(temp, path), { recursive: true });
    }
    const drafts = [];
    const cases = join(temp, 'src/content/cases');
    for (const file of await readdir(draftFolder, { withFileTypes: true })) {
      if (!file.isFile() || !/^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(file.name)) continue;
      const raw = await readFile(join(draftFolder, file.name), 'utf8');
      const entry = JSON.parse(toFile(fromFile(raw)));
      const slug = file.name.slice(0, -5);
      // Only the isolated preview copy is edited; public source files are untouched.
      await writeFile(join(cases, file.name), JSON.stringify(entry));
      drafts.push({ slug, title: entry.title });
    }
    const { symlink } = await import('node:fs/promises');
    await symlink(join(workspace, 'node_modules'), join(temp, 'node_modules'), 'junction');
    const childEnv = { ...process.env, HFN_PREVIEW: '1', SITE_ORIGIN: origin, SITE_BASE: '/' };
    delete childEnv.HFN_EDITOR_REPO_TOKEN;
    const astro = spawnSync(process.execPath, [join(workspace, 'node_modules/astro/astro.js'), 'build'], {
      cwd: temp, env: childEnv, stdio: 'inherit',
    });
    if (astro.status !== 0) throw astro.error ?? new Error('Astro preview build failed');
    for (const { slug } of drafts) {
      await stat(join(temp, 'dist', 'cases', slug, 'index.html'));
    }
    const built = join(temp, 'dist', 'editor');
    await mkdir(built, { recursive: true });
    const vendor = join(workspace, 'node_modules/@sveltia/cms/dist');
    for (const asset of ['sveltia-cms.mjs', 'chunks'])
      await cp(join(vendor, asset), join(built, asset), { recursive: true });
    await cp(join(root, 'editor/format.mjs'), join(built, 'format.mjs'));
    await writeFile(join(built, 'config.json'), JSON.stringify(config));
    await writeFile(join(built, 'boot.mjs'), [
      "import './sveltia-cms.mjs';",
      "import { fromFile, toFile } from './format.mjs';",
      "const config = await fetch('./config.json').then(response => { if (!response.ok) throw new Error('Could not load editor settings'); return response.json(); });",
      "window.CMS.registerCustomFormat('hfn-draft', 'json', { fromFile, toFile });",
      "window.CMS.init({ config: { ...config, load_config_file: false } });",
    ].join('\n'));
    await writeFile(join(built, 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>HonestlyFake.news draft editor</title><script>window.CMS_MANUAL_INIT = true</script><script type="module" src="./boot.mjs"></script></head><body><noscript>JavaScript is required for the editor.</noscript></body></html>');
    await mkdir(join(built, 'previews'), { recursive: true });
    const list = drafts.map(({ slug, title }) => '<li><a href="/cases/' + slug + '/">' + escaped(title) + '</a></li>').join('');
    await writeFile(join(built, 'previews', 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Private story previews</title><style>body{font:1rem/1.6 system-ui;max-width:45rem;margin:3rem auto;padding:0 1rem}li{margin-block:.75rem}</style></head><body><main><h1>Private story previews</h1><p>These pages use the live article layout. After saving an edit, wait for the next successful preview build.</p><p><a href="/editor/">Open the story editor</a></p>' + (list ? '<ul>' + list + '</ul>' : '<p>No drafts in the latest build.</p>') + '</main></body></html>');
    await writeFile(join(temp, 'dist', '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: private, no-store\n  Referrer-Policy: no-referrer\n');
    await rm(output, { recursive: true, force: true });
    await cp(join(temp, 'dist'), output, { recursive: true });
    return drafts;
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { HFN_EDITOR_REPO: repo, HFN_EDITOR_REPO_TOKEN: token, HFN_EDITOR_HOST_PRIVATE: confirmed, REPOSITORY_URL, URL: host } = process.env;
  if (confirmed !== '1') throw new Error('Enable and test host protection before setting HFN_EDITOR_HOST_PRIVATE=1.');
  const expected = 'https://github.com/' + repo?.toLowerCase();
  if (REPOSITORY_URL?.toLowerCase().replace(/\.git$/, '') !== expected)
    throw new Error('The deployment checkout must come from the private editor repository.');
  await verifyPrivateRepo(repo, token);
  if (!host || new URL(host).protocol !== 'https:') throw new Error('A protected HTTPS deployment URL is required.');
  await mkdir(join(root, 'drafts'), { recursive: true });
  await buildEditor({ repo, origin: new URL(host).origin, output: join(root, 'dist-editor'), draftFolder: join(root, 'drafts') });
}
