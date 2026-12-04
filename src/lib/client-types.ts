/**
 * Shapes of the data handed to the matcher island in the browser.
 * Built at build time by src/lib/matcher-data.ts. They hold only what the page
 * shows: no `todo` notes, no draft evidence.
 */
import type { MatchableSkill, MatchableTerm } from "./matcher";
import type { Skill } from "./schemas";

export interface EvidenceLink {
  note: string;
  /** Page with the full story, e.g. /projects/friday or /about#ksoft-dotnet. */
  href?: string;
  /** Name of what the link points at, e.g. "Friday: local-first AI workspace". */
  source?: string;
}

export type ClientSkill = Omit<MatchableSkill, "evidence"> & {
  category: Skill["category"];
  evidence: EvidenceLink[];
};

export type ClientTerm = MatchableTerm;

export interface ClientSampleJob {
  id: string;
  button: string;
  title: string;
  text: string;
}

export interface MatcherProps {
  skills: ClientSkill[];
  knownTerms: ClientTerm[];
  samples: ClientSampleJob[];
  name: string;
  email: string;
  siteUrl: string;
}
