# umamaheswaran.com

My blog, built with [Astro](https://astro.build) and hosted free on Cloudflare.
Cloudflare builds every push from GitHub (`npm run build`, then `npx wrangler deploy`;
see `wrangler.jsonc`). Pushes to `main` go live, and other branches get a preview URL.
To deploy by hand: `npm run build && npx wrangler deploy`.

## Run it locally

Needs Node 22.23 or newer (Node 24 recommended).

```sh
npm install
npm run dev      # http://localhost:4321, live reload
npm run build    # production build into dist/
```

## Write a new post

1. Create a folder named `YYYY-MM-DD-your-post-slug` in `src/content/blog/`.
2. Add an `index.md` inside it:

   ```md
   ---
   title: "My new post"
   description: "One or two sentences shown in lists and search results."
   pubDate: 2026-11-20
   categories: ["Software Development"]
   heroImage: "./cover.jpg"   # optional, put the image in the same folder
   draft: true                # optional, hides the post outside `npm run dev`
   ---

   Write in Markdown here. Images: ![alt text](./diagram.png)
   ```

3. Commit and push. The post appears at `/YYYY/MM/DD/your-post-slug/`.

## Comments

Readers comment with just a name; no account needed. The site's Worker
(`worker/index.ts`) stores comments in Cloudflare D1, and Cloudflare Turnstile
checks each one for spam. Comments go up straight away, except ones with more
than two links, which wait for review.

- **Moderate:** open `/admin/comments/` and sign in with the admin token. You can
  publish, hide, delete, or reply (your replies get an "Author" badge).
- **Set or change the admin token:** `npx wrangler secret put ADMIN_TOKEN`.
- **Try it locally:** `cp .dev.vars.example .dev.vars`, then
  `npx wrangler d1 migrations apply DB --local` once, then `npm run worker:dev`.
  The form's spam check only works on the real domains, so post test comments
  with `curl` (see the test token in `.dev.vars.example`).
- **Change the database:** add a numbered file to `migrations/`, then run
  `npx wrangler d1 migrations apply DB --remote` before deploying, and
  `npx wrangler d1 execute umamaheswaran-comments-preview --remote --file migrations/<file>.sql`
  for the separate database that branch previews use.

## Where things are

| What | Where |
|---|---|
| Posts | `src/content/blog/` |
| Site name, description, social links | `src/consts.ts` |
| Colours and typography | `src/styles/global.css` |
| About page | `src/pages/about-me.astro` |
| Live comments: section, admin page, API | `src/components/Comments.astro`, `src/pages/admin/comments.astro`, `worker/index.ts` |
| Comments archived from WordPress | `src/data/comments.json` |
| WordPress importer (already run) | `scripts/import-wordpress.mjs` |
