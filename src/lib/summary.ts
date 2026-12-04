/**
 * Plain-text summary ("Copy summary") and the prefilled mailto link
 * ("Email me about this role"). Pure functions.
 *
 * Neither includes the pasted job description itself: only the names of
 * matched skills and gaps.
 */
import { coverageLine, type Hit, type MatchResult } from "./matcher";

/** Distinct phrases as written in the posting, case-insensitive, first 3. */
export function foundAs(hits: readonly Hit[], max = 3): string[] {
  const seen = new Map<string, string>();
  for (const h of hits) {
    const text = h.text.replace(/\s+/g, " ");
    const key = text.toLowerCase();
    if (!seen.has(key)) seen.set(key, text);
  }
  return [...seen.values()].slice(0, max);
}

export interface SummaryOptions {
  name: string;
  siteUrl?: string;
}

export function formatSummary(result: MatchResult, { name, siteUrl }: SummaryOptions): string {
  const lines: string[] = [`${name}: match against this job description`];

  if (result.status !== "ok") {
    lines.push("", "No specific requirements were recognised.");
  } else {
    lines.push(`${coverageLine(result.coverage)}.`);

    if (result.matched.length > 0) {
      lines.push("", "Matched");
      for (const { skill, hits } of result.matched) {
        const evidence = skill.evidence.map((e) => e.note).join("; ");
        lines.push(`- ${skill.label} (${foundAs(hits).join(", ")}): ${evidence}`);
      }
    }

    if (result.partial.length > 0) {
      lines.push("", "Studied, not used in a project yet");
      for (const { skill } of result.partial) {
        const evidence = skill.evidence.map((e) => e.note).join("; ");
        lines.push(`- ${skill.label}: ${evidence}`);
      }
    }

    if (result.gaps.length > 0) {
      lines.push("", "Not yet");
      lines.push(`- ${result.gaps.map((g) => g.term.label).join(", ")}`);
    }
  }

  if (result.truncated) {
    lines.push("", "(Only the first part of a very long posting was checked.)");
  }
  if (siteUrl) lines.push("", `Checked in the browser at ${siteUrl}`);

  return lines.join("\n");
}

export function buildMailtoHref(email: string, result: MatchResult): string {
  const subject =
    result.status === "ok"
      ? `Role enquiry via your portfolio (${coverageLine(result.coverage)})`
      : "Role enquiry via your portfolio";
  const intro =
    result.status === "ok"
      ? `I checked a role against your portfolio: ${coverageLine(result.coverage)}.`
      : "I'd like to talk to you about a role.";
  const body = ["Hi Mohammed,", "", intro, "", "Role:", "Company:", "Location:", ""].join("\r\n");
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
