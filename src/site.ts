/**
 * Site chrome that isn't personal content. Name, links and bio live in
 * src/content/profile.json.
 */
export const site = {
  defaultDescription:
    "Mohammed Abid, cybersecurity and AI automation, based in Dubai. Paste a job description and check the evidence yourself.",
  nav: [
    { href: "/projects", label: "Projects" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ],
} as const;
