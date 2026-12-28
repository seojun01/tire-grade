// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

const { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL: vercel } = process.env;

// https://astro.build/config
export default defineConfig({
  site: SITE_URL || (vercel ? `https://${vercel}` : 'http://localhost:4321'),
  integrations: [sitemap()],
  build: { inlineStylesheets: 'always' },
});
