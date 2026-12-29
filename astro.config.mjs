import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// GitHub Pages passes the real address in during deployment (see
// .github/workflows/deploy.yml), so this file does not change when you
// connect your own domain.
export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  base: process.env.BASE_PATH || '/',
  publicDir: './files',
  integrations: [sitemap()],
});
