/**
 * The job-description matcher. Everything happens in this component, in the
 * visitor's browser: no fetch, no storage, no analytics. The pasted text lives
 * only in React state and is gone when the tab closes.
 */
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ClientSkill, ClientTerm, MatcherProps } from "../../lib/client-types";
import { coverageLine, createMatcher, messages, type MatchResult } from "../../lib/matcher";
import { buildMailtoHref, formatSummary } from "../../lib/summary";
import { Report } from "./Report";

type Result = MatchResult<ClientSkill, ClientTerm>;

export default function JobMatcher(props: MatcherProps) {
  const { skills, knownTerms, samples, name, email, siteUrl } = props;
  const match = useMemo(() => createMatcher({ skills, knownTerms }), [skills, knownTerms]);

  const [text, setText] = useState("");
  const [sampleId, setSampleId] = useState<string | null>(null);
  // Keeps typing smooth on very long postings: matching runs on the deferred value.
  const deferredText = useDeferredValue(text);
  const result: Result = useMemo(() => match(deferredText), [match, deferredText]);

  const privacyId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // One short, polite announcement for screen readers when the result changes.
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (result.status === "ok") {
        setAnnouncement(
          `${coverageLine(result.coverage)}. ${result.partial.length} studied, ${result.gaps.length} not yet.`,
        );
      } else if (result.status === "no-terms") setAnnouncement(messages.noTerms);
      else setAnnouncement("");
    }, 600);
    return () => window.clearTimeout(t);
  }, [result]);

  const loadSample = (id: string) => {
    const sample = samples.find((s) => s.id === id);
    if (!sample) return;
    setText(sample.text);
    setSampleId(id);
  };

  const clear = () => {
    setText("");
    setSampleId(null);
    textareaRef.current?.focus();
  };

  const lineCount = text ? text.split("\n").length : 0;

  return (
    <div>
      <div className="pane transition-[border-color,box-shadow] duration-(--duration-base) focus-within:border-accent focus-within:shadow-[0_0_0_1px_var(--accent)]">
        <div className="pane-bar justify-between">
          <label htmlFor="job-description">
            <span className="sr-only">Job description to check: </span>
            job-description.txt
          </label>
          <span aria-hidden="true">
            {lineCount > 0 ? `${lineCount} ${lineCount === 1 ? "line" : "lines"}` : "empty"}
          </span>
        </div>
        <textarea
          ref={textareaRef}
          id="job-description"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setSampleId(null);
          }}
          aria-describedby={privacyId}
          placeholder="Paste the full job posting here."
          spellCheck={false}
          rows={8}
          className="block min-h-44 w-full resize-y rounded-b-[inherit] bg-transparent px-4 py-3.5 font-mono text-sm leading-relaxed text-ink placeholder:text-ink-muted focus-visible:outline-none sm:px-5"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <p id={privacyId} className="font-mono text-xs text-ink-muted">
          Checked right here in your browser. The text is never sent or saved.
        </p>
        {text && (
          <button
            type="button"
            onClick={clear}
            className="font-mono text-xs text-ink-muted underline decoration-1 underline-offset-4 hover:text-ink"
          >
            Clear
          </button>
        )}
      </div>

      <div
        className="mt-6 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Sample job descriptions"
      >
        <span className="mr-1 text-sm text-ink-muted">No posting to hand? Try a sample:</span>
        {samples.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => loadSample(s.id)}
            aria-pressed={sampleId === s.id}
            className="rounded-md border border-field px-3 py-1.5 font-mono text-xs text-ink transition-[background-color,border-color,transform] duration-(--duration-fast) hover:bg-surface active:scale-[0.98] aria-pressed:border-accent aria-pressed:bg-accent-wash"
          >
            {s.button.replace(/^Try an? /, "")}
          </button>
        ))}
      </div>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {result.status === "empty" ? (
        <HowItWorks />
      ) : (
        <Report
          key={sampleId ?? "custom"}
          result={result}
          summary={() => formatSummary(result, { name, siteUrl })}
          mailto={buildMailtoHref(email, result)}
        />
      )}
    </div>
  );
}

/** Before anything is pasted: the three kinds of line the diff will show. */
function HowItWorks() {
  const items = [
    [
      "+",
      "text-add",
      "Matched",
      "Skills I've used at work or built something with, each with evidence you can check.",
    ],
    ["~", "text-mod", "Studied", "Things I've learned on a course but not used in a project yet."],
    ["−", "text-del", "Not yet", "Requirements I recognise but don't have. Named, not hidden."],
  ] as const;
  return (
    <dl className="mt-10 grid gap-6 sm:grid-cols-3 sm:gap-8">
      {items.map(([mark, tone, term, desc]) => (
        <div key={term} className="border-t border-rule pt-4">
          <dt className="flex items-baseline gap-2 font-display text-lg font-semibold tracking-tight">
            <span className={`font-mono ${tone}`} aria-hidden="true">
              {mark}
            </span>
            {term}
          </dt>
          <dd className="mt-1 text-sm text-ink-muted">{desc}</dd>
        </div>
      ))}
    </dl>
  );
}
