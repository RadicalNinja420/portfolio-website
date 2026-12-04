/**
 * Pure helpers for the project pages. No Astro imports, so they can be tested.
 */
import type { Project } from "./schemas";

// ---------- Write-up sections ----------

/** One `## Heading` block of a rendered project write-up. */
export interface Section {
  /** The heading's id, e.g. "how-it-works". Null for text before the first heading. */
  id: string | null;
  /** Heading content as HTML (it can hold entities or inline markup). */
  heading: string | null;
  /** Everything after the heading, up to the next one. */
  html: string;
}

export interface PageSection extends Section {
  /** Show the project's step diagram at the end of this section. */
  diagram: boolean;
}

const H2 = /^<h2([^>]*)>([\s\S]*?)<\/h2>\s*/;
const ID_ATTR = /\sid="([^"]*)"/;

/** Splits rendered Markdown into sections at each `<h2>`. */
export function splitSections(html: string): Section[] {
  return html
    .split(/(?=<h2[\s>])/)
    .filter((chunk) => chunk.trim() !== "")
    .map((chunk) => {
      const m = H2.exec(chunk);
      if (!m) return { id: null, heading: null, html: chunk.trim() };
      const id = ID_ATTR.exec(m[1] ?? "")?.[1] ?? null;
      return { id, heading: m[2] ?? "", html: chunk.slice(m[0].length).trim() };
    });
}

/** True when a section has nothing to show (only whitespace or comments). */
export function isEmptyHtml(html: string): boolean {
  return html.replace(/<!--[\s\S]*?-->/g, "").trim() === "";
}

export const HOW_IT_WORKS_ID = "how-it-works";
export const NEXT_ID = "what-id-do-next";

/**
 * Decides what the write-up shows:
 * - Sections with no text yet (only TODO notes) are hidden.
 * - If the diagram goes in the write-up, it sits in "How it works". When the
 *   entry has no such heading, one is added before "What I'd do next".
 */
export function arrangeSections(
  sections: Section[],
  options: { diagramInBody: boolean; diagramHeading: string },
): PageSection[] {
  const out: PageSection[] = sections.map((s) => ({ ...s, diagram: false }));

  if (options.diagramInBody) {
    const how = out.find((s) => s.id === HOW_IT_WORKS_ID);
    if (how) {
      how.diagram = true;
    } else {
      const added: PageSection = {
        id: HOW_IT_WORKS_ID,
        heading: options.diagramHeading,
        html: "",
        diagram: true,
      };
      const next = out.findIndex((s) => s.id === NEXT_ID);
      if (next === -1) out.push(added);
      else out.splice(next, 0, added);
    }
  }

  return out.filter((s) => s.diagram || !isEmptyHtml(s.html));
}

// ---------- Demo slot ----------

export type DemoSlot = "walkthrough" | "placeholder" | "none";

/**
 * What sits at the top of the page. A walkthrough steps through the diagram,
 * so it needs at least two steps. "live" and "sample-run" have no page
 * component yet: add one when the first live demo or sample run exists.
 */
export function demoSlot(project: Pick<Project, "demo" | "diagram">): DemoSlot {
  const { kind } = project.demo;
  if (kind === "walkthrough") return project.diagram.length >= 2 ? "walkthrough" : "none";
  if (kind === "placeholder") return "placeholder";
  return "none";
}

// ---------- Listing ----------

export interface ProjectGroup<T> {
  id: "built" | "in-progress" | "planned";
  title: string;
  items: T[];
}

const groupOf: Record<Project["status"], ProjectGroup<unknown>["id"]> = {
  live: "built",
  built: "built",
  prototype: "built",
  done: "built",
  "in-progress": "in-progress",
  planned: "planned",
};

const groupTitles: Record<ProjectGroup<unknown>["id"], string> = {
  built: "Built",
  "in-progress": "In progress",
  planned: "Planned",
};

/** Groups projects by how finished they are, keeping their order. Empty groups are left out. */
export function groupProjects<T extends { data: Pick<Project, "status"> }>(
  projects: T[],
): ProjectGroup<T>[] {
  const ids = ["built", "in-progress", "planned"] as const;
  return ids
    .map((id) => ({
      id,
      title: groupTitles[id],
      items: projects.filter((p) => groupOf[p.data.status] === id),
    }))
    .filter((g) => g.items.length > 0);
}

/** The projects before and after `id` in the list, for "next project" links. */
export function neighbours<T extends { id: string }>(
  projects: T[],
  id: string,
): { previous?: T; next?: T } {
  const i = projects.findIndex((p) => p.id === id);
  if (i === -1) return {};
  return { previous: projects[i - 1], next: projects[i + 1] };
}

/** mailto link for questions about one project. */
export function projectMailto(email: string, projectName: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(`About ${projectName}`)}`;
}
