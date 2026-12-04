import { forwardRef, useMemo } from "react";
import type { ClientSkill, ClientTerm } from "../../lib/client-types";
import { segmentText } from "../../lib/highlight";
import type { MatchKind, MatchResult } from "../../lib/matcher";

const kindClass: Record<MatchKind, string> = {
  matched: "ann ann-matched",
  partial: "ann ann-partial",
  gap: "ann ann-gap",
};

const kindLabel: Record<MatchKind, string> = {
  matched: "matched",
  partial: "studied",
  gap: "not yet",
};

interface PostingProps {
  result: MatchResult<ClientSkill, ClientTerm>;
  activeId: string | null;
  onActive: (id: string | null) => void;
}

/**
 * The posting set as a document: matches get a highlighter, studied terms a
 * dotted underline, gaps a dashed one. Each mark carries its skill/term id so
 * the margin notes can line up with it.
 */
export const Posting = forwardRef<HTMLDivElement, PostingProps>(function Posting(
  { result, activeId, onActive },
  ref,
) {
  const segments = useMemo(
    () => segmentText(result.text, result.highlights),
    [result.text, result.highlights],
  );

  // Order in which matched phrases sweep in.
  let order = 0;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h3 className="label">Your posting</h3>
        <ul className="flex gap-4 text-xs text-ink-muted" aria-label="Key">
          <li>
            <span className={kindClass.matched}>Matched</span>
          </li>
          <li>
            <span className={kindClass.partial}>Studied</span>
          </li>
          <li>
            <span className={kindClass.gap}>Not yet</span>
          </li>
        </ul>
      </div>
      <div
        ref={ref}
        className="mt-3 rounded-lg border border-rule bg-surface px-5 py-5 text-[0.9375rem] leading-[1.85] break-words whitespace-pre-wrap shadow-[0_10px_40px_-24px_rgb(26_25_23/0.25)] sm:px-7 sm:py-6"
        onMouseOver={(e) => {
          const mark = (e.target as HTMLElement).closest<HTMLElement>("[data-id]");
          onActive(mark?.dataset.id ?? null);
        }}
        onMouseLeave={() => onActive(null)}
      >
        {segments.map((seg) => {
          if (!seg.highlight) return <span key={seg.start}>{seg.text}</span>;
          const { kind, id } = seg.highlight;
          const i = kind === "matched" ? Math.min(order++, 24) : 0;
          return (
            <mark
              key={seg.start}
              data-id={id}
              data-kind={kind}
              data-active={activeId === id ? "" : undefined}
              className={kindClass[kind]}
              style={{ "--i": i } as React.CSSProperties}
            >
              {seg.text}
              <span className="sr-only"> ({kindLabel[kind]})</span>
            </mark>
          );
        })}
      </div>
    </div>
  );
});
