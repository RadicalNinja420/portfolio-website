import { describe, expect, it } from "vitest";
import {
  arrangeSections,
  demoSlot,
  groupProjects,
  isEmptyHtml,
  neighbours,
  projectMailto,
  splitSections,
} from "../src/lib/projects";

const html = [
  "<p>Intro text.</p>",
  '<h2 id="the-problem">The problem</h2>',
  "",
  '<h2 id="what-i-built">What I built</h2>',
  "<p>A tool.</p>",
  '<h2 class="x" id="how-it-works">How it works</h2>',
  "<p>Steps.</p>",
  '<h2 id="what-id-do-next">What I’d do next</h2>',
  "",
].join("\n");

describe("splitSections", () => {
  it("splits at each h2 and keeps text before the first heading", () => {
    const sections = splitSections(html);
    expect(sections.map((s) => s.id)).toEqual([
      null,
      "the-problem",
      "what-i-built",
      "how-it-works",
      "what-id-do-next",
    ]);
    expect(sections[0]).toEqual({ id: null, heading: null, html: "<p>Intro text.</p>" });
    expect(sections[2]).toMatchObject({ heading: "What I built", html: "<p>A tool.</p>" });
    expect(sections[4]).toMatchObject({ heading: "What I’d do next", html: "" });
  });

  it("finds the id wherever it sits among the attributes", () => {
    expect(splitSections(html)[3]?.id).toBe("how-it-works");
  });

  it("returns nothing for an empty write-up", () => {
    expect(splitSections("")).toEqual([]);
    expect(splitSections("  \n")).toEqual([]);
  });
});

describe("isEmptyHtml", () => {
  it("treats whitespace and comments as empty", () => {
    expect(isEmptyHtml("")).toBe(true);
    expect(isEmptyHtml("\n<!-- TODO: later -->\n")).toBe(true);
    expect(isEmptyHtml("<p>Text</p>")).toBe(false);
  });
});

describe("arrangeSections", () => {
  const ids = (s: { id: string | null }[]) => s.map((x) => x.id);

  it("hides sections with no text yet", () => {
    const out = arrangeSections(splitSections(html), {
      diagramInBody: false,
      diagramHeading: "How it works",
    });
    expect(ids(out)).toEqual([null, "what-i-built", "how-it-works"]);
    expect(out.every((s) => !s.diagram)).toBe(true);
  });

  it('puts the diagram in "How it works"', () => {
    const out = arrangeSections(splitSections(html), {
      diagramInBody: true,
      diagramHeading: "How it works",
    });
    expect(out.filter((s) => s.diagram).map((s) => s.id)).toEqual(["how-it-works"]);
  });

  it('keeps an empty "How it works" when the diagram fills it', () => {
    const sections = splitSections('<h2 id="how-it-works">How it works</h2>\n<!-- TODO -->');
    const out = arrangeSections(sections, { diagramInBody: true, diagramHeading: "x" });
    expect(out).toHaveLength(1);
    expect(out[0]?.diagram).toBe(true);
  });

  it('adds a diagram section before "What I\'d do next" when there is none', () => {
    const sections = splitSections(
      '<h2 id="the-plan">The plan</h2><p>Plan.</p><h2 id="what-id-do-next">Next</h2><p>More.</p>',
    );
    const out = arrangeSections(sections, {
      diagramInBody: true,
      diagramHeading: "How it will work",
    });
    expect(ids(out)).toEqual(["the-plan", "how-it-works", "what-id-do-next"]);
    expect(out[1]).toMatchObject({ heading: "How it will work", diagram: true });
  });

  it("adds the diagram section at the end when there is no next section", () => {
    const out = arrangeSections(splitSections('<h2 id="the-plan">The plan</h2><p>Plan.</p>'), {
      diagramInBody: true,
      diagramHeading: "How it will work",
    });
    expect(ids(out)).toEqual(["the-plan", "how-it-works"]);
  });
});

describe("demoSlot", () => {
  const steps = [{ label: "A" }, { label: "B" }];

  it("shows a walkthrough only when there are steps to walk through", () => {
    expect(demoSlot({ demo: { kind: "walkthrough" }, diagram: steps })).toBe("walkthrough");
    expect(demoSlot({ demo: { kind: "walkthrough" }, diagram: [{ label: "A" }] })).toBe("none");
  });

  it("shows the coming-soon slot for placeholders and nothing otherwise", () => {
    expect(demoSlot({ demo: { kind: "placeholder", note: "Soon" }, diagram: [] })).toBe(
      "placeholder",
    );
    expect(demoSlot({ demo: { kind: "none" }, diagram: steps })).toBe("none");
    expect(demoSlot({ demo: { kind: "live" }, diagram: [] })).toBe("none");
  });
});

describe("groupProjects", () => {
  const p = (id: string, status: "built" | "prototype" | "done" | "in-progress" | "planned") => ({
    id,
    data: { status },
  });

  it("groups by how finished a project is and keeps the given order", () => {
    const groups = groupProjects([
      p("a", "prototype"),
      p("b", "in-progress"),
      p("c", "built"),
      p("d", "done"),
    ]);
    expect(groups.map((g) => [g.title, g.items.map((i) => i.id)])).toEqual([
      ["Built", ["a", "c", "d"]],
      ["In progress", ["b"]],
    ]);
  });
});

describe("neighbours", () => {
  const list = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("returns the previous and next projects", () => {
    expect(neighbours(list, "b")).toEqual({ previous: { id: "a" }, next: { id: "c" } });
    expect(neighbours(list, "a")).toEqual({ previous: undefined, next: { id: "b" } });
    expect(neighbours(list, "c")).toEqual({ previous: { id: "b" }, next: undefined });
    expect(neighbours(list, "zzz")).toEqual({});
  });
});

describe("projectMailto", () => {
  it("puts the project name in the subject", () => {
    expect(projectMailto("me@example.com", "Friday: local-first AI workspace")).toBe(
      "mailto:me@example.com?subject=About%20Friday%3A%20local-first%20AI%20workspace",
    );
  });
});
