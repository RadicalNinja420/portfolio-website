import { describe, expect, it } from "vitest";
import {
  MAX_CHARS,
  aliasSource,
  coverageLine,
  createMatcher,
  messages,
  normalizeText,
  resolveOverlaps,
  type MatchResult,
} from "../src/lib/matcher";
import type { KnownTerm, Skill } from "../src/lib/schemas";
import { loadContent } from "./helpers/load-content";

// ---------- Fixtures: small, hand-written data for unit behaviour ----------

function skill(id: string, aliases: string[], extra: Partial<Skill> = {}): Skill {
  return {
    id,
    label: id,
    aliases,
    exactCase: [],
    category: "development",
    depth: "work",
    evidence: [{ note: `${id} evidence` }],
    draft: false,
    todo: [],
    ...extra,
  };
}

function term(id: string, aliases: string[], extra: Partial<KnownTerm> = {}): KnownTerm {
  return { id, label: id, aliases, exactCase: [], category: "development", ...extra };
}

const fixture = createMatcher({
  skills: [
    skill("csharp", ["c#", "csharp"]),
    skill("dotnet", [".net", "asp.net", "asp.net core"]),
    skill("java", ["java"]),
    skill("javascript", ["javascript"]),
    skill("node", ["node.js"]),
    skill("cicd", ["ci/cd"]),
    skill("cpp", ["c++"]),
    skill("soc2", ["soc 2"]),
    skill("llm", ["llm"], { category: "ai", depth: "project" }),
    skill("react", ["react.js"], { exactCase: ["React"] }),
    skill("rest", ["rest api"], { exactCase: ["REST"] }),
    skill("ir", ["incident response"], { depth: "study" }),
    skill("siem", ["siem"], { draft: true, evidence: [{ note: "TODO" }] }),
  ],
  knownTerms: [
    term("kubernetes", ["kubernetes", "k8s"]),
    term("react-native", ["react native"]),
    term("security-plus", ["security+"]),
    term("splunk", ["splunk"]),
  ],
});

const ids = (r: MatchResult) => ({
  matched: r.matched.map((m) => m.skill.id),
  partial: r.partial.map((m) => m.skill.id),
  gaps: r.gaps.map((g) => g.term.id),
});

// ---------- Alias matching ----------

describe("alias matching", () => {
  it("is case-insensitive", () => {
    expect(ids(fixture("We use KUBERNETES and Java")).matched).toEqual(["java"]);
    expect(ids(fixture("We use KUBERNETES and Java")).gaps).toEqual(["kubernetes"]);
  });

  it("finds any alias of a skill", () => {
    expect(ids(fixture("Experience with K8s")).gaps).toEqual(["kubernetes"]);
    expect(ids(fixture("csharp developer")).matched).toEqual(["csharp"]);
  });

  it("matches multi-word aliases across line breaks, extra spaces and hyphens", () => {
    for (const text of ["SOC 2", "SOC  2", "SOC\n2", "SOC-2", "SOC\u00a02"]) {
      expect(ids(fixture(text)).matched, JSON.stringify(text)).toEqual(["soc2"]);
    }
  });

  it("accepts a plural s on aliases ending in a letter", () => {
    expect(ids(fixture("Building with LLMs")).matched).toEqual(["llm"]);
  });

  it("respects exact-case aliases", () => {
    expect(ids(fixture("React front end")).matched).toEqual(["react"]);
    expect(ids(fixture("You must react quickly to incidents")).matched).toEqual([]);
    expect(ids(fixture("REST and GraphQL")).matched).toEqual(["rest"]);
    expect(ids(fixture("the rest of the team")).matched).toEqual([]);
  });

  it("records positions that point at the original text", () => {
    const text = "Must know C# and .NET.";
    const r = fixture(text);
    for (const h of r.highlights) expect(text.slice(h.start, h.end)).toBe(h.text);
    expect(r.highlights.map((h) => h.text)).toEqual(["C#", ".NET"]);
  });
});

// ---------- Symbols ----------

describe("symbols", () => {
  it("matches C#, .NET, Node.js, CI/CD, C++ and Security+", () => {
    const r = fixture("C#, .NET, Node.js, CI/CD, C++ and CompTIA Security+.");
    expect(ids(r).matched).toEqual(["csharp", "dotnet", "node", "cicd", "cpp"]);
    expect(ids(r).gaps).toEqual(["security-plus"]);
  });

  it("matches .NET at the start of the text and after punctuation", () => {
    expect(ids(fixture(".NET developer")).matched).toEqual(["dotnet"]);
    expect(ids(fixture("(.NET)")).matched).toEqual(["dotnet"]);
  });

  it("treats C♯ (music sharp sign) as C#", () => {
    expect(ids(fixture("C♯ developer")).matched).toEqual(["csharp"]);
  });

  it("prefers the longer alias: ASP.NET Core is one hit, not three", () => {
    const r = fixture("ASP.NET Core");
    expect(r.highlights).toHaveLength(1);
    expect(r.highlights[0]?.text).toBe("ASP.NET Core");
  });
});

// ---------- Word boundaries ----------

describe("word boundaries", () => {
  it('"java" does not match inside "javascript"', () => {
    expect(ids(fixture("Strong JavaScript skills")).matched).toEqual(["javascript"]);
  });

  it('"java" does not match "javascript" even when no JavaScript skill exists', () => {
    const javaOnly = createMatcher({ skills: [skill("java", ["java"])], knownTerms: [] });
    expect(javaOnly("JavaScript, javascripting").status).toBe("no-terms");
    expect(javaOnly("Java").status).toBe("ok");
  });

  it('"c" style aliases are not followed by + or #', () => {
    const cOnly = createMatcher({ skills: [skill("c", ["c"])], knownTerms: [] });
    expect(cOnly("C++ and C#").status).toBe("no-terms");
    expect(cOnly("C, Rust").status).toBe("ok");
  });

  it('"java" still matches next to punctuation', () => {
    expect(ids(fixture("Java, Python")).matched).toEqual(["java"]);
    expect(ids(fixture("Java-based services")).matched).toEqual(["java"]);
    expect(ids(fixture("(Java)")).matched).toEqual(["java"]);
  });

  it("does not match inside longer words", () => {
    expect(ids(fixture("splunked kubernetesish ajava")).matched).toEqual([]);
    expect(ids(fixture("splunked kubernetesish ajava")).gaps).toEqual([]);
  });

  it('"c#" and "c++" do not swallow each other', () => {
    expect(ids(fixture("C++")).matched).toEqual(["cpp"]);
    expect(ids(fixture("C#")).matched).toEqual(["csharp"]);
  });
});

// ---------- Duplicates and overlaps ----------

describe("duplicates and overlaps", () => {
  it("lists a skill once however often it appears, keeping every hit", () => {
    const r = fixture("Java. More Java. JAVA again.");
    expect(r.matched).toHaveLength(1);
    expect(r.matched[0]?.hits.map((h) => h.text)).toEqual(["Java", "Java", "JAVA"]);
    expect(r.coverage.recognised).toBe(1);
  });

  it("merges different aliases of one skill", () => {
    const r = fixture("C# (csharp)");
    expect(r.matched).toHaveLength(1);
    expect(r.matched[0]?.hits).toHaveLength(2);
  });

  it("lets the longest overlapping hit win across skills and terms", () => {
    const r = fixture("React Native apps");
    expect(ids(r).matched).toEqual([]);
    expect(ids(r).gaps).toEqual(["react-native"]);
  });

  it("orders results by first appearance", () => {
    expect(ids(fixture("Java then C# then .NET")).matched).toEqual(["java", "csharp", "dotnet"]);
  });

  it("resolveOverlaps keeps non-overlapping hits and sorts them", () => {
    const e = (priority: number) => ({ priority });
    const kept = resolveOverlaps([
      { start: 10, end: 14, text: "", entry: e(0) },
      { start: 0, end: 3, text: "", entry: e(0) },
      { start: 0, end: 7, text: "", entry: e(1) },
    ]);
    expect(kept.map((k) => [k.start, k.end])).toEqual([
      [0, 7],
      [10, 14],
    ]);
  });
});

// ---------- Depth, gaps and drafts ----------

describe("result groups", () => {
  it("puts study-only skills in partial", () => {
    const r = fixture("Incident response and Java");
    expect(ids(r)).toEqual({ matched: ["java"], partial: ["ir"], gaps: [] });
  });

  it("names known terms that aren't claimed as gaps", () => {
    const r = fixture("Splunk, Kubernetes and Java");
    expect(ids(r).gaps).toEqual(["splunk", "kubernetes"]);
    expect(r.highlights.filter((h) => h.kind === "gap").map((h) => h.text)).toEqual([
      "Splunk",
      "Kubernetes",
    ]);
  });

  it("ignores draft skills entirely: not a match, not a gap", () => {
    const r = fixture("SIEM experience required");
    expect(ids(r)).toEqual({ matched: [], partial: [], gaps: [] });
    expect(r.highlights).toEqual([]);
    expect(r.status).toBe("no-terms");
  });

  it("counts coverage without a percentage", () => {
    const r = fixture("Java, C#, incident response, Splunk");
    expect(r.coverage).toEqual({ matched: 2, partial: 1, gaps: 1, recognised: 4 });
    expect(coverageLine(r.coverage)).toBe("2 of 4 recognised requirements matched");
    expect(coverageLine({ matched: 1, partial: 0, gaps: 0, recognised: 1 })).toBe(
      "1 of 1 recognised requirement matched",
    );
  });
});

// ---------- Empty, no-match and long input ----------

describe("edge cases", () => {
  it("handles empty and whitespace-only input", () => {
    for (const text of ["", "   ", "\n\t\n"]) {
      const r = fixture(text);
      expect(r.status).toBe("empty");
      expect(r.coverage.recognised).toBe(0);
    }
  });

  it("reports text with no recognised terms", () => {
    const r = fixture("We are a friendly team looking for a motivated person.");
    expect(r.status).toBe("no-terms");
    expect(messages.noTerms).toBe(
      "I couldn't spot specific requirements. Try pasting the full posting.",
    );
  });

  it(`caps input at ${MAX_CHARS} characters and says so`, () => {
    const long = `${"x ".repeat(MAX_CHARS / 2)} Java`;
    const r = fixture(long);
    expect(r.truncated).toBe(true);
    expect(r.originalLength).toBe(long.length);
    expect(r.text).toHaveLength(MAX_CHARS);
    expect(ids(r).matched).toEqual([]); // "Java" was past the cap
    expect(messages.truncated).toContain("20,000");
  });

  it("does not truncate input at exactly the cap", () => {
    const r = fixture("Java ".padEnd(MAX_CHARS, " "));
    expect(r.truncated).toBe(false);
    expect(ids(r).matched).toEqual(["java"]);
  });

  it("handles regex-special characters in the text", () => {
    expect(() => fixture("(((( [[ ** ++ ?? $$ ^^ \\\\")).not.toThrow();
  });
});

describe("normalizeText", () => {
  it("keeps the same length so positions stay valid", () => {
    const s = "C♯\u00a0and\u2011.NET";
    expect(normalizeText(s)).toBe("C# and-.NET");
    expect(normalizeText(s)).toHaveLength(s.length);
  });
});

describe("aliasSource", () => {
  it("escapes regex characters in aliases", () => {
    expect(new RegExp(aliasSource("c++"), "iu").test("c++")).toBe(true);
    expect(new RegExp(aliasSource("c++"), "iu").test("cc")).toBe(false);
    expect(new RegExp(aliasSource(".net"), "iu").test("xnet")).toBe(false);
  });
});

// ---------- The real content and the three sample jobs ----------

describe("sample job descriptions (real content)", () => {
  const { skills, knownTerms, sampleJobs } = loadContent();
  const match = createMatcher({ skills, knownTerms });
  const sample = (id: string) => {
    const job = sampleJobs.find((j) => j.id === id);
    if (!job) throw new Error(`no sample job "${id}"`);
    return match(job.text);
  };
  const draftIds = new Set(skills.filter((s) => s.draft).map((s) => s.id));

  it("has the three samples", () => {
    expect(sampleJobs.map((j) => j.id)).toEqual([
      "soc-analyst",
      "automation-engineer",
      "dotnet-developer",
    ]);
  });

  it("SOC Analyst: security matches, incident response studied, SIEM vendors as gaps", () => {
    const r = sample("soc-analyst");
    expect(ids(r)).toEqual({
      matched: [
        "alert-triage",
        "phishing-analysis",
        "email-authentication",
        "mitre-attack",
        "security-automation",
        "python",
        "iso-27001",
        "teaching",
      ],
      partial: ["incident-response"],
      gaps: [
        "splunk",
        "microsoft-sentinel",
        "kql",
        "edr",
        "crowdstrike",
        "threat-intelligence",
        "nist-csf",
        "uae-ia",
        "security-plus",
        "cysa-plus",
        "ceh",
      ],
    });
  });

  it("n8n / Automation: LLM and API matches, n8n and its stack as gaps", () => {
    const r = sample("automation-engineer");
    expect(ids(r)).toEqual({
      matched: [
        "security-automation",
        "rest-apis",
        "llm-apps",
        "ollama",
        "javascript-typescript",
        "python",
      ],
      partial: [],
      gaps: ["n8n", "zapier", "make-com", "openai-api", "postgresql", "docker", "rag"],
    });
  });

  it(".NET Developer: strong work-level match, a few gaps", () => {
    const r = sample("dotnet-developer");
    expect(ids(r)).toEqual({
      matched: [
        "dotnet",
        "csharp",
        "rest-apis",
        "react",
        "sql",
        "javascript-typescript",
        "html-css",
      ],
      partial: [],
      gaps: ["angular", "docker", "microservices", "appsec"],
    });
    const depths = r.matched.map((m) => m.skill.depth);
    expect(depths.filter((d) => d === "work").length).toBeGreaterThanOrEqual(3);
  });

  it.each(["soc-analyst", "automation-engineer", "dotnet-developer"])(
    "%s: never shows a draft skill, and every match has evidence",
    (id) => {
      const r = sample(id);
      const shown = [...r.matched, ...r.partial].map((m) => m.skill);
      expect(shown.filter((s) => draftIds.has(s.id))).toEqual([]);
      for (const s of shown) expect(s.evidence.length).toBeGreaterThan(0);
      expect(r.highlights.every((h) => !draftIds.has(h.id))).toBe(true);
    },
  );

  it("runs fast enough to feel instant on a full-length posting", () => {
    const job = sampleJobs[0];
    if (!job) throw new Error("no samples");
    const big = job.text.repeat(Math.ceil(MAX_CHARS / job.text.length)).slice(0, MAX_CHARS);
    const t0 = performance.now();
    match(big);
    expect(performance.now() - t0).toBeLessThan(500);
  });
});
