/** Keeps only furigana markup (<p>, <ruby>, <rt>, <rp>, <br>) without attributes; escapes everything else. */
const ALLOWED = new Set(["p", "ruby", "rt", "rp", "br"]);

export function sanitizeFurigana(html: string): string {
  return html.replace(/<\/?([a-zA-Z0-9]+)[^>]*>|<|>/g, (match, tag?: string) => {
    if (!tag) return match === "<" ? "&lt;" : "&gt;";
    const name = tag.toLowerCase();
    if (!ALLOWED.has(name)) return "";
    return match.startsWith("</") ? `</${name}>` : `<${name}>`;
  });
}
