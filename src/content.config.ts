import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import {
  certificationSchema,
  educationSchema,
  knownTermSchema,
  profileSchema,
  projectSchema,
  roleSchema,
  sampleJobSchema,
  skillSchema,
} from "./lib/schemas";

/**
 * Every collection is validated at build time. An invalid entry (for example
 * a skill with empty evidence) stops `npm run build`.
 * Links between files are checked by tests/content.test.ts, which the build
 * also runs.
 */
export const collections = {
  profile: defineCollection({
    loader: file("src/content/profile.json"),
    schema: profileSchema,
  }),
  experience: defineCollection({
    loader: file("src/content/experience.json"),
    schema: roleSchema,
  }),
  education: defineCollection({
    loader: file("src/content/education.json"),
    schema: educationSchema,
  }),
  certifications: defineCollection({
    loader: file("src/content/certifications.json"),
    schema: certificationSchema,
  }),
  projects: defineCollection({
    loader: glob({ pattern: "*.md", base: "src/content/projects" }),
    schema: projectSchema,
  }),
  skills: defineCollection({
    loader: file("src/content/skills.json"),
    schema: skillSchema,
  }),
  sampleJobs: defineCollection({
    loader: file("src/content/sample-jobs.json"),
    schema: sampleJobSchema,
  }),
  knownTerms: defineCollection({
    loader: file("src/content/known-terms.json"),
    schema: knownTermSchema,
  }),
};
