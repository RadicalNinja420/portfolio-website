/**
 * Guards the colour tokens in src/styles/global.css against WCAG 2.1 AA.
 * If you change a colour and this fails, the new colour is not accessible.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "../src/lib/contrast";

const css = readFileSync(
  fileURLToPath(new URL("../src/styles/global.css", import.meta.url)),
  "utf8",
);

function readBlock(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`No "${selector}" block in global.css`);
  const body = css.slice(start, css.indexOf("}", start));
  const tokens: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)) {
    if (name && value) tokens[name] = value;
  }
  return tokens;
}

const themes = {
  light: readBlock(":root"),
  dark: readBlock('[data-theme="dark"]'),
};

// The syntax colours for strings and numbers reuse add and mod, so they're covered above.

// [foreground, background, minimum ratio]
const pairs: [string, string, number][] = [
  ["ink", "paper", 4.5],
  ["ink", "surface", 4.5],
  ["ink-muted", "paper", 4.5],
  ["ink-muted", "surface", 4.5],
  ["ink", "sunken", 4.5],
  ["ink-muted", "sunken", 4.5],
  ["accent-ink", "paper", 4.5],
  ["accent-ink", "surface", 4.5],
  ["ink", "accent-wash", 4.5],
  ["on-accent", "accent", 4.5],
  // Diff colours: the +, ~ and − marks and labels are text, on the page and on their wash.
  ["add", "paper", 4.5],
  ["add", "surface", 4.5],
  ["add", "add-wash", 4.5],
  ["ink", "add-wash", 4.5],
  ["mod", "paper", 4.5],
  ["mod", "surface", 4.5],
  ["mod", "mod-wash", 4.5],
  ["ink", "mod-wash", 4.5],
  ["del", "paper", 4.5],
  ["del", "surface", 4.5],
  ["del", "del-wash", 4.5],
  ["ink", "del-wash", 4.5],
  // Syntax colour in the code window.
  ["keyword", "surface", 4.5],
  // Non-text UI (focus ring, match marks) needs 3:1.
  ["accent", "paper", 3],
  ["accent", "surface", 3],
  // Form field and button boundaries (WCAG 1.4.11).
  ["field", "paper", 3],
  ["field", "surface", 3],
];

describe.each(Object.entries(themes))("%s theme", (_name, tokens) => {
  it.each(pairs)("%s on %s meets %d:1", (fg, bg, min) => {
    const a = tokens[fg];
    const b = tokens[bg];
    if (!a || !b) throw new Error(`Missing token --${a ? bg : fg}`);
    expect(contrastRatio(a, b)).toBeGreaterThanOrEqual(min);
  });
});

describe("contrastRatio", () => {
  it("gives 21 for black on white and 1 for identical colours", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
  });

  it("rejects non-hex input", () => {
    expect(() => contrastRatio("red", "#ffffff")).toThrow();
  });
});
