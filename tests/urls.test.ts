import { describe, expect, it } from "vitest";
import { absoluteUrl, cleanPath } from "../src/lib/urls";

describe("cleanPath", () => {
  it("drops .html and index.html", () => {
    expect(cleanPath("/index.html")).toBe("/");
    expect(cleanPath("/about.html")).toBe("/about");
    expect(cleanPath("/projects/friday.html")).toBe("/projects/friday");
    expect(cleanPath("/projects/index.html")).toBe("/projects");
  });

  it("leaves clean paths alone and drops a trailing slash", () => {
    expect(cleanPath("/")).toBe("/");
    expect(cleanPath("")).toBe("/");
    expect(cleanPath("/about")).toBe("/about");
    expect(cleanPath("/projects/")).toBe("/projects");
  });
});

describe("absoluteUrl", () => {
  it("joins a clean path to the site", () => {
    const site = new URL("https://example.dev");
    expect(absoluteUrl("/about.html", site)).toBe("https://example.dev/about");
    expect(absoluteUrl("/index.html", site)).toBe("https://example.dev/");
    expect(absoluteUrl("/og.png", site)).toBe("https://example.dev/og.png");
  });

  it("returns undefined without a site URL", () => {
    expect(absoluteUrl("/about", undefined)).toBeUndefined();
  });
});
