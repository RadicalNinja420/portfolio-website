import type { Highlight } from "./matcher";

export interface Segment {
  start: number;
  text: string;
  highlight?: Highlight;
}

/**
 * Splits `text` into plain and highlighted runs for rendering.
 * `highlights` must be sorted and non-overlapping (the matcher guarantees it);
 * anything out of range or overlapping is skipped rather than trusted.
 */
export function segmentText(text: string, highlights: readonly Highlight[]): Segment[] {
  const segments: Segment[] = [];
  let cursor = 0;
  for (const h of highlights) {
    if (h.start < cursor || h.end > text.length || h.end <= h.start) continue;
    if (h.start > cursor) segments.push({ start: cursor, text: text.slice(cursor, h.start) });
    segments.push({ start: h.start, text: text.slice(h.start, h.end), highlight: h });
    cursor = h.end;
  }
  if (cursor < text.length) segments.push({ start: cursor, text: text.slice(cursor) });
  return segments;
}
