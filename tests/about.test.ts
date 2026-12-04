import { describe, expect, it } from "vitest";
import { byRecency, skillsBackedBy, sortCerts, sortEducation, sortRoles } from "../src/lib/about";

describe("byRecency", () => {
  it("puts the latest end date first, then the latest start", () => {
    const items = [
      { id: "a", start: "2017", end: "2020" },
      { id: "b", start: "2022", end: "2024" },
      { id: "c", start: "2022-01", end: "2024-12" },
      { id: "d", start: "2023", end: "present" },
      { id: "e", start: "2021", end: "2024" },
    ];
    expect([...items].sort(byRecency).map((i) => i.id)).toEqual(["d", "c", "b", "e", "a"]);
  });

  it("sorts entries without dates last", () => {
    const items = [{ id: "none" }, { id: "dated", end: "2020" }];
    expect([...items].sort(byRecency).map((i) => i.id)).toEqual(["dated", "none"]);
  });
});

describe("sortRoles and sortEducation", () => {
  it("sort by the data dates and leave the input alone", () => {
    const roles = [
      { id: "old", data: { start: "2017", end: "2020" } },
      { id: "new", data: { start: "2022", end: "2024" } },
    ];
    expect(sortRoles(roles).map((r) => r.id)).toEqual(["new", "old"]);
    expect(roles.map((r) => r.id)).toEqual(["old", "new"]);
    expect(
      sortEducation([
        { id: "x", data: { end: "2020" } },
        { id: "y", data: { end: "2025-09" } },
      ]).map((e) => e.id),
    ).toEqual(["y", "x"]);
  });
});

describe("skillsBackedBy", () => {
  const skills = [
    { id: "csharp", label: "C#", draft: false, evidence: [{ roleId: "ksoft", note: "n" }] },
    { id: "java", label: "Java", draft: true, evidence: [{ roleId: "ksoft", note: "n" }] },
    {
      id: "python",
      label: "Python",
      draft: false,
      evidence: [
        { projectId: "soc2", note: "n" },
        { certId: "soc", note: "n" },
      ],
    },
  ];

  it("lists published skills that cite the entry", () => {
    expect(skillsBackedBy(skills, "roleId", "ksoft")).toEqual(["C#"]);
    expect(skillsBackedBy(skills, "certId", "soc")).toEqual(["Python"]);
  });

  it("matches on the right kind of id only", () => {
    expect(skillsBackedBy(skills, "roleId", "soc")).toEqual([]);
  });
});

describe("sortCerts", () => {
  it("puts in-progress first, then newest dated, then the rest by name", () => {
    const c = (
      id: string,
      data: { name: string; status: "completed" | "in-progress"; date?: string },
    ) => ({ id, data });
    const sorted = sortCerts([
      c("b", { name: "B course", status: "completed" }),
      c("old", { name: "Old cert", status: "completed", date: "2020" }),
      c("now", { name: "Current", status: "in-progress" }),
      c("a", { name: "A course", status: "completed" }),
      c("new", { name: "New cert", status: "completed", date: "2024-12" }),
    ]);
    expect(sorted.map((x) => x.id)).toEqual(["now", "new", "old", "a", "b"]);
  });
});
