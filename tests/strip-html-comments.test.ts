import { markdownToHtml } from "satteri";
import { describe, expect, it } from "vitest";
import { stripHtmlComments } from "../src/lib/strip-html-comments.mjs";

async function render(md: string): Promise<string> {
  const result = await markdownToHtml(md, { mdastPlugins: [stripHtmlComments] });
  return typeof result === "string" ? result : result.html;
}

describe("stripHtmlComments", () => {
  it("removes TODO comments from rendered Markdown", async () => {
    const html = await render(
      "## The problem\n\n<!-- TODO: write this -->\n\n## What I built\n\nA tool.\n",
    );
    expect(html).not.toContain("TODO");
    expect(html).not.toContain("<!--");
    expect(html).toContain("A tool.");
  });

  it("removes multi-line comments", async () => {
    const html = await render("Text.\n\n<!--\nTODO: one\nTODO: two\n-->\n");
    expect(html).not.toContain("TODO");
  });

  it("keeps other HTML", async () => {
    const html = await render('<div class="note">Kept</div>\n');
    expect(html).toContain("Kept");
  });
});
