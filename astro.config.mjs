// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// with a custom domain later, change `site` here and in public/robots.txt, and add public/CNAME
export default defineConfig({
  site: 'https://jannikgraebner.github.io',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap()],
});
