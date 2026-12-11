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

// Same colours as the dark theme (the default) in src/styles/global.css.
const paper = "#0e1117";
const surface = "#151a22";
const ink = "#e6e9ef";
const inkMuted = "#9aa4b4";
const rule = "#252c38";
const accent = "#8ab8ff";
const add = "#56c98f";
const mod = "#e5b452";
const del = "#f27f82";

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
  const [display, body, mono] = await Promise.all([
    font("geist", "geist-latin-600-normal.woff"),
    font("geist", "geist-latin-400-normal.woff"),
    font("jetbrains-mono", "jetbrains-mono-latin-400-normal.woff"),
  ]);

  const legend = (mark: string, color: string, label: string) =>
    el("div", { display: "flex", gap: 10 }, [
      el("div", { display: "flex", color }, mark),
      el("div", { display: "flex" }, label),
    ]);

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
      padding: "64px 80px",
      backgroundColor: paper,
      color: ink,
      fontFamily: "Body",
    },
    [
      // Name, with the same "MA" tile as the site header.
      el("div", { display: "flex", alignItems: "center", gap: 18 }, [
        el(
          "div",
          {
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 52,
            height: 52,
            borderRadius: 10,
            backgroundColor: ink,
            color: paper,
            fontFamily: "Mono",
            fontSize: 22,
          },
          "MA",
        ),
        el("div", { display: "flex", fontSize: 32, fontFamily: "Display" }, profile.name),
      ]),

      el("div", { display: "flex", flexDirection: "column" }, [
        el(
          "div",
          { display: "flex", fontFamily: "Mono", fontSize: 26, color: inkMuted },
          `// ${profile.headline} · ${profile.location}`,
        ),
        el(
          "div",
          {
            display: "flex",
            flexDirection: "column",
            marginTop: 22,
            fontFamily: "Display",
            fontSize: 80,
            lineHeight: 1.04,
            letterSpacing: "-0.04em",
          },
          [
            el("div", { display: "flex" }, "I build security tools that"),
            el("div", { display: "flex", gap: 22 }, [
              el("div", { display: "flex" }, "do the"),
              el("div", { display: "flex", color: accent }, "repetitive work."),
            ]),
          ],
        ),
      ]),

      // A status bar: the diff legend from the job matcher.
      el(
        "div",
        {
          display: "flex",
          alignItems: "center",
          gap: 36,
          border: `1px solid ${rule}`,
          borderRadius: 12,
          backgroundColor: surface,
          padding: "18px 26px",
          fontFamily: "Mono",
          fontSize: 24,
          color: inkMuted,
        },
        [
          el("div", { display: "flex", color: ink }, "match.diff"),
          legend("+", add, "matched"),
          legend("~", mod, "studied"),
          legend("−", del, "not yet"),
        ],
      ),
    ],
  );

  const svg = await satori(tree as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: [
      { name: "Display", data: display, weight: 600, style: "normal" },
      { name: "Body", data: body, weight: 400, style: "normal" },
      { name: "Mono", data: mono, weight: 400, style: "normal" },
    ],
  });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();

  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
