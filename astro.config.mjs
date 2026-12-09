import { defineConfig } from 'astro/config';
import { writeArchiveIndex } from './src/lib/archive-index.mjs';
export default defineConfig({
  integrations: [{ name: 'honestlyfake-archive', hooks: { 'astro:build:done': ({ dir, logger }) => {
    logger.info('Indexed ' + writeArchiveIndex(dir) + ' rendered articles for the archive.');
  } } }],
  output: 'static',
  site: process.env.SITE_ORIGIN || 'https://honestlyfake.news',
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'always' }
});
