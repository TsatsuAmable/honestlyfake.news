import { defineConfig } from 'astro/config';
export default defineConfig({
  output: 'static',
  site: 'https://honestlyfake.news',
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'always' }
});
