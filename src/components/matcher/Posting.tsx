import { useMemo } from "react";
import type { ClientSkill, ClientTerm } from "../../lib/client-types";
import { segmentText } from "../../lib/highlight";
import type { MatchKind, MatchResult } from "../../lib/matcher";

const markClass: Record<MatchKind, string> = {
  matched: "rounded-sm bg-accent-wash px-0.5 text-ink",
  partial: "rounded-sm bg-accent-wash/45 px-0.5 text-ink",
  gap: "bg-transparent text-ink underline decoration-ink-muted decoration-dotted decoration-2 underline-offset-[3px]",
};

const kindLabel: Record<MatchKind, string> = {
  matched: "matched",
  partial: "studied",
  gap: "not yet",
};

/** The posting shown back, with matches highlighted and gaps underlined. */
export function Posting({
  result,
  activeId,
}: {
  result: MatchResult<ClientSkill, ClientTerm>;
  activeId: string | null;
}) {
  const segments = useMemo(
    () => segmentText(result.text, result.highlights),
    [result.text, result.highlights],
  );

  return (
    <div className="lg:sticky lg:top-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h3 className="label">Your posting</h3>
        <ul className="flex gap-4 text-xs text-ink-muted" aria-label="Key">
          <li>
            <mark className={markClass.matched}>Matched</mark>
          </li>
          <li>
            <mark className={markClass.partial}>Studied</mark>
          </li>
          <li>
            <mark className={markClass.gap}>Not yet</mark>
          </li>
        </ul>
      </div>
      <div
        className="mt-3 max-h-[70vh] overflow-y-auto rounded-lg bg-surface px-5 py-4 text-sm leading-relaxed break-words whitespace-pre-wrap"
        tabIndex={0}
        role="region"
        aria-label="Your posting, with matches highlighted"
      >
        {segments.map((seg) =>
          seg.highlight ? (
            <mark
              key={seg.start}
              data-kind={seg.highlight.kind}
              className={`${markClass[seg.highlight.kind]} box-decoration-clone transition-shadow duration-(--duration-fast) ${
                activeId === seg.highlight.id ? "shadow-[0_0_0_2px_var(--accent)]" : ""
              }`}
            >
              {seg.text}
              <span className="sr-only"> ({kindLabel[seg.highlight.kind]})</span>
            </mark>
          ) : (
            <span key={seg.start}>{seg.text}</span>
          ),
        )}
      </div>
    </div>
  );
}
