import { describe, expect, it } from "vitest";
import { createMatcher } from "../src/lib/matcher";
import { buildMailtoHref, foundAs, formatSummary } from "../src/lib/summary";
import { loadContent } from "./helpers/load-content";

const { skills, knownTerms, sampleJobs } = loadContent();
const match = createMatcher({ skills, knownTerms });
const dotnet = sampleJobs.find((j) => j.id === "dotnet-developer");
if (!dotnet) throw new Error("missing sample");

describe("foundAs", () => {
  it("dedupes case-insensitively and keeps the posting's spelling", () => {
    const hits = [".NET", ".net", "ASP.NET Core", "ASP.NET\nCore"].map((text) => ({
      start: 0,
      end: 0,
      text,
    }));
    expect(foundAs(hits)).toEqual([".NET", "ASP.NET Core"]);
  });
});

describe("formatSummary", () => {
  const text = formatSummary(match(dotnet.text), {
    name: "Mohammed Abid",
    siteUrl: "https://example.test",
  });

  it("leads with the coverage line, not a percentage", () => {
    expect(text.split("\n").slice(0, 2)).toEqual([
      "Mohammed Abid: match against this job description",
      "7 of 11 recognised requirements matched.",
    ]);
    expect(text).not.toMatch(/%/);
  });

  it("lists matches with evidence and names the gaps", () => {
    expect(text).toContain("- C# (C#): Sole .NET developer at KSOFT FZ LLC in Dubai, 2017–2020.");
    expect(text).toContain("Not yet\n- Angular, Docker / containers, Microservices");
    expect(text).toContain("Checked in the browser at https://example.test");
  });

  it("does not copy the job description itself", () => {
    expect(text).not.toContain("line-of-business");
  });

  it("handles a posting with no recognised terms", () => {
    const t = formatSummary(match("A friendly team."), { name: "M" });
    expect(t).toContain("No specific requirements were recognised.");
  });
});

describe("buildMailtoHref", () => {
  it("prefills subject and body, encoded", () => {
    const href = buildMailtoHref("me@example.com", match(dotnet.text));
    expect(href.startsWith("mailto:me@example.com?subject=")).toBe(true);
    const url = new URL(href);
    expect(url.searchParams.get("subject")).toBe(
      "Role enquiry via your portfolio (7 of 11 recognised requirements matched)",
    );
    expect(url.searchParams.get("body")).toContain("Role:\r\nCompany:");
  });

  it("never puts the posting text in the link", () => {
    const href = buildMailtoHref("me@example.com", match(dotnet.text));
    expect(decodeURIComponent(href)).not.toContain("line-of-business");
  });
});
