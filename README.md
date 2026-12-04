# Mohammed Abid: portfolio

A portfolio site built around one idea: **don't take my word for it, check it yourself.**

- **Job matcher (homepage).** Paste a job description to see which requirements I can show evidence for, which I've only studied, and which are honest gaps. Every match links to the project or role behind it.
- **Projects you can step through.** Each project page leads with a walkthrough or demo where there is one, then the write-up.
- **Private by design.** The matcher runs entirely in the browser. There's no backend, no analytics and no tracking, and the page makes no network requests at all. As a backstop, the Content Security Policy (`connect-src 'self'`) makes the browser block any request to another site.

Built with Astro (static output), TypeScript (strict), Tailwind CSS v4, one React island (the matcher), Zod content collections and Vitest. Hosted on Cloudflare Pages.

## Run it locally

You need Node.js 22 or newer (`.node-version` pins 24, which is what it's tested on).

```sh
npm install
npm run dev        # http://localhost:4321
```

| Command           | What it does                                                     |
| ----------------- | ---------------------------------------------------------------- |
| `npm run dev`     | Dev server with hot reload                                       |
| `npm test`        | Unit and content tests (Vitest)                                  |
| `npm run build`   | Type check, tests, then the static build into `dist/`            |
| `npm run preview` | Serve `dist/` locally, the way it will be deployed               |
| `npm run check`   | Everything CI should run: types, lint, formatting, tests         |
| `npm run format`  | Format all files with Prettier                                   |
| `npm run deploy`  | Build, then deploy `dist/` with Wrangler (see [Deploy](#deploy)) |

`npm run build` runs the tests first, so a broken content file stops the build rather than reaching the live site.

## Edit the content

Every word on the site comes from [`src/content/`](src/content/). Edit those files, not the components. [`src/content/README.md`](src/content/README.md) explains each file and the rules in detail. The short version:

| To change…                         | Edit                                                       |
| ---------------------------------- | ---------------------------------------------------------- |
| Name, headline, bio, contact links | `profile.json`                                             |
| Jobs, degrees, certificates        | `experience.json`, `education.json`, `certifications.json` |
| A project                          | `projects/<id>.md` (details at the top, write-up below)    |
| What the matcher can match         | `skills.json` (each skill needs evidence)                  |
| Gaps the matcher can name          | `known-terms.json`                                         |
| The three sample job buttons       | `sample-jobs.json`                                         |

Rules the build enforces:

- **Every skill needs evidence**, and evidence must point at a real, published project, role, qualification or certificate.
- **No visible TODOs.** Notes for yourself go in a `todo` list, which is never shown. `TODO` anywhere else fails the build, unless the entry has `"draft": true`.
- **Drafts are hidden** from the site and the matcher.
- In project write-ups, `<!-- comments -->` are removed, and sections with no text yet are hidden.

After editing, run `npm run build` to check everything still holds together.

## Deploy

The site is fully static: `npm run build` writes everything to `dist/`. It's live at <https://mohammed-abid.pages.dev>.

The site's address (`SITE_URL`, used for canonical URLs, the sitemap and the social preview image) is set under `[vars]` in `wrangler.toml`. Because that file exists, Cloudflare ignores build variables set in its dashboard, so change it there, not in Cloudflare.

### Option A: Cloudflare Pages with Git (how it's set up now)

1. Push this folder to a GitHub or GitLab repository.
2. In the Cloudflare dashboard, go to **Workers & Pages → Create application → Pages → Import an existing Git repository**, and pick the repository.
3. Project name: `mohammed-abid` (matching `wrangler.toml`).
4. Build settings:
   - Build command: `npm run build`
   - Build output directory: `dist`
5. Save and deploy. Every push to the production branch (`main`) redeploys; other branches get preview URLs.

Cloudflare picks up the Node version from `.node-version`.

### Option B: deploy from your machine

```sh
npx wrangler login                 # once
npm run deploy
```

`wrangler.toml` sets the project name (`mohammed-abid`) and output directory. A local build doesn't read `wrangler.toml`, so it uses the fallback address in `astro.config.mjs`. Keep the two the same.

### Custom domain

In the Pages project, open **Custom domains → Set up a domain**. Then change `SITE_URL` in `wrangler.toml` and the fallback in `astro.config.mjs` to the new address, commit and push.

### What ships with the build

- `public/_headers`: security headers (no framing, no referrer, locked-down browser features, HSTS) and long-term caching for `/_astro/*`.
- A Content Security Policy `<meta>` tag in every page, generated by Astro with hashes of its inline scripts (`security.csp` in `astro.config.mjs`).
- `sitemap-index.xml`, `robots.txt`, a generated Open Graph image at `/og.png`, and a `404.html` that Cloudflare serves for unknown paths.

## Check it yourself

- **No network requests on paste:** open DevTools → Network, paste a job description into the homepage, and watch nothing appear. The CSP would block a request to another site anyway, and DevTools' Console would show the violation.
- **No visible TODOs:** `npm run build` fails if one would reach a page.
- **Accessibility and speed:** run Lighthouse on `npm run preview`. Local scores vary between runs, so use the median of several.

## Project structure

```text
src/
  content/          All site text and data (start here)
  content.config.ts Content collections and their schemas
  lib/              Pure logic: matcher, schemas, formatting, URL helpers (unit-tested)
  components/       Astro components; matcher/ is the React island
  layouts/          Page shell: head, header, footer
  pages/            Routes, plus og.png and robots.txt endpoints
  styles/global.css Design tokens (colours, type, spacing) in one place
tests/              Vitest tests, including content integrity checks
public/             Static files copied as-is (_headers, favicon)
```
