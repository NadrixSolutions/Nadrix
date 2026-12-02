// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

export default defineConfig({
  // Used for canonical URLs and social preview images. Set SITE_URL in the Cloudflare build
  // settings while the site runs on a workers.dev address.
  site: process.env.SITE_URL || 'https://www.nadrixsolutions.com',
  // Clean URLs: /about, /blog/<slug>. Pages are built as about.html etc.; Cloudflare serves them
  // without the extension and redirects the old .html addresses (/about.html → /about) itself.
  trailingSlash: 'never',
  build: { format: 'file' },
  // Keep whitespace exactly as written: compression would glue words to tags (e.g. "</strong> Unit").
  compressHTML: false,
  // Pages are prerendered at build time; only /api/enquiry runs on demand, in the Worker.
  output: 'static',
  adapter: cloudflare({ imageService: 'passthrough' }),
  // No sessions, so the Worker needs no KV namespace.
  session: false,
});
