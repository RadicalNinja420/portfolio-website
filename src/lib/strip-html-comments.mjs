/**
 * Sätteri (Astro's Markdown processor) plugin that removes HTML comments
 * before rendering, so notes like `<!-- TODO: ... -->` in project write-ups
 * never reach the built pages, not even the page source.
 *
 * @type {import("satteri").MdastPluginDefinition}
 */
export const stripHtmlComments = {
  name: "strip-html-comments",
  html(node, ctx) {
    if (/^\s*<!--[\s\S]*-->\s*$/.test(String(node.value))) ctx.removeNode(node);
  },
};
