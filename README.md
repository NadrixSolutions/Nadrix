# Nadrix Solutions website

Astro site on **Cloudflare Workers**. Blog posts and events come from **Sanity**; the contact-page enquiry form sends email through **Resend**.

```
src/
  pages/             one .astro file per page (markup from the redesign)
    blog/[slug].astro   article pages, built from Sanity
    api/enquiry.ts      enquiry form → Resend (runs in the Worker)
    404.astro
  layouts/BaseLayout.astro   <head>, header, footer, scripts
  components/        Header, Footer
  lib/content.ts     reads posts & events from Sanity at build time
  data/initial-content.json  the original posts/events (seed + fallback)
public/
  css/site.css       shared styles; css/<page>.css per page
  js/nx.js           shared motion: floating nav, cursors, reveals, drift
  js/<page>.js       page interactions (home carousel/partners/marquee, filters, form…)
  assets/            img/, icons/, video/
  _redirects         old .html addresses → clean URLs (301)
studio/              Sanity Studio (separate app, deployed to nadrix.sanity.studio)
wrangler.jsonc       Cloudflare Worker settings
```

Every page is prerendered at build time. Only `/api/enquiry` runs on request, in the Worker. URLs are clean (`/about`, `/blog/<slug>`).

## Local development

```bash
npm install
cp .env.example .env      # fill in what you need (all optional)
npm run dev               # http://localhost:4321
npm run preview           # production build served by Cloudflare's runtime (http://localhost:8787)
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

## Cloudflare setup

### 1. Create the Worker from the Git repository

Cloudflare dashboard → **Workers & Pages** → **Create** → **Import a repository** → pick `hellotrotstudios/Nadrix`.

- Production branch: `main`
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`

The Worker's name must match `name` in `wrangler.jsonc` (`nadrix`). The site is then served at `https://nadrix.<your-subdomain>.workers.dev`, and every push to `main` rebuilds it. Pushes to other branches get preview URLs.

### 2. Variables

**Build variables** (Worker → Settings → **Build** → Variables and secrets). These are read when the pages are built:

| Name | Value |
|---|---|
| `PUBLIC_SANITY_PROJECT_ID` | `77cw40q2` |
| `PUBLIC_SANITY_DATASET` | `production` |
| `SITE_URL` | the live address, e.g. `https://nadrix.<subdomain>.workers.dev`, later `https://www.nadrixsolutions.com` |

**Runtime variables** (Worker → Settings → **Variables and Secrets**). The enquiry form reads these when it runs:

| Name | Type | Value |
|---|---|---|
| `RESEND_API_KEY` | Secret | from resend.com/api-keys |
| `ENQUIRY_FROM` | Text | `Nadrix Website <onboarding@resend.dev>` until the domain is verified, then `Nadrix Website <website@nadrixsolutions.com>` |
| `ENQUIRY_TO_SALES` | Text | `sales@nadrixsolutions.com` (your own Resend account email while testing with `onboarding@resend.dev`) |
| `ENQUIRY_TO_TECHNICAL` | Text | `pandurang.patole@nadrixsolutions.com` (likewise) |

### 3. Rebuild when content is published

1. Worker → Settings → **Builds** → **Deploy Hooks** → create one for branch `main`, and copy its URL.
2. sanity.io/manage → project → **API** → **Webhooks** → Create:
   - URL: the deploy hook URL
   - Dataset: `production`
   - Trigger on: create, update, delete
   - Filter: `_type in ["post", "event"]`
   - HTTP method: POST

Publishing in the Studio now rebuilds the site in a minute or two. Keep the hook URL private: anyone who has it can start a build.

### 4. Custom domain (later)

Worker → Settings → **Domains & Routes** → Add → Custom domain → `www.nadrixsolutions.com` (the domain's DNS must be on Cloudflare). Then update `SITE_URL` and redeploy.

### Resend domain

In resend.com → Domains, add and verify `nadrixsolutions.com` (it lists DNS records to add). Until then, mail can only come from `onboarding@resend.dev` and go to the Resend account's own email.
