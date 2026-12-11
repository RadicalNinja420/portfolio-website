import { useEffect, useMemo, useState } from "react";
import type { ClientSkill, ClientTerm } from "../../lib/client-types";
import { depthLabel } from "../../lib/format";
import {
  coverageLine,
  messages,
  type Coverage,
  type GapMatch,
  type MatchResult,
  type SkillMatch,
} from "../../lib/matcher";
import { foundAs } from "../../lib/summary";
import { Posting } from "./Posting";

type Result = MatchResult<ClientSkill, ClientTerm>;

interface ReportProps {
  result: Result;
  /** Built on demand: only when the visitor asks to copy. */
  summary: () => string;
  mailto: string;
}

/** How long the first line-by-line entrance is allowed to play. */
const ENTRANCE_MS = 2400;

type Line =
  | { kind: "matched" | "partial"; id: string; match: SkillMatch<ClientSkill> }
  | { kind: "gap"; id: string; gap: GapMatch<ClientTerm> };

const sign = { matched: "+", partial: "~", gap: "−" } as const;
const signName = { matched: "Matched", partial: "Studied", gap: "Not yet" } as const;

const rowTone = {
  matched: "bg-add-wash/45",
  partial: "bg-mod-wash/45",
  gap: "bg-del-wash/35",
} as const;
const signTone = { matched: "text-add", partial: "text-mod", gap: "text-del" } as const;

export function Report({ result, summary, mailto }: ReportProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  // Play the entrance once, when the report first appears. Later edits to the
  // text update instantly instead of re-animating every line.
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setEntering(false), ENTRANCE_MS);
    return () => window.clearTimeout(t);
  }, []);

  // One diff line per recognised requirement: + then ~ then −, each group in
  // the order it first appears in the posting.
  const lines: Line[] = useMemo(() => {
    const first = (m: SkillMatch<ClientSkill>) => Math.min(...m.hits.map((h) => h.start));
    const byFirst = (a: SkillMatch<ClientSkill>, b: SkillMatch<ClientSkill>) => first(a) - first(b);
    return [
      ...[...result.matched]
        .sort(byFirst)
        .map((match): Line => ({ kind: "matched", id: match.skill.id, match })),
      ...[...result.partial]
        .sort(byFirst)
        .map((match): Line => ({ kind: "partial", id: match.skill.id, match })),
      ...result.gaps.map((gap): Line => ({ kind: "gap", id: gap.term.id, gap })),
    ];
  }, [result.matched, result.partial, result.gaps]);

  if (result.status === "no-terms") {
    return (
      <section className="report-in pane mt-6 p-6" aria-label="Match result">
        <p className="font-display text-xl font-semibold tracking-tight">{messages.noTerms}</p>
        {result.truncated && <p className="mt-3 text-sm text-ink-muted">{messages.truncated}</p>}
      </section>
    );
  }

  const { coverage } = result;

  return (
    <section
      className={`report-in pane mt-6 overflow-hidden ${entering ? "diff-in" : ""}`}
      aria-labelledby="report-heading"
    >
      <div className="pane-bar justify-between">
        <span aria-hidden="true">match.diff</span>
        <Tally coverage={coverage} animate={entering} />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-rule px-5 py-5 sm:px-6">
        <div>
          <h2 id="report-heading" className="text-2xl">
            {coverageLine(coverage)}
          </h2>
          {result.truncated && <p className="mt-2 text-sm text-ink-muted">{messages.truncated}</p>}
          <Bar coverage={coverage} animate={entering} />
        </div>
        <Actions summary={summary} mailto={mailto} />
      </div>

      <ol
        className="py-2 font-mono text-[0.8125rem] leading-relaxed"
        aria-label="Each recognised requirement: matched, studied or not yet"
        onMouseLeave={() => setActiveId(null)}
      >
        {lines.map((line, i) => (
          <DiffLine
            key={`${line.kind}-${line.id}`}
            line={line}
            index={i}
            active={activeId === line.id}
            onActive={setActiveId}
          />
        ))}
      </ol>

      <details className="group border-t border-rule">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3.5 font-mono text-xs text-ink-muted hover:text-ink sm:px-6 [&::-webkit-details-marker]:hidden">
          <span
            className="inline-block transition-transform duration-(--duration-fast) group-open:rotate-90"
            aria-hidden="true"
          >
            ▸
          </span>
          Show the posting with each requirement marked
        </summary>
        <div className="px-5 pb-6 sm:px-6">
          <Posting result={result} activeId={activeId} onActive={setActiveId} />
        </div>
      </details>
    </section>
  );
}

/* ---------- One line of the diff ---------- */

function DiffLine({
  line,
  index,
  active,
  onActive,
}: {
  line: Line;
  index: number;
  active: boolean;
  onActive: (id: string | null) => void;
}) {
  const { kind } = line;
  return (
    <li
      className={`diff-line grid grid-cols-[2.5rem_1.5rem_minmax(0,1fr)] py-1.5 pr-4 transition-colors duration-(--duration-fast) sm:grid-cols-[3rem_1.75rem_minmax(0,1fr)] sm:pr-6 ${
        active ? "bg-accent-wash" : rowTone[kind]
      }`}
      style={{ "--i": Math.min(index, 30) } as React.CSSProperties}
      onMouseEnter={() => onActive(line.id)}
      onFocus={() => onActive(line.id)}
      onBlur={() => onActive(null)}
    >
      <span className="pr-3 text-right text-ink-muted select-none" aria-hidden="true">
        {index + 1}
      </span>
      <span className={`font-semibold ${signTone[kind]}`} aria-hidden="true">
        {sign[kind]}
      </span>
      <div className="min-w-0">
        <span className="sr-only">{signName[kind]}: </span>
        {line.kind === "gap" ? (
          <p>
            <span className="font-sans text-[0.9375rem] text-ink">{line.gap.term.label}</span>
            <span className="text-ink-muted"> // not yet</span>
          </p>
        ) : (
          <SkillDetail match={line.match} />
        )}
      </div>
    </li>
  );
}

function SkillDetail({ match }: { match: SkillMatch<ClientSkill> }) {
  const { skill, hits } = match;
  const found = foundAs(hits);
  return (
    <>
      <p>
        <span className="font-sans text-[0.9375rem] font-semibold text-ink">{skill.label}</span>
        <span className="text-ink-muted">
          {" "}
          // {depthLabel[skill.depth].toLowerCase()}, in the posting as{" "}
          {found.map((f) => `“${f}”`).join(", ")}
        </span>
      </p>
      {skill.evidence.length > 0 && (
        <ul className="mt-1 mb-0.5 space-y-0.5 font-sans text-sm leading-snug text-ink-muted">
          {skill.evidence.map((ev, i) => (
            <li key={i} className="flex gap-2">
              <span aria-hidden="true">└</span>
              <span>
                {ev.note}
                {ev.href && ev.source && (
                  <>
                    {" "}
                    <a href={ev.href}>
                      {ev.source}
                      <span aria-hidden="true">{" "}→</span>
                    </a>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* ---------- Tally: +8 ~1 −11, counting up ---------- */

function Tally({ coverage, animate }: { coverage: Coverage; animate: boolean }) {
  const parts = [
    ["matched", coverage.matched],
    ["partial", coverage.partial],
    ["gap", coverage.gaps],
  ] as const;

  return (
    <p className="flex gap-3">
      <span className="sr-only">
        {coverage.matched} matched, {coverage.partial} studied, {coverage.gaps} not yet.
      </span>
      {parts.map(([kind, n]) => (
        <span key={kind} className={`font-semibold ${signTone[kind]}`} aria-hidden="true">
          {sign[kind]}
          <span
            className={animate ? "count-up" : undefined}
            style={{ "--to": n } as React.CSSProperties}
          >
            {animate ? null : n}
          </span>
        </span>
      ))}
    </p>
  );
}

/* ---------- Coverage bar: one segment per requirement ---------- */

function Bar({ coverage, animate }: { coverage: Coverage; animate: boolean }) {
  const total = coverage.recognised;
  const segments = useMemo(
    () => [
      ...Array<string>(coverage.matched).fill("bg-add"),
      ...Array<string>(coverage.partial).fill("bg-mod"),
      ...Array<string>(coverage.gaps).fill("bg-rule"),
    ],
    [coverage.matched, coverage.partial, coverage.gaps],
  );
  if (total === 0) return null;

  if (total > 40) {
    return (
      <div className="mt-4 flex h-1.5 w-56 overflow-hidden rounded-full bg-rule" aria-hidden="true">
        <span className="h-full bg-add" style={{ width: `${(coverage.matched / total) * 100}%` }} />
        <span className="h-full bg-mod" style={{ width: `${(coverage.partial / total) * 100}%` }} />
      </div>
    );
  }

  return (
    <div className="mt-4 flex h-1.5 w-56 gap-[2px] sm:w-64" aria-hidden="true">
      {segments.map((cls, i) => (
        <span
          key={i}
          className={`h-full flex-1 rounded-[1px] ${cls} ${animate ? "seg-in" : ""}`}
          style={{ "--i": i } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

/* ---------- Copy and email ---------- */

function Actions({ summary, mailto }: { summary: () => string; mailto: string }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    const text = summary();
    try {
      await navigator.clipboard.writeText(text);
      setCopyState("copied");
    } catch {
      setCopyState(legacyCopy(text) ? "copied" : "failed");
    }
    window.setTimeout(() => setCopyState("idle"), 2500);
  };

  const status =
    copyState === "copied"
      ? "Summary copied."
      : copyState === "failed"
        ? "Couldn't copy. Select the text and copy it yourself."
        : "";

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={copy}
        className="rounded-md border border-field px-4 py-2 text-sm font-medium text-ink transition-[background-color,transform] duration-(--duration-fast) hover:bg-sunken active:scale-[0.98]"
      >
        {copyState === "copied"
          ? "Copied"
          : copyState === "failed"
            ? "Couldn't copy"
            : "Copy summary"}
      </button>
      <p className="sr-only" aria-live="polite">
        {status}
      </p>
      <a
        href={mailto}
        className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-on-accent no-underline transition-opacity duration-(--duration-fast) hover:opacity-90"
      >
        Email me about this role
      </a>
    </div>
  );
}

/** Fallback for browsers that block the async clipboard API. */
function legacyCopy(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
  }
}
