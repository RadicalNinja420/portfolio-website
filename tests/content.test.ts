/**
 * Content integrity. These checks span files, so Zod alone can't do them.
 * `npm run build` runs the test suite, so a failure here stops the build.
 */
import { describe, expect, it } from "vitest";
import { findTodoText, projectSchema, skillSchema } from "../src/lib/schemas";
import { loadContent } from "./helpers/load-content";
import { aboutSectionIds } from "../src/lib/about";

const content = loadContent();
const { skills, knownTerms, projects, roles, education, certifications } = content;

const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

describe("content files", () => {
  it("parse against their schemas", () => {
    // loadContent() throws with a Zod error if any file is invalid.
    expect(Object.keys(content.profile)).toEqual(["mohammed"]);
  });

  it.each([
    ["skills", skills.map((s) => s.id)],
    ["known terms", knownTerms.map((t) => t.id)],
    ["roles", roles.map((r) => r.id)],
    ["education", education.map((e) => e.id)],
    ["certifications", certifications.map((c) => c.id)],
  ])("%s have unique ids", (_name, ids) => {
    expect(dupes(ids)).toEqual([]);
  });

  it("has about 150 known terms", () => {
    expect(knownTerms.length).toBeGreaterThanOrEqual(140);
  });
});

describe("skill evidence", () => {
  const lookup = {
    projectId: new Map(projects.map((p) => [p.id, p.data.draft])),
    roleId: new Map(roles.map((r) => [r.id, r.draft])),
    educationId: new Map(education.map((e) => [e.id, e.draft])),
    certId: new Map(certifications.map((c) => [c.id, c.draft])),
  };

  it("points only at entries that exist", () => {
    const broken: string[] = [];
    for (const skill of skills) {
      for (const ev of skill.evidence) {
        for (const key of Object.keys(lookup) as (keyof typeof lookup)[]) {
          const ref = ev[key];
          if (ref && !lookup[key].has(ref)) broken.push(`${skill.id} → ${key} "${ref}"`);
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it("of published skills always names its source, so every match links somewhere", () => {
    const unlinked = skills
      .filter((s) => !s.draft)
      .flatMap((s) =>
        s.evidence
          .filter((e) => !(e.projectId || e.roleId || e.educationId || e.certId))
          .map((e) => `${s.id}: ${e.note}`),
      );
    expect(unlinked).toEqual([]);
  });

  it("of published skills never points at a draft", () => {
    const bad: string[] = [];
    for (const skill of skills.filter((s) => !s.draft)) {
      for (const ev of skill.evidence) {
        for (const key of Object.keys(lookup) as (keyof typeof lookup)[]) {
          const ref = ev[key];
          if (ref && lookup[key].get(ref)) bad.push(`${skill.id} → draft ${key} "${ref}"`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("is required: a skill with empty evidence is rejected", () => {
    const result = skillSchema.safeParse({
      id: "empty",
      label: "Empty",
      aliases: ["empty"],
      category: "security",
      depth: "work",
      evidence: [],
    });
    expect(result.success).toBe(false);
  });
});

describe("aliases", () => {
  const entries = [
    ...skills.map((s) => ({ owner: `skill:${s.id}`, terms: [...s.aliases, ...s.exactCase] })),
    ...knownTerms.map((t) => ({ owner: `term:${t.id}`, terms: [...t.aliases, ...t.exactCase] })),
  ];

  it("belong to exactly one skill or known term", () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const { owner, terms } of entries) {
      for (const term of new Set(terms.map((t) => t.toLowerCase()))) {
        const prev = seen.get(term);
        if (prev && prev !== owner) clashes.push(`"${term}": ${prev} and ${owner}`);
        seen.set(term, owner);
      }
    }
    expect(clashes).toEqual([]);
  });

  it("are not repeated inside one entry", () => {
    const repeats = entries.flatMap(({ owner, terms }) =>
      dupes(terms.map((t) => t.toLowerCase())).map((t) => `${owner}: "${t}"`),
    );
    expect(repeats).toEqual([]);
  });
});

describe("projects", () => {
  it("feature 3–4 published projects", () => {
    const featured = projects.filter((p) => p.data.featured && !p.data.draft);
    expect(featured.length).toBeGreaterThanOrEqual(3);
    expect(featured.length).toBeLessThanOrEqual(4);
  });

  it("have no TODO text outside HTML comments in published write-ups", () => {
    const leaks = projects
      .filter((p) => !p.data.draft)
      .filter((p) => /TODO/.test(p.body.replace(/<!--[\s\S]*?-->/g, "")))
      .map((p) => p.file);
    expect(leaks).toEqual([]);
  });

  it("under NDA have no links", () => {
    const bad = projects.filter((p) => p.data.nda && p.data.links.length > 0).map((p) => p.id);
    expect(bad).toEqual([]);
  });

  it('use only demo kinds the project page can show ("live" and "sample-run" need a component first)', () => {
    const unsupported = projects
      .filter((p) => !p.data.draft && ["live", "sample-run"].includes(p.data.demo.kind))
      .map((p) => `${p.id}: ${p.data.demo.kind}`);
    expect(unsupported).toEqual([]);
  });

  it("with a walkthrough have at least two diagram steps", () => {
    const bad = projects
      .filter((p) => p.data.demo.kind === "walkthrough" && p.data.diagram.length < 2)
      .map((p) => p.id);
    expect(bad).toEqual([]);
  });

  it("reject a walkthrough with no steps and a placeholder with no note", () => {
    const base = { name: "X", summary: "Y", status: "planned" };
    expect(projectSchema.safeParse({ ...base, demo: { kind: "walkthrough" } }).success).toBe(false);
    expect(projectSchema.safeParse({ ...base, demo: { kind: "placeholder" } }).success).toBe(false);
    expect(
      projectSchema.safeParse({ ...base, demo: { kind: "placeholder", note: "Soon." } }).success,
    ).toBe(true);
  });

  it("have something to show once empty sections are hidden", () => {
    const bare = projects
      .filter((p) => !p.data.draft)
      .filter(
        (p) =>
          p.body
            .replace(/<!--[\s\S]*?-->/g, "")
            .replace(/^#+ .*$/gm, "")
            .trim() === "",
      )
      .map((p) => p.id);
    expect(bare).toEqual([]);
  });
});

describe("About page anchors", () => {
  // Roles, education and certifications share one page and use their ids as
  // anchors (/about#ksoft-dotnet), so the ids must be unique across all three.
  const anchorIds = [...roles, ...education, ...certifications].map((e) => e.id);

  it("are unique across roles, education and certifications", () => {
    expect(dupes(anchorIds)).toEqual([]);
  });

  it("don't reuse the page's own section ids", () => {
    expect(anchorIds.filter((id) => (aboutSectionIds as readonly string[]).includes(id))).toEqual(
      [],
    );
  });
});

describe("findTodoText", () => {
  it("finds TODO in nested strings but ignores todo lists", () => {
    expect(
      findTodoText({ a: "fine", b: { c: ["x", "TODO: y"] }, todo: ["TODO: ignored"] }),
    ).toEqual(["b.c[1]"]);
  });
});
