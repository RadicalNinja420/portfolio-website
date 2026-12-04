/**
 * Build-time only. Turns the content collections into the props for the
 * matcher island: evidence ids become links, and nothing unfinished (todo
 * notes, draft evidence) is sent to the browser.
 */
import { getCollection } from "astro:content";
import type { ClientSkill, ClientTerm, EvidenceLink, MatcherProps } from "./client-types";
import { getProfile } from "./content";
import type { Evidence } from "./schemas";

export async function getMatcherProps(siteUrl: string): Promise<MatcherProps> {
  const [profile, skills, knownTerms, sampleJobs, projects, roles, education, certs] =
    await Promise.all([
      getProfile(),
      getCollection("skills"),
      getCollection("knownTerms"),
      getCollection("sampleJobs"),
      getCollection("projects"),
      getCollection("experience"),
      getCollection("education"),
      getCollection("certifications"),
    ]);

  const projectsById = new Map(projects.map((p) => [p.id, p.data]));
  const rolesById = new Map(roles.map((r) => [r.id, r.data]));
  const educationById = new Map(education.map((e) => [e.id, e.data]));
  const certsById = new Map(certs.map((c) => [c.id, c.data]));

  const link = (ev: Evidence): EvidenceLink => {
    if (ev.projectId) {
      const p = projectsById.get(ev.projectId);
      if (p) return { note: ev.note, href: `/projects/${ev.projectId}`, source: p.name };
    }
    if (ev.roleId) {
      const r = rolesById.get(ev.roleId);
      if (r) return { note: ev.note, href: `/about#${ev.roleId}`, source: `${r.title}, ${r.org}` };
    }
    if (ev.educationId) {
      const e = educationById.get(ev.educationId);
      if (e) {
        return {
          note: ev.note,
          href: `/about#${ev.educationId}`,
          source: `${e.qualification}, ${e.institution}`,
        };
      }
    }
    if (ev.certId) {
      const c = certsById.get(ev.certId);
      if (c) return { note: ev.note, href: `/about#${ev.certId}`, source: c.name };
    }
    return { note: ev.note };
  };

  const clientSkills: ClientSkill[] = skills.map(({ data: s }) => ({
    id: s.id,
    label: s.label,
    aliases: s.aliases,
    exactCase: s.exactCase,
    depth: s.depth,
    category: s.category,
    draft: s.draft,
    // Drafts still take part in matching (so their words aren't misread as
    // something else) but are never shown, so their evidence isn't sent.
    evidence: s.draft ? [] : s.evidence.map(link),
  }));

  const clientTerms: ClientTerm[] = knownTerms.map(({ data: t }) => ({
    id: t.id,
    label: t.label,
    aliases: t.aliases,
    exactCase: t.exactCase,
  }));

  return {
    skills: clientSkills,
    knownTerms: clientTerms,
    samples: sampleJobs
      .map(({ data }) => data)
      .sort((a, b) => a.order - b.order)
      .map(({ id, button, title, text }) => ({ id, button, title, text })),
    name: profile.name,
    email: profile.email,
    siteUrl,
  };
}
