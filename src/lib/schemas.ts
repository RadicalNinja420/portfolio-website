/**
 * Zod schemas for everything in src/content/.
 *
 * Used twice: by Astro's content collections (src/content.config.ts), which
 * fail the build on invalid data, and by tests/content.test.ts, which also
 * checks links between files (e.g. evidence pointing at a real project).
 *
 * Two conventions keep unfinished content honest:
 * - `todo: string[]` holds notes for Mohammed. It is never rendered.
 * - `draft: true` hides an entry from the site. Only drafts may contain
 *   the text "TODO" outside the `todo` list.
 */
import { z } from "astro/zod";

// ---------- Shared pieces ----------

export const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "ids must be kebab-case, e.g. soc-alert-triage");

/** "2024" or "2024-12". */
export const yearMonthSchema = z
  .string()
  .regex(/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/, 'use "YYYY" or "YYYY-MM"');

/** Notes for Mohammed about missing details. Never shown on the site. */
const todoSchema = z.array(z.string().min(1)).default([]);

/** Matched case-insensitively, so it must already be lower-case. */
const aliasSchema = z
  .string()
  .min(1)
  .refine((s) => s === s.toLowerCase() && s === s.trim(), {
    message: "aliases must be lower-case and trimmed (use exactCase for case-sensitive terms)",
  });

/** Matched with exact case, for words that are also plain English ("Go", "React"). */
const exactCaseSchema = z.string().min(1);

/** Every string in `value` that contains "TODO", except inside `todo` keys. */
export function findTodoText(value: unknown, path = ""): string[] {
  if (typeof value === "string") return /TODO/.test(value) ? [path || "(value)"] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => findTodoText(v, `${path}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) =>
      k === "todo" ? [] : findTodoText(v, path ? `${path}.${k}` : k),
    );
  }
  return [];
}

type IssueSink = { addIssue(issue: { code: "custom"; message: string }): void };

function noTodoUnlessDraft(data: Record<string, unknown>, ctx: IssueSink) {
  if (data.draft === true) return;
  for (const path of findTodoText(data)) {
    ctx.addIssue({
      code: "custom",
      message: `"${path}" contains TODO text. Fill it in, move the note to "todo", or set "draft": true.`,
    });
  }
}

// ---------- Profile ----------

export const profileSchema = z
  .object({
    name: z.string().min(1),
    headline: z.string().min(1),
    location: z.string().min(1),
    email: z.email(),
    linkedin: z.url(),
    github: z.url(),
    /** 2–3 sentences in Mohammed's own words. Optional until written. */
    bio: z.string().min(1).optional(),
    todo: todoSchema,
  })
  .superRefine(noTodoUnlessDraft);

// ---------- Experience ----------

export const roleSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    org: z.string().min(1),
    location: z.string().min(1).optional(),
    start: yearMonthSchema.optional(),
    end: z.union([yearMonthSchema, z.literal("present")]).optional(),
    summary: z.string().min(1).optional(),
    highlights: z.array(z.string().min(1)).default([]),
    /** Under NDA: describe only, no code, screenshots or links. */
    nda: z.boolean().default(false),
    draft: z.boolean().default(false),
    todo: todoSchema,
  })
  .superRefine((data, ctx) => {
    noTodoUnlessDraft(data, ctx);
    if (!data.draft && (!data.start || !data.end)) {
      ctx.addIssue({ code: "custom", message: "published roles need start and end dates" });
    }
  });

// ---------- Education & certifications ----------

export const educationSchema = z
  .object({
    id: idSchema,
    qualification: z.string().min(1),
    institution: z.string().min(1),
    start: yearMonthSchema.optional(),
    end: yearMonthSchema,
    status: z.enum(["completed", "in-progress"]),
    draft: z.boolean().default(false),
    todo: todoSchema,
  })
  .superRefine(noTodoUnlessDraft);

export const certificationSchema = z
  .object({
    id: idSchema,
    name: z.string().min(1),
    issuer: z.string().min(1).optional(),
    kind: z.enum(["certification", "course", "training"]),
    status: z.enum(["completed", "in-progress"]),
    date: yearMonthSchema.optional(),
    draft: z.boolean().default(false),
    todo: todoSchema,
  })
  .superRefine(noTodoUnlessDraft);

// ---------- Projects (frontmatter of src/content/projects/*.md) ----------

export const projectStatuses = [
  "live", // usable online now
  "built", // finished, runs locally
  "prototype", // working first version
  "in-progress",
  "planned",
  "done", // finished, past work
] as const;

export const projectSchema = z
  .object({
    name: z.string().min(1),
    /** One sentence for cards. */
    summary: z.string().min(1).max(220),
    status: z.enum(projectStatuses),
    /** Extra status detail, e.g. "TypeScript rebuild in progress". */
    statusNote: z.string().min(1).optional(),
    period: z.string().min(1).optional(),
    stack: z.array(z.string().min(1)).default([]),
    featured: z.boolean().default(false),
    /** Lower comes first. */
    order: z.number().int().default(100),
    nda: z.boolean().default(false),
    /** What sits at the top of the project page. */
    demo: z
      .object({
        kind: z.enum(["live", "sample-run", "walkthrough", "placeholder", "none"]),
        note: z.string().min(1).optional(),
      })
      .default({ kind: "none" }),
    /** Steps for the simple "how it works" diagram. */
    diagram: z
      .array(z.object({ label: z.string().min(1), detail: z.string().min(1).optional() }))
      .default([]),
    links: z.array(z.object({ label: z.string().min(1), href: z.url() })).default([]),
    draft: z.boolean().default(false),
    todo: todoSchema,
  })
  .superRefine((data, ctx) => {
    noTodoUnlessDraft(data, ctx);
    if (data.nda && (data.links.length > 0 || !["none", "walkthrough"].includes(data.demo.kind))) {
      ctx.addIssue({
        code: "custom",
        message: "NDA projects are description only: no links, no live demo or sample run",
      });
    }
    if (data.demo.kind === "walkthrough" && data.diagram.length < 2) {
      ctx.addIssue({
        code: "custom",
        message: "a walkthrough steps through the diagram, so it needs at least two diagram steps",
      });
    }
    if (data.demo.kind === "placeholder" && !data.demo.note) {
      ctx.addIssue({
        code: "custom",
        message: 'a placeholder demo needs a "note" saying what will go there',
      });
    }
    if (data.featured && data.draft) {
      ctx.addIssue({ code: "custom", message: "a draft project cannot be featured" });
    }
  });

// ---------- Skills ----------

export const skillCategories = [
  "security",
  "automation",
  "development",
  "cloud",
  "ai",
  "soft",
] as const;

/** work: used at a job · project: built something with it · study: learned on a course. */
export const skillDepths = ["work", "project", "study"] as const;

export const evidenceSchema = z
  .object({
    projectId: idSchema.optional(),
    roleId: idSchema.optional(),
    educationId: idSchema.optional(),
    certId: idSchema.optional(),
    note: z.string().min(1),
  })
  .strict();

export const skillSchema = z
  .object({
    id: idSchema,
    label: z.string().min(1),
    aliases: z.array(aliasSchema).default([]),
    exactCase: z.array(exactCaseSchema).default([]),
    category: z.enum(skillCategories),
    depth: z.enum(skillDepths),
    evidence: z.array(evidenceSchema).min(1, "every skill needs at least one piece of evidence"),
    /** Unconfirmed: kept out of the matcher and the site until Mohammed confirms it. */
    draft: z.boolean().default(false),
    todo: todoSchema,
  })
  .strict()
  .superRefine((data, ctx) => {
    noTodoUnlessDraft(data, ctx);
    if (data.aliases.length + data.exactCase.length === 0) {
      ctx.addIssue({ code: "custom", message: "a skill needs at least one alias" });
    }
  });

// ---------- Known terms (things Mohammed does not claim) ----------

export const knownTermCategories = [
  "security",
  "automation",
  "development",
  "data",
  "cloud",
  "ai",
  "compliance",
  "certification",
] as const;

export const knownTermSchema = z
  .object({
    id: idSchema,
    label: z.string().min(1),
    aliases: z.array(aliasSchema).default([]),
    exactCase: z.array(exactCaseSchema).default([]),
    category: z.enum(knownTermCategories),
  })
  .strict()
  .refine((d) => d.aliases.length + d.exactCase.length > 0, {
    message: "a known term needs at least one alias",
  });

// ---------- Sample job descriptions (homepage buttons) ----------

export const sampleJobSchema = z
  .object({
    id: idSchema,
    /** Button order, lowest first. */
    order: z.number().int(),
    /** Button text, e.g. "Try a SOC Analyst job". */
    button: z.string().min(1),
    title: z.string().min(1),
    text: z.string().min(200),
  })
  .strict();

export type Profile = z.infer<typeof profileSchema>;
export type SampleJob = z.infer<typeof sampleJobSchema>;
export type Role = z.infer<typeof roleSchema>;
export type Education = z.infer<typeof educationSchema>;
export type Certification = z.infer<typeof certificationSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Skill = z.infer<typeof skillSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
export type KnownTerm = z.infer<typeof knownTermSchema>;
