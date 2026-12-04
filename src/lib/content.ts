/** Helpers for reading content collections in pages and components. */
import { getCollection, getEntry } from "astro:content";

/** Published projects (no drafts), in display order. */
export async function getProjects() {
  const projects = await getCollection("projects", (p) => !p.data.draft);
  return projects.sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id));
}

export async function getProfile() {
  const entry = await getEntry("profile", "mohammed");
  if (!entry) throw new Error('src/content/profile.json must have a "mohammed" entry');
  return entry.data;
}
