/**
 * Job-description matcher. Pure functions only: no DOM, no network, no
 * Astro imports. It runs in the visitor's browser and the pasted text never
 * leaves it.
 *
 * How it works:
 * 1. Cap the text at MAX_CHARS.
 * 2. Normalise a few look-alike characters one-for-one (so positions still
 *    point into the original text): non-breaking spaces become spaces,
 *    non-breaking hyphens become hyphens, "♯" becomes "#".
 * 3. Find every alias of every skill and known term, with custom word
 *    boundaries so "C#", ".NET" and "Node.js" work and "java" does not match
 *    inside "javascript".
 * 4. Where hits overlap, the longest wins ("React Native" beats "React").
 * 5. Group hits by skill or term and sort by where they first appear.
 */
import type { KnownTerm, Skill } from "./schemas";

/**
 * The fields the matcher needs. Full content-collection entries satisfy
 * these, and so do the slimmed-down copies sent to the browser.
 */
export type MatchableSkill = Pick<
  Skill,
  "id" | "label" | "aliases" | "exactCase" | "depth" | "draft"
> & {
  evidence: readonly { note: string }[];
};
export type MatchableTerm = Pick<KnownTerm, "id" | "label" | "aliases" | "exactCase">;

export const MAX_CHARS = 20_000;

export type MatchKind = "matched" | "partial" | "gap";

export interface Hit {
  start: number;
  end: number;
  /** The text as it appears in the posting. */
  text: string;
}

export interface SkillMatch<S extends MatchableSkill = MatchableSkill> {
  skill: S;
  hits: Hit[];
}

export interface GapMatch<T extends MatchableTerm = MatchableTerm> {
  term: T;
  hits: Hit[];
}

export interface Highlight extends Hit {
  kind: MatchKind;
  /** Skill or known-term id. */
  id: string;
}

export interface Coverage {
  matched: number;
  partial: number;
  gaps: number;
  /** matched + partial + gaps */
  recognised: number;
}

export interface MatchResult<
  S extends MatchableSkill = MatchableSkill,
  T extends MatchableTerm = MatchableTerm,
> {
  status: "empty" | "no-terms" | "ok";
  /** The text that was analysed (after the length cap). Highlights index into it. */
  text: string;
  originalLength: number;
  truncated: boolean;
  /** Skills used at work or in a project. */
  matched: SkillMatch<S>[];
  /** Skills only studied so far. */
  partial: SkillMatch<S>[];
  /** Recognised terms Mohammed doesn't claim. */
  gaps: GapMatch<T>[];
  /** Non-overlapping, sorted by position. */
  highlights: Highlight[];
  coverage: Coverage;
}

export interface MatcherData<
  S extends MatchableSkill = MatchableSkill,
  T extends MatchableTerm = MatchableTerm,
> {
  skills: readonly S[];
  knownTerms: readonly T[];
}

// ---------- Text helpers ----------

const CHAR_MAP: Record<string, string> = {
  "\u00a0": " ", // no-break space
  "\u2007": " ", // figure space
  "\u202f": " ", // narrow no-break space
  "\u2010": "-", // hyphen
  "\u2011": "-", // non-breaking hyphen
  "\u266f": "#", // music sharp sign, sometimes used to write C#
};

/** Replaces look-alike characters one-for-one, so string positions don't move. */
export function normalizeText(text: string): string {
  return text.replace(/[\u00a0\u2007\u202f\u2010\u2011\u266f]/g, (ch) => CHAR_MAP[ch] ?? ch);
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const WORD = "\\p{L}\\p{N}_";

/**
 * Regex source for one alias.
 * - Spaces and hyphens in the alias match any run of spaces or hyphens, so
 *   "soc 2" also finds "SOC-2" and "SOC\n2".
 * - The alias can't start right after a letter or digit, or end right before
 *   one, so "java" won't match "javascript". Aliases ending in a letter or
 *   digit also can't be followed by "+" or "#" ("c" vs "c++", "c#").
 * - Aliases ending in a letter may take a plural "s" ("llms", "automations").
 */
export function aliasSource(alias: string): string {
  const body = alias
    .trim()
    .split(/[\s-]+/)
    .map(escapeRegex)
    .join("[\\s-]+");
  const endsWithLetter = /\p{L}$/u.test(alias);
  const endsWithWordChar = /[\p{L}\p{N}]$/u.test(alias);
  const plural = endsWithLetter ? "s?" : "";
  const right = endsWithWordChar ? `(?![${WORD}+#])` : `(?![${WORD}])`;
  return `(?<![${WORD}])${body}${plural}${right}`;
}

// ---------- Matcher ----------

interface Entry {
  kind: "skill" | "term";
  id: string;
  /** Lower = wins ties. Skills beat terms on identical spans. */
  priority: number;
  patterns: RegExp[];
}

interface RawHit extends Hit {
  entry: Entry;
}

function buildEntries({ skills, knownTerms }: MatcherData): Entry[] {
  const entry = (
    kind: Entry["kind"],
    id: string,
    aliases: readonly string[],
    exactCase: readonly string[],
  ): Entry => ({
    kind,
    id,
    priority: kind === "skill" ? 0 : 1,
    patterns: [
      ...aliases.map((a) => new RegExp(aliasSource(a), "giu")),
      ...exactCase.map((a) => new RegExp(aliasSource(a), "gu")),
    ],
  });
  return [
    // Draft skills are matched too, so their words aren't mistaken for
    // anything else, but they're dropped from the result (neither match nor gap).
    ...skills.map((s) => entry("skill", s.id, s.aliases, s.exactCase)),
    ...knownTerms.map((t) => entry("term", t.id, t.aliases, t.exactCase)),
  ];
}

function findHits(text: string, entries: readonly Entry[]): RawHit[] {
  const hits: RawHit[] = [];
  for (const entry of entries) {
    for (const pattern of entry.patterns) {
      pattern.lastIndex = 0;
      for (const m of text.matchAll(pattern)) {
        hits.push({ start: m.index, end: m.index + m[0].length, text: m[0], entry });
      }
    }
  }
  return hits;
}

/** Keeps the longest hit wherever hits overlap. Result is sorted by position. */
export function resolveOverlaps<T extends Hit & { entry: { priority: number } }>(
  hits: readonly T[],
): T[] {
  const ranked = [...hits].sort(
    (a, b) =>
      b.end - b.start - (a.end - a.start) ||
      a.entry.priority - b.entry.priority ||
      a.start - b.start,
  );
  const kept: T[] = [];
  for (const hit of ranked) {
    if (!kept.some((k) => hit.start < k.end && k.start < hit.end)) kept.push(hit);
  }
  return kept.sort((a, b) => a.start - b.start);
}

function emptyResult<S extends MatchableSkill, T extends MatchableTerm>(
  text: string,
  originalLength: number,
  truncated: boolean,
): MatchResult<S, T> {
  return {
    status: "empty",
    text,
    originalLength,
    truncated,
    matched: [],
    partial: [],
    gaps: [],
    highlights: [],
    coverage: { matched: 0, partial: 0, gaps: 0, recognised: 0 },
  };
}

export function createMatcher<S extends MatchableSkill, T extends MatchableTerm>(
  data: MatcherData<S, T>,
) {
  // Compiled on first real use: a page that never gets a posting never pays
  // for building a few hundred regular expressions.
  let entries: Entry[] | undefined;
  const skillsById = new Map(data.skills.map((s) => [s.id, s]));
  const termsById = new Map(data.knownTerms.map((t) => [t.id, t]));

  return function match(input: string): MatchResult<S, T> {
    const originalLength = input.length;
    const truncated = originalLength > MAX_CHARS;
    const text = normalizeText(truncated ? input.slice(0, MAX_CHARS) : input);

    if (text.trim() === "") return emptyResult(text, originalLength, truncated);

    entries ??= buildEntries(data);
    const hits = resolveOverlaps(findHits(text, entries));

    // Group by entry, keeping first-appearance order.
    const groups = new Map<Entry, Hit[]>();
    for (const { entry, ...hit } of hits) {
      const list = groups.get(entry);
      if (list) list.push(hit);
      else groups.set(entry, [hit]);
    }

    const matched: SkillMatch<S>[] = [];
    const partial: SkillMatch<S>[] = [];
    const gaps: GapMatch<T>[] = [];
    const highlights: Highlight[] = [];

    for (const [entry, entryHits] of groups) {
      let kind: MatchKind;
      if (entry.kind === "skill") {
        const skill = skillsById.get(entry.id);
        if (!skill || skill.draft) continue;
        kind = skill.depth === "study" ? "partial" : "matched";
        (kind === "partial" ? partial : matched).push({ skill, hits: entryHits });
      } else {
        const term = termsById.get(entry.id);
        if (!term) continue;
        kind = "gap";
        gaps.push({ term, hits: entryHits });
      }
      for (const h of entryHits) highlights.push({ ...h, kind, id: entry.id });
    }

    highlights.sort((a, b) => a.start - b.start);
    const coverage: Coverage = {
      matched: matched.length,
      partial: partial.length,
      gaps: gaps.length,
      recognised: matched.length + partial.length + gaps.length,
    };

    return {
      status: coverage.recognised === 0 ? "no-terms" : "ok",
      text,
      originalLength,
      truncated,
      matched,
      partial,
      gaps,
      highlights,
      coverage,
    };
  };
}

// ---------- Messages ----------

export const messages = {
  empty: "Paste a job description to see how my experience lines up with it.",
  noTerms: "I couldn't spot specific requirements. Try pasting the full posting.",
  truncated: `That's a long posting. I checked the first ${MAX_CHARS.toLocaleString("en-US")} characters.`,
  gapsIntro: "These are honest gaps. I learn fast. Ask me about it.",
} as const;

/** "X of Y recognised requirements matched". No single percentage score. */
export function coverageLine(c: Coverage): string {
  const noun = c.recognised === 1 ? "requirement" : "requirements";
  return `${c.matched} of ${c.recognised} recognised ${noun} matched`;
}
