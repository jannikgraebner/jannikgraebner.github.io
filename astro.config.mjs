// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// the dev server serves a picture of src/assets under an address that does not change with the file (/_image?href=...)
// and lets the browser keep it for a year, so a picture that is written again, e.g. a still of a research figure
// (scripts/research/stills.mjs), would show only after the browser's cache is emptied. with this plugin the browser
// asks for it again on every load. the built site is not concerned: there a picture's name carries a hash of its content
/** @type {import('vite').Plugin} */
const freshPictures = {
  name: 'fresh-pictures',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      if (request.url?.startsWith('/_image')) {
        const writeHead = response.writeHead.bind(response);
        // Astro hands its headers to writeHead as an object, the last argument
        response.writeHead = /** @type {typeof response.writeHead} */ (
          (/** @type {number} */ status, /** @type {any[]} */ ...rest) => {
            const headers = rest.at(-1);
            if (headers !== null && typeof headers === 'object' && !Array.isArray(headers)) {
              for (const name of Object.keys(headers)) {
                if (name.toLowerCase() === 'cache-control') headers[name] = 'no-cache';
              }
            }
            return writeHead(status, ...rest);
          }
        );
      }
      next();
    });
  },
};

// with a custom domain later, change `site` here and in public/robots.txt, and add public/CNAME
export default defineConfig({
  site: 'https://jannikgraebner.github.io',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap()],
  vite: { plugins: [freshPictures] },
});
