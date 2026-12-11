# Nadrix Solutions website

Astro site on **Cloudflare Pages**. Blog posts and events come from **Sanity**; the contact-page enquiry form sends email through **Resend**.

```
src/
  pages/             one .astro file per page (markup from the redesign)
    blog/[slug].astro   article pages, built from Sanity
    404.astro
  layouts/BaseLayout.astro   <head>, header, footer, scripts
  components/        Header, Footer
  lib/content.ts     reads posts & events from Sanity at build time
  data/initial-content.json  the original posts/events (seed + fallback)
functions/
  api/enquiry.ts     Pages Function: enquiry form → Resend
public/
  css/site.css       shared styles; css/<page>.css per page
  js/nx.js           shared motion: floating nav, cursors, reveals, drift
  js/<page>.js       page interactions (home carousel/partners/marquee, filters, form…)
  assets/            img/, icons/, video/
  _redirects         old .html addresses → clean URLs (301)
studio/              Sanity Studio (separate app, deployed to nadrix.sanity.studio)
```

Every page is a static file built from Sanity content. Only `/api/enquiry` runs on request, as a Pages Function. URLs are clean (`/about`, `/blog/<slug>`).

## Local development

```bash
npm install
cp .env.example .env      # fill in what you need (all optional)
npm run dev               # http://localhost:4321  (pages only: the form falls back to email)
npm run preview           # production build + the enquiry function (http://localhost:8788)
```

Without `PUBLIC_SANITY_PROJECT_ID`, the site uses `src/data/initial-content.json`. Without `RESEND_API_KEY`, the form offers the "send it from your email app" fallback.

## Content in Sanity

- **Blog posts:** a card links to its article page once the post has a body. Use the **Heading** and **Subheading** styles for section titles, and bullets for lists, so the article page can lay them out.
- **Events:** the soonest event whose end date hasn't passed is the **Next event** on Blogs & events. Ended events move to **Past events**.
- **Home page banner (events):** optional 1440 × 450 artwork. Upcoming events that have one rotate in the carousel on the home page. When none are upcoming, the carousel is hidden.
- Each build works out upcoming vs past, and the page scripts re-check the date in the browser, so a finished event drops out on time even if nothing was published since.

To move the posts and events that were seeded earlier onto the redesign's photos, and add the two event banners:

```bash
cd studio
npm run update-images
```

Studio: `npm run dev` (port 3333) or `npm run deploy` (→ https://nadrix.sanity.studio). Invite editors at sanity.io/manage → project → Members.

## Cloudflare Pages setup

### 1. Create the Pages project from GitHub

Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** tab → **Import an existing Git repository** → `NadrixSolutions/Nadrix`.

- Project name: `nadrix` (the site is then at `https://nadrix.pages.dev`)
- Production branch: `main`
- Framework preset: **Astro** (build command `npm run build`, output directory `dist`)

Node 22.23.4 comes from `.node-version`. Every push to `main` deploys the site; other branches get preview URLs.

### 2. Variables

Pages project → **Settings** → **Variables and Secrets**, for **Production** (and Preview if you use previews). The build and the enquiry function both read from here:

| Name | Type | Value |
|---|---|---|
| `PUBLIC_SANITY_PROJECT_ID` | Text | `77cw40q2` |
| `PUBLIC_SANITY_DATASET` | Text | `production` |
| `SITE_URL` | Text | `https://www.nadrixsolutions.com` |
| `RESEND_API_KEY` | **Secret** | from resend.com/api-keys |
| `ENQUIRY_FROM` | Text | `Nadrix Website <onboarding@resend.dev>` until the domain is verified in Resend, then `Nadrix Website <website@nadrixsolutions.com>` |
| `ENQUIRY_TO_SALES` | Text | `sales@nadrixsolutions.com` (your Resend account email while testing with `onboarding@resend.dev`) |
| `ENQUIRY_TO_TECHNICAL` | Text | `pandurang.patole@nadrixsolutions.com` (likewise) |

Changes take effect on the next deployment: **Deployments → … → Retry deployment**.

### 3. Rebuild when content is published

1. Pages project → **Settings** → **Builds** → **Deploy hooks** → add one for branch `main`, and copy its URL.
2. sanity.io/manage → project → **API** → **Webhooks** → Create (or edit the existing one):
   URL = the deploy hook, dataset `production`, trigger on create/update/delete, filter `_type in ["post", "event"]`, HTTP method POST.

Publishing in the Studio then rebuilds the site in a minute or two. Keep the hook URL private: anyone with it can start a build.

### 4. Domain: www on Pages, DNS stays in cPanel

The domain's DNS is managed in cPanel and its nameservers can't move, so the site lives on **www.nadrixsolutions.com** and the bare domain redirects to it. Email (MX) stays on the cPanel server, untouched.

1. **Pages** project → **Custom domains** → **Set up a custom domain** → `www.nadrixsolutions.com`. Cloudflare shows a CNAME to add. Do this step first: a CNAME pointing at Pages before the domain is added there gives a 522 error.
2. **cPanel → Zone Editor** for `nadrixsolutions.com`: edit the `www` record so it is a **CNAME** to `nadrix.pages.dev` (it currently points at `nadrixsolutions.com`). Leave the root A record and the MX record as they are.
3. Back in Pages, wait until the domain shows **Active** (Cloudflare issues its certificate; minutes to a few hours).
4. **cPanel → Domains → Redirects:** type **Permanent (301)**, domain `nadrixsolutions.com`, path `/` empty, redirect to `https://www.nadrixsolutions.com/`, choose **Do not redirect www.**, and tick **Wild Card Redirect** so `/about` goes to `www…/about`.
5. **cPanel → SSL/TLS Status:** make sure `nadrixsolutions.com` has a valid AutoSSL certificate, so `https://nadrixsolutions.com` redirects without a warning. If `www` is listed and fails AutoSSL, that's expected now and can be excluded.

### Resend domain

In resend.com → **Domains**, add `nadrixsolutions.com` and put the DNS records it lists (DKIM TXT, the bounce MX/TXT on a `send` subdomain) into **cPanel → Zone Editor**. They don't touch the site's existing records. Once verified, switch `ENQUIRY_FROM` and the two `ENQUIRY_TO_*` variables to the real addresses.
