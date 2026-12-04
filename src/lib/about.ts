/**
 * Pure helpers for the About page timeline. No Astro imports, so they can be tested.
 */
import type { Certification, Education, Evidence, Role, Skill } from "./schemas";

/** Ids used for the page's own sections. Content ids must not reuse them. */
export const aboutSectionIds = ["story", "work", "education", "certifications"] as const;

/** Newest first: by end date, then start date. "present" counts as newest. */
export function byRecency<T extends { start?: string; end?: string }>(a: T, b: T): number {
  const key = (d?: string) => (d === "present" ? "9999" : (d ?? ""));
  return key(b.end).localeCompare(key(a.end)) || key(b.start).localeCompare(key(a.start));
}

export function sortRoles<T extends { data: Pick<Role, "start" | "end"> }>(roles: T[]): T[] {
  return [...roles].sort((a, b) => byRecency(a.data, b.data));
}

export function sortEducation<T extends { data: Pick<Education, "start" | "end"> }>(
  education: T[],
): T[] {
  return [...education].sort((a, b) => byRecency(a.data, b.data));
}

export const certKindLabel: Record<Certification["kind"], string> = {
  certification: "Certification",
  course: "Course",
  training: "Training",
};

type EvidenceKey = keyof Pick<Evidence, "roleId" | "educationId" | "certId" | "projectId">;

/**
 * Published skills that cite this role, qualification, certificate or project
 * as evidence, in the order skills.json lists them.
 */
export function skillsBackedBy(
  skills: Pick<Skill, "id" | "label" | "draft" | "evidence">[],
  key: EvidenceKey,
  id: string,
): string[] {
  return skills
    .filter((s) => !s.draft && s.evidence.some((e) => e[key] === id))
    .map((s) => s.label);
}

/** In progress first (current), then newest dated, then undated by name. */
export function sortCerts<T extends { data: Pick<Certification, "name" | "status" | "date"> }>(
  certs: T[],
): T[] {
  const rank = (c: T["data"]) => (c.status === "in-progress" ? 0 : c.date ? 1 : 2);
  return [...certs].sort(
    (a, b) =>
      rank(a.data) - rank(b.data) ||
      (b.data.date ?? "").localeCompare(a.data.date ?? "") ||
      a.data.name.localeCompare(b.data.name),
  );
}
