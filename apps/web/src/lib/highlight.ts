/**
 * Marks a set's expressions and grammar point where they appear in its dialogue or article.
 * Pure: works on plain text (for React) and on the furigana HTML (ruby), where only the base text is
 * marked, never the readings.
 */

export type MarkKind = "expr" | "grammar";
export type MarkRule = { kind: MarkKind; forms: string[]; title: string };
export type Mark = { start: number; end: number; kind: MarkKind; title: string };

const NOT_JA = /[^぀-ヿ㐀-鿿々ー]/g;
const DICT_END = "うくぐすつぬぶむるい";

/**
 * The forms to look for: each alternative and each part around 〜, without polite endings, and the stem
 * of a dictionary form so that conjugated forms match (預ける → 預け, 予約している → 予約してい).
 */
export function formsOf(...texts: (string | null | undefined)[]): string[] {
  const out = new Set<string>();
  for (const text of texts) {
    for (const alt of (text ?? "").split(/[・／/、,()（）]/)) {
      for (const part of alt.split(/[〜～~+＋\s]/)) {
        const w = part.replace(NOT_JA, "");
        if (w.length < 2) continue;
        out.add(w);
        const base = w.replace(/(ますか|ですか|ます|です)$/, "");
        if (base.length >= 2) out.add(base);
        if (base.length >= 3 && DICT_END.includes(base.at(-1)!)) out.add(base.slice(0, -1));
      }
    }
  }
  return [...out];
}

/** Where the rules match in a text: longest first, expressions before grammar, never overlapping. */
export function findMarks(text: string, rules: MarkRule[]): Mark[] {
  const found: (Mark & { rank: number })[] = [];
  for (const r of rules)
    for (const f of r.forms)
      for (let at = text.indexOf(f); at >= 0; at = text.indexOf(f, at + 1))
        found.push({ start: at, end: at + f.length, kind: r.kind, title: r.title, rank: r.kind === "expr" ? 0 : 1 });
  found.sort((a, b) => b.end - b.start - (a.end - a.start) || a.rank - b.rank || a.start - b.start);
  const taken: Mark[] = [];
  for (const m of found)
    if (!taken.some((t) => m.start < t.end && t.start < m.end)) taken.push({ start: m.start, end: m.end, kind: m.kind, title: m.title });
  return taken.sort((a, b) => a.start - b.start);
}

/** Plain text in pieces, each marked or not. */
export function markText(text: string, rules: MarkRule[]): { text: string; mark?: Mark }[] {
  const out: { text: string; mark?: Mark }[] = [];
  let at = 0;
  for (const m of findMarks(text, rules)) {
    if (m.start > at) out.push({ text: text.slice(at, m.start) });
    out.push({ text: text.slice(m.start, m.end), mark: m });
    at = m.end;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

const ENTITY: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/**
 * The same marks in furigana HTML: the base text (outside <rt> and <rp>) is searched, and each marked
 * stretch is wrapped in <mark>, closed before every tag and opened again after it.
 */
export function markHtml(html: string, rules: MarkRule[], className: (kind: MarkKind) => string): string {
  const tokens = html.split(/(<[^>]*>)/);
  // The base text, one unit per character or entity, with where each unit came from.
  type Unit = { token: number; raw: string };
  const units: Unit[] = [];
  let hidden = 0;
  tokens.forEach((t, i) => {
    if (t.startsWith("<")) {
      if (/^<(rt|rp)\b/i.test(t)) hidden++;
      else if (/^<\/(rt|rp)>/i.test(t)) hidden = Math.max(0, hidden - 1);
      return;
    }
    if (hidden) return;
    for (const raw of t.match(/&[#\w]+;|[\s\S]/gu) ?? []) units.push({ token: i, raw });
  });
  const base = units.map((u) => ENTITY[u.raw] ?? (u.raw.startsWith("&") ? "?" : u.raw)).join("");
  const marks = findMarks(base, rules);
  if (!marks.length) return html;
  const markAt = new Array<Mark | undefined>(units.length);
  for (const m of marks) for (let k = m.start; k < m.end; k++) markAt[k] = m;

  let out = "";
  let u = 0;
  let open: Mark | undefined;
  const close = () => {
    if (open) out += "</mark>";
    open = undefined;
  };
  tokens.forEach((t, i) => {
    if (t.startsWith("<")) {
      close();
      out += t;
      return;
    }
    if (!units.length || u >= units.length || units[u].token !== i) {
      out += t; // text inside <rt>/<rp>
      return;
    }
    while (u < units.length && units[u].token === i) {
      const m = markAt[u];
      if (m !== open) {
        close();
        if (m) out += `<mark class="${className(m.kind)}" title="${escapeAttr(m.title)}">`;
        open = m;
      }
      out += units[u].raw;
      u++;
    }
  });
  close();
  return out;
}
