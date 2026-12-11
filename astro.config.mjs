// @ts-check
import { defineConfig } from 'astro/config';

// A fully static site hosted on Cloudflare Pages. The one dynamic piece, the enquiry form's
// /api/enquiry, is a Pages Function in functions/api/enquiry.ts (outside Astro).
export default defineConfig({
  // Used for canonical URLs and social preview images. Set SITE_URL in the Pages build variables.
  site: process.env.SITE_URL || 'https://www.nadrixsolutions.com',
  // Clean URLs: /about, /blog/<slug>. Pages are built as about.html etc.; Pages serves them
  // without the extension, and public/_redirects sends the old .html addresses there.
  trailingSlash: 'never',
  build: { format: 'file' },
  // Keep whitespace exactly as written: compression would glue words to tags (e.g. "</strong> Unit").
  compressHTML: false,
  output: 'static',
});
