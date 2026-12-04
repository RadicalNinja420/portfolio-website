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

  return (
    <div>
      <div className="rounded-lg border border-field bg-surface p-1.5 shadow-[0_6px_28px_-12px_rgb(26_25_23/0.18)] transition-[border-color,box-shadow] duration-(--duration-base) focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--accent-wash),0_6px_28px_-12px_rgb(26_25_23/0.18)]">
        <label htmlFor="job-description" className="sr-only">
          Job description to check
        </label>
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
          className="block min-h-44 w-full resize-y rounded-md bg-transparent px-3.5 py-3 text-base text-ink placeholder:text-ink-muted focus-visible:outline-offset-1 sm:px-4 sm:py-3.5"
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
            className="text-sm text-ink-muted underline decoration-1 underline-offset-4 hover:text-ink"
          >
            Clear
          </button>
        )}
      </div>

      <div
        className="mt-7 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Sample job descriptions"
      >
        <span className="mr-1 text-sm text-ink-muted">No posting to hand?</span>
        {samples.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => loadSample(s.id)}
            aria-pressed={sampleId === s.id}
            className="rounded-full border border-field px-4 py-1.5 text-sm text-ink transition-[background-color,border-color,transform] duration-(--duration-fast) hover:bg-surface active:scale-[0.98] aria-pressed:border-accent aria-pressed:bg-accent-wash"
          >
            {s.button}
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

function HowItWorks() {
  const items = [
    [
      "Matched",
      "Skills I've used at work or built something with, each with evidence you can check.",
    ],
    ["Studied", "Things I've learned on a course but not used in a project yet."],
    ["Not yet", "Requirements I recognise but don't have. Named, not hidden."],
  ] as const;
  return (
    <dl className="mt-14 grid gap-6 border-t border-rule pt-8 sm:grid-cols-3 sm:gap-8">
      {items.map(([term, desc]) => (
        <div key={term}>
          <dt className="font-display text-lg font-semibold tracking-tight">{term}</dt>
          <dd className="mt-1 text-sm text-ink-muted">{desc}</dd>
        </div>
      ))}
    </dl>
  );
}
