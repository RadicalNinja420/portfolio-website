/**
 * The Open Graph / social preview image (1200×630), drawn at build time from
 * the profile with satori (layout → SVG) and resvg (SVG → PNG). Nothing is
 * committed as a binary, so it stays in step with profile.json.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { APIRoute } from "astro";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { getProfile } from "../lib/content";

// Same colours as the light theme in src/styles/global.css.
const paper = "#f6f4ef";
const ink = "#1a1917";
const inkMuted = "#5c584f";
const accent = "#a15c07";
const rule = "#ddd8cd";

type Node = { type: string; props: Record<string, unknown> };
const el = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({
  type,
  props: { style, children },
});

/** Static (non-variable) .woff builds: satori reads neither woff2 nor variable fonts. */
const font = (pkg: string, file: string) =>
  readFile(join(process.cwd(), "node_modules", "@fontsource", pkg, "files", file));

export const GET: APIRoute = async () => {
  const profile = await getProfile();
  const [display, body] = await Promise.all([
    font("schibsted-grotesk", "schibsted-grotesk-latin-600-normal.woff"),
    font("ibm-plex-sans", "ibm-plex-sans-latin-400-normal.woff"),
  ]);

  const bar = (width: number) =>
    el("div", { width, height: 14, borderRadius: 7, backgroundColor: ink });

  const tree = el(
    "div",
    {
      // Satori sizes boxes as content-box by default, which would push the
      // padding outside the 1200×630 canvas.
      boxSizing: "border-box",
      width: 1200,
      height: 630,
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: "72px 80px",
      backgroundColor: paper,
      color: ink,
      fontFamily: "Plex",
    },
    [
      el("div", { display: "flex", fontSize: 30, fontFamily: "Display" }, profile.name),
      el("div", { display: "flex", flexDirection: "column" }, [
        el(
          "div",
          {
            display: "flex",
            flexDirection: "column",
            fontFamily: "Display",
            fontSize: 84,
            lineHeight: 1.04,
            letterSpacing: "-0.022em",
            maxWidth: 900,
          },
          [el("div", {}, "Your requirements."), el("div", {}, "My evidence.")],
        ),
        el(
          "div",
          { display: "flex", marginTop: 28, fontSize: 32, color: inkMuted, maxWidth: 900 },
          "Paste a job description to see the requirements I meet, the evidence, and the gaps.",
        ),
      ]),
      el(
        "div",
        {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: `2px solid ${rule}`,
          paddingTop: 28,
          fontSize: 26,
          color: inkMuted,
        },
        [
          el("div", { display: "flex" }, `${profile.headline} · ${profile.location}`),
          // The site's mark: three lines of text and an amber dot.
          el("div", { display: "flex", alignItems: "center", gap: 10 }, [
            el("div", { display: "flex", flexDirection: "column", gap: 9 }, [
              bar(64),
              bar(42),
              bar(54),
            ]),
            el("div", {
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: accent,
              marginLeft: 2,
            }),
          ]),
        ],
      ),
    ],
  );

  const svg = await satori(tree as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: [
      { name: "Display", data: display, weight: 600, style: "normal" },
      { name: "Plex", data: body, weight: 400, style: "normal" },
    ],
  });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();

  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
