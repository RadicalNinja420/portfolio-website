/**
 * Reads src/content/ straight from disk and parses it with the same Zod
 * schemas the content collections use. For tests only (uses node:fs).
 */
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { z } from "astro/zod";
import {
  certificationSchema,
  educationSchema,
  knownTermSchema,
  profileSchema,
  projectSchema,
  roleSchema,
  sampleJobSchema,
  skillSchema,
} from "../../src/lib/schemas";

export const contentDir = fileURLToPath(new URL("../../src/content/", import.meta.url));

export function readJson(name: string): unknown {
  return JSON.parse(readFileSync(join(contentDir, name), "utf8"));
}

export function splitFrontmatter(source: string): { data: unknown; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  if (!match) throw new Error("missing --- frontmatter ---");
  return { data: parseYaml(match[1] ?? ""), body: match[2] ?? "" };
}

export function loadProjects() {
  const dir = join(contentDir, "projects");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((file) => {
      const { data, body } = splitFrontmatter(readFileSync(join(dir, file), "utf8"));
      const parsed = projectSchema.safeParse(data);
      if (!parsed.success) {
        throw new Error(`projects/${file}: ${z.prettifyError(parsed.error)}`);
      }
      return { id: basename(file, ".md"), file, data: parsed.data, body };
    });
}

export function loadContent() {
  return {
    profile: z.record(z.string(), profileSchema).parse(readJson("profile.json")),
    roles: z.array(roleSchema).parse(readJson("experience.json")),
    education: z.array(educationSchema).parse(readJson("education.json")),
    certifications: z.array(certificationSchema).parse(readJson("certifications.json")),
    skills: z.array(skillSchema).parse(readJson("skills.json")),
    knownTerms: z.array(knownTermSchema).parse(readJson("known-terms.json")),
    sampleJobs: z.array(sampleJobSchema).parse(readJson("sample-jobs.json")),
    projects: loadProjects(),
  };
}
