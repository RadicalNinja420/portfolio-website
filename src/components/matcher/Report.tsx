import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ClientSkill, ClientTerm } from "../../lib/client-types";
import { depthLabel } from "../../lib/format";
import {
  coverageLine,
  messages,
  type Coverage,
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

/** Wide screens put the notes in the margin; below this they stack. */
const MARGIN_QUERY = "(min-width: 64rem)";
/** How long the first highlight-and-annotate sequence is allowed to play. */
const ANNOTATE_MS = 2600;

export function Report({ result, summary, mailto }: ReportProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  // Play the sweep once, when the report first appears. Later edits to the
  // text update instantly instead of re-animating every phrase.
  const [annotating, setAnnotating] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setAnnotating(false), ANNOTATE_MS);
    return () => window.clearTimeout(t);
  }, []);

  if (result.status === "no-terms") {
    return (
      <section className="report-in mt-14 border-t border-rule pt-8" aria-label="Match result">
        <p className="font-display text-xl font-semibold tracking-tight">{messages.noTerms}</p>
        {result.truncated && <p className="mt-3 text-sm text-ink-muted">{messages.truncated}</p>}
      </section>
    );
  }

  const { coverage } = result;

  return (
    <section
      className={`report-in mt-14 border-t border-rule pt-8 ${annotating ? "annotating" : ""}`}
      aria-labelledby="report-heading"
    >
      <p className="label">The match</p>
      <h2 id="report-heading" className="mt-2 text-2xl sm:text-3xl">
        {coverageLine(coverage)}
      </h2>
      {result.truncated && <p className="mt-3 text-sm text-ink-muted">{messages.truncated}</p>}

      <div className="z-10 mt-6 border-y border-rule bg-paper/92 py-3 backdrop-blur-sm sm:sticky sm:top-0">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <Tally coverage={coverage} animate={annotating} />
          <Actions summary={summary} mailto={mailto} />
        </div>
      </div>

      <Annotated
        result={result}
        activeId={activeId}
        onActive={setActiveId}
        gaps={
          result.gaps.length > 0 && (
            <div className="border-t border-rule pt-7">
              <h3 className="flex items-baseline gap-3 text-xl">
                Not yet
                <span className="font-mono text-sm font-normal text-ink-muted">
                  {result.gaps.length}
                </span>
              </h3>
              <p className="mt-1 text-sm text-ink-muted">{messages.gapsIntro}</p>
              <ul className="mt-5 flex flex-wrap gap-2" aria-label="Gaps">
                {result.gaps.map((g) => (
                  <li
                    key={g.term.id}
                    onMouseEnter={() => setActiveId(g.term.id)}
                    onMouseLeave={() => setActiveId(null)}
                    className="rounded-sm bg-rule/45 px-2 py-1 font-mono text-xs text-ink-muted"
                  >
                    {g.term.label}
                  </li>
                ))}
              </ul>
            </div>
          )
        }
      />
    </section>
  );
}

/* ---------- Tally: counts that count up, and a bar that fills in ---------- */

function Tally({ coverage, animate }: { coverage: Coverage; animate: boolean }) {
  const parts = [
    ["Matched", coverage.matched],
    ["Studied", coverage.partial],
    ["Not yet", coverage.gaps],
  ] as const;

  const total = coverage.recognised;
  const segments = useMemo(
    () => [
      ...Array<string>(coverage.matched).fill("bg-accent"),
      ...Array<string>(coverage.partial).fill("bg-accent/40"),
      ...Array<string>(coverage.gaps).fill("bg-rule"),
    ],
    [coverage.matched, coverage.partial, coverage.gaps],
  );

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <p className="font-mono text-sm text-ink-muted">
        <span className="sr-only">
          {coverage.matched} matched, {coverage.partial} studied, {coverage.gaps} not yet.
        </span>
        <span aria-hidden="true">
          {parts.map(([label, n], i) => (
            <span key={label}>
              {i > 0 && " · "}
              <span className={i === 0 ? "font-medium text-ink" : undefined}>
                {label}{" "}
                <span
                  className={animate ? "count-up" : undefined}
                  style={{ "--to": n } as React.CSSProperties}
                >
                  {animate ? null : n}
                </span>
              </span>
            </span>
          ))}
        </span>
      </p>
      {total > 0 && total <= 40 ? (
        <div className="flex h-1.5 w-40 gap-[2px] sm:w-48" aria-hidden="true">
          {segments.map((cls, i) => (
            <span
              key={i}
              className={`h-full flex-1 rounded-[1px] ${cls} ${animate ? "seg-in" : ""}`}
              style={{ "--i": i } as React.CSSProperties}
            />
          ))}
        </div>
      ) : (
        total > 0 && (
          <div
            className="flex h-1.5 w-40 overflow-hidden rounded-full bg-rule sm:w-48"
            aria-hidden="true"
          >
            <span
              className="h-full bg-accent"
              style={{ width: `${(coverage.matched / total) * 100}%` }}
            />
            <span
              className="h-full bg-accent/40"
              style={{ width: `${(coverage.partial / total) * 100}%` }}
            />
          </div>
        )
      )}
    </div>
  );
}

/* ---------- The posting with margin notes ---------- */

interface Note {
  match: SkillMatch<ClientSkill>;
  first: number;
}

function Annotated({
  result,
  activeId,
  onActive,
  gaps,
}: {
  result: Result;
  activeId: string | null;
  onActive: (id: string | null) => void;
  /** The "Not yet" ledger: under the posting on wide screens, last on narrow ones. */
  gaps: React.ReactNode;
}) {
  // One note per matched or studied skill, in the order they appear in the posting.
  const notes: Note[] = useMemo(
    () =>
      [...result.matched, ...result.partial]
        .map((match) => ({ match, first: Math.min(...match.hits.map((h) => h.start)) }))
        .sort((a, b) => a.first - b.first),
    [result.matched, result.partial],
  );

  const docRef = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const noteRefs = useRef(new Map<string, HTMLLIElement>());
  const [layout, setLayout] = useState<{ tops: Record<string, number>; height: number } | null>(
    null,
  );

  // Line each note up with the first place its skill appears in the posting,
  // pushing it down only as far as needed to clear the note above.
  const place = useCallback(() => {
    const doc = docRef.current;
    const column = columnRef.current;
    if (!doc || !column || !window.matchMedia(MARGIN_QUERY).matches) {
      setLayout(null);
      return;
    }
    const origin = column.getBoundingClientRect().top;
    const tops: Record<string, number> = {};
    let floor = 0;
    for (const { match } of notes) {
      const id = match.skill.id;
      const mark = doc.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
      const el = noteRefs.current.get(id);
      if (!mark || !el) continue;
      const want = Math.max(0, mark.getBoundingClientRect().top - origin - 2);
      const top = Math.max(want, floor);
      tops[id] = Math.round(top);
      floor = top + el.offsetHeight + 14;
    }
    setLayout((prev) => {
      const height = Math.round(floor);
      if (
        prev &&
        prev.height === height &&
        Object.keys(tops).every((k) => prev.tops[k] === tops[k])
      ) {
        return prev;
      }
      return { tops, height };
    });
  }, [notes]);

  useLayoutEffect(() => {
    place();
  }, [place, result.text]);

  useEffect(() => {
    const doc = docRef.current;
    if (!doc) return;
    const observer = new ResizeObserver(() => place());
    observer.observe(doc);
    const query = window.matchMedia(MARGIN_QUERY);
    query.addEventListener("change", place);
    void document.fonts?.ready.then(place);
    return () => {
      observer.disconnect();
      query.removeEventListener("change", place);
    };
  }, [place]);

  return (
    <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-12 lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
      <div className="lg:col-span-7 lg:row-start-1">
        <Posting ref={docRef} result={result} activeId={activeId} onActive={onActive} />
      </div>

      <div className="lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
        <h3 className="label">The evidence</h3>
        <div ref={columnRef} className="relative mt-3">
          <ul
            aria-label="Evidence for each match, in the order it appears in the posting"
            className={layout ? "relative" : "space-y-3"}
            style={layout ? { height: layout.height } : undefined}
          >
            {notes.map(({ match }, i) => {
              const id = match.skill.id;
              const top = layout?.tops[id];
              return (
                <NoteCard
                  key={id}
                  ref={(el) => {
                    if (el) noteRefs.current.set(id, el);
                    else noteRefs.current.delete(id);
                  }}
                  match={match}
                  index={i}
                  top={top}
                  active={activeId === id}
                  onActive={onActive}
                />
              );
            })}
          </ul>
        </div>
      </div>

      {gaps && <div className="self-start lg:col-span-7 lg:row-start-2">{gaps}</div>}
    </div>
  );
}

function NoteCard({
  ref,
  match,
  index,
  top,
  active,
  onActive,
}: {
  ref: (el: HTMLLIElement | null) => void;
  match: SkillMatch<ClientSkill>;
  index: number;
  top: number | undefined;
  active: boolean;
  onActive: (id: string | null) => void;
}) {
  const { skill, hits } = match;
  const found = foundAs(hits);
  const studied = skill.depth === "study";
  const placed = top !== undefined;

  return (
    <li
      ref={ref}
      className={`note-in border-l-2 py-0.5 pl-4 transition-[border-color,background-color] duration-(--duration-fast) ${
        active
          ? "border-accent bg-surface"
          : studied
            ? "border-dotted border-accent"
            : "border-rule"
      } ${placed ? "absolute inset-x-0" : "relative"}`}
      style={{ "--i": index, ...(placed ? { top } : {}) } as React.CSSProperties}
      onMouseEnter={() => onActive(skill.id)}
      onMouseLeave={() => onActive(null)}
      onFocus={() => onActive(skill.id)}
      onBlur={() => onActive(null)}
    >
      {placed && (
        <span className="absolute top-[0.95rem] -left-10 h-px w-8 bg-accent" aria-hidden="true" />
      )}
      <p className="font-display text-lg leading-snug font-semibold tracking-tight">
        {skill.label}
      </p>
      <p className="mt-0.5 text-xs text-ink-muted">
        <span className={studied ? "" : "font-medium text-accent-ink"}>
          {depthLabel[skill.depth]}
        </span>
        <span aria-hidden="true"> · </span>
        <span className="sr-only">. </span>
        in the posting as {found.map((f) => `“${f}”`).join(", ")}
      </p>
      <ul className="mt-1 space-y-0.5 text-sm leading-snug">
        {skill.evidence.map((ev, i) => (
          <li key={i}>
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
          </li>
        ))}
      </ul>
    </li>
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
        className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper transition-[opacity,transform] duration-(--duration-fast) hover:opacity-90 active:scale-[0.98]"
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
        className="rounded-md border border-field px-4 py-2 text-sm font-medium text-ink no-underline transition-colors duration-(--duration-fast) hover:bg-surface"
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
