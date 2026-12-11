/**
 * Site chrome that isn't personal content. Name, links and bio live in
 * src/content/profile.json.
 */
export const site = {
  defaultDescription:
    "Mohammed Abid, cybersecurity and AI automation, based in Dubai. Paste a job description and check the evidence yourself.",
  /** Shown as file tabs: `file` is the link text, `ext` a muted suffix on wider screens. */
  nav: [
    { href: "/", label: "Home", file: "home", ext: ".tsx" },
    { href: "/projects", label: "Projects", file: "projects", ext: "/" },
    { href: "/about", label: "About", file: "about", ext: ".md" },
    { href: "/contact", label: "Contact", file: "contact", ext: ".md" },
  ],
} as const;
