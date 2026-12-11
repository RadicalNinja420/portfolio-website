// @ts-check
import { defineConfig } from "astro/config";

import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
import { satteri } from "@astrojs/markdown-satteri";
import { stripHtmlComments } from "./src/lib/strip-html-comments.mjs";

// The site's public address, used for the sitemap, canonical URLs and Open
// Graph. Cloudflare builds get SITE_URL from [vars] in wrangler.toml; this
// fallback covers local builds. Update both when a custom domain is added.
const SITE_URL = process.env.SITE_URL ?? "https://mohammed-abid.pages.dev";

// Cloudflare Pages sets CF_PAGES=1 during builds. Without SITE_URL there, the
// canonical URLs, sitemap and preview image would use the fallback above.
if (process.env.CF_PAGES && !process.env.SITE_URL) {
  console.warn(
    `[site] SITE_URL is not set; using ${SITE_URL}. Set it under [vars] in wrangler.toml.`,
  );
}

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  output: "static",
  trailingSlash: "never",
  build: { format: "file" },
  integrations: [react(), sitemap()],
  // Content Security Policy, written into each page as a <meta> tag with
  // hashes of Astro's own inline scripts and styles. `connect-src 'self'`
  // means the browser itself blocks fetch/XHR/beacons to any other site, so a
  // pasted job description can't be sent to a third party. ('none' would also
  // block Lighthouse's own robots.txt check, which runs inside the page.)
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "connect-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'none'",
      ],
    },
  },
  markdown: {
    processor: satteri({ mdastPlugins: [stripHtmlComments] }),
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Vite inlines small files as data: URLs, and the CSP (font-src 'self')
      // blocks those. Keep every font a real file; other small assets may inline.
      assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
    },
  },
});
