import { useState } from "react";
import type { ClientSkill, ClientTerm } from "../../lib/client-types";
import { depthLabel } from "../../lib/format";
import { coverageLine, messages, type MatchResult, type SkillMatch } from "../../lib/matcher";
import { foundAs } from "../../lib/summary";
import { Posting } from "./Posting";

type Result = MatchResult<ClientSkill, ClientTerm>;

interface ReportProps {
  result: Result;
  /** Built on demand: only when the visitor asks to copy. */
  summary: () => string;
  mailto: string;
}

export function Report({ result, summary, mailto }: ReportProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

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
    <section className="report-in mt-14 border-t border-rule pt-8" aria-labelledby="report-heading">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <p className="label">The match</p>
          <h2 id="report-heading" className="mt-2 text-2xl sm:text-3xl">
            {coverageLine(coverage)}
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            {coverage.matched} matched · {coverage.partial} studied · {coverage.gaps} not yet
          </p>
        </div>
        <Actions summary={summary} mailto={mailto} />
      </div>

      {result.truncated && <p className="mt-4 text-sm text-ink-muted">{messages.truncated}</p>}

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div className="order-last lg:order-first">
          <Posting result={result} activeId={activeId} />
        </div>

        <div className="space-y-12">
          {result.matched.length > 0 && (
            <Group title="Matched" count={result.matched.length}>
              {result.matched.map((m) => (
                <SkillRow key={m.skill.id} match={m} onActive={setActiveId} />
              ))}
            </Group>
          )}

          {result.partial.length > 0 && (
            <Group
              title="Studied"
              count={result.partial.length}
              intro="Learned on a course, not used in a project yet."
            >
              {result.partial.map((m) => (
                <SkillRow key={m.skill.id} match={m} onActive={setActiveId} />
              ))}
            </Group>
          )}

          {result.gaps.length > 0 && (
            <Group title="Not yet" count={result.gaps.length} intro={messages.gapsIntro}>
              <li className="py-4">
                <ul className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Gaps">
                  {result.gaps.map((g) => (
                    <li
                      key={g.term.id}
                      onMouseEnter={() => setActiveId(g.term.id)}
                      onMouseLeave={() => setActiveId(null)}
                      className="underline decoration-ink-muted decoration-dotted decoration-2 underline-offset-4"
                    >
                      {g.term.label}
                    </li>
                  ))}
                </ul>
              </li>
            </Group>
          )}
        </div>
      </div>
    </section>
  );
}

function Group({
  title,
  count,
  intro,
  children,
}: {
  title: string;
  count: number;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h3 className="flex items-baseline gap-3 text-xl">
        {title}
        <span className="font-sans text-sm font-normal text-ink-muted">{count}</span>
      </h3>
      {intro && <p className="mt-1 text-sm text-ink-muted">{intro}</p>}
      <ul className="mt-3 divide-y divide-rule border-y border-rule">{children}</ul>
    </div>
  );
}

function SkillRow({
  match,
  onActive,
}: {
  match: SkillMatch<ClientSkill>;
  onActive: (id: string | null) => void;
}) {
  const { skill, hits } = match;
  const found = foundAs(hits);
  return (
    <li
      className="grid gap-x-8 gap-y-2 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
      onMouseEnter={() => onActive(skill.id)}
      onMouseLeave={() => onActive(null)}
      onFocus={() => onActive(skill.id)}
      onBlur={() => onActive(null)}
    >
      <div>
        <p className="font-display text-lg leading-snug font-semibold tracking-tight">
          {skill.label}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          {depthLabel[skill.depth]}
          <span aria-hidden="true"> · </span>
          <span className="sr-only">. </span>
          In the posting as {found.map((f) => `“${f}”`).join(", ")}
        </p>
      </div>
      <ul className="space-y-2 text-sm">
        {skill.evidence.map((ev, i) => (
          <li key={i}>
            {ev.note}
            {ev.href && ev.source && (
              <>
                {" "}
                <a href={ev.href} className="whitespace-nowrap">
                  {ev.source}
                  <span aria-hidden="true"> →</span>
                </a>
              </>
            )}
          </li>
        ))}
      </ul>
    </li>
  );
}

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
        className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper transition-opacity duration-(--duration-fast) hover:opacity-90"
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
