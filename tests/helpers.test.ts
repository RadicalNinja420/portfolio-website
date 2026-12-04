import { describe, expect, it } from "vitest";
import { formatPeriod, formatYearMonth } from "../src/lib/format";
import { segmentText } from "../src/lib/highlight";
import { createMatcher, type Highlight } from "../src/lib/matcher";
import { loadContent } from "./helpers/load-content";

const h = (start: number, end: number, text: string): Highlight => ({
  start,
  end,
  text,
  kind: "matched",
  id: "x",
});

describe("segmentText", () => {
  it("splits text into plain and highlighted runs that rebuild the original", () => {
    const text = "Use C# and .NET daily";
    const segs = segmentText(text, [h(4, 6, "C#"), h(11, 15, ".NET")]);
    expect(segs.map((s) => [s.text, Boolean(s.highlight)])).toEqual([
      ["Use ", false],
      ["C#", true],
      [" and ", false],
      [".NET", true],
      [" daily", false],
    ]);
    expect(segs.map((s) => s.text).join("")).toBe(text);
  });

  it("handles highlights at the very start and end", () => {
    const segs = segmentText("C# .NET", [h(0, 2, "C#"), h(3, 7, ".NET")]);
    expect(segs.map((s) => s.text)).toEqual(["C#", " ", ".NET"]);
  });

  it("skips overlapping or out-of-range highlights instead of breaking", () => {
    const segs = segmentText("abcdef", [h(0, 3, "abc"), h(2, 4, "cd"), h(5, 99, "f")]);
    expect(segs.map((s) => s.text).join("")).toBe("abcdef");
    expect(segs.filter((s) => s.highlight)).toHaveLength(1);
  });

  it("round-trips every sample job through the real matcher", () => {
    const { skills, knownTerms, sampleJobs } = loadContent();
    const match = createMatcher({ skills, knownTerms });
    for (const job of sampleJobs) {
      const r = match(job.text);
      const segs = segmentText(r.text, r.highlights);
      expect(segs.map((s) => s.text).join("")).toBe(job.text);
      expect(segs.filter((s) => s.highlight)).toHaveLength(r.highlights.length);
    }
  });
});

describe("formatPeriod", () => {
  it.each([
    ["2017", "2020", "2017–2020"],
    ["2022-01", "2024-12", "Jan 2022 – Dec 2024"],
    ["2022", "present", "2022 – Present"],
    [undefined, "2025-09", "Sep 2025"],
    ["2024", "2024", "2024"],
  ])("%s to %s → %s", (start, end, expected) => {
    expect(formatPeriod(start, end)).toBe(expected);
  });

  it("formats single values", () => {
    expect(formatYearMonth("2024-12")).toBe("Dec 2024");
    expect(formatYearMonth("present")).toBe("Present");
  });
});
