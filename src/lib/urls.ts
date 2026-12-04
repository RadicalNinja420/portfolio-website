/**
 * The site builds with `build.format: "file"`, so at build time a page's path
 * can end in ".html". Public URLs (and the sitemap) have no extension, so
 * canonical and Open Graph URLs are cleaned to match.
 */
export function cleanPath(pathname: string): string {
  const path = pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
  if (path === "" || path === "/") return "/";
  return path.replace(/\/$/, "");
}

/** Absolute, extension-free URL for a page, or undefined when no site URL is set. */
export function absoluteUrl(pathname: string, site: URL | undefined): string | undefined {
  return site ? new URL(cleanPath(pathname), site).href : undefined;
}
