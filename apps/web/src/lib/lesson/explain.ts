/**
 * What a place explains, as far as it can be read at one of its lessons. The explanations (a point's short and full
 * ones, a word's note) are written for the whole place, and name words that a place taught by the rules of ./rules.ts
 * may bring only some lessons later (百円 under 円): such a sentence is held back until its words are taught. Pure.
 */
import type { BuiltPlace } from "@/lib/syllabus/content";
import { taughtBy } from "./rules";

type Word = BuiltPlace["words"][number];
type Point = BuiltPlace["grammar"][number];

/** A word as it stands in a text: a counter without its 〜, a verb without its ending (食べる: 食べます). */
const inText = (w: Pick<Word, "label" | "pos">) => {
  const label = w.label.replace(/[〜～]/g, "");
  return w.pos?.startsWith("verb") && label.length > 1 ? label.slice(0, -1) : label;
};

/** The same word in kana, where that is long enough not to be found inside others by chance (きらい, not ほん). */
const inKana = (w: Pick<Word, "label" | "reading">) => (w.reading && w.reading !== w.label && w.reading.length > 2 ? [w.reading.replace(/[〜～]/g, "")] : []);

/** Whether a text names one of the words `later`. Words known already are read first, the longest before the others:
 * the 本 of 日本語 is not 〜本. */
export function names(text: string, later: readonly string[], known: readonly string[]): boolean {
  const late = new Set(later);
  const all = [...new Set([...later, ...known])].filter(Boolean).sort((a, b) => b.length - a.length);
  for (let i = 0; i < text.length; ) {
    const hit = all.find((x) => text.startsWith(x, i));
    if (hit && late.has(hit)) return true;
    i += hit?.length ?? 1;
  }
  return false;
}

/** The sentences of an explanation, without its words on which lesson comes next: they were written for two lessons. */
const sentencesOf = (text: string) =>
  text
    .replace(/\s*\([^()]*\bnext lesson\b[^()]*\)/gi, "")
    .split(/(?<=[.?!])\s+/)
    .map((s) => s.replace(/^(?:in the )?next lesson[:,]?\s+(.)/i, (_, c: string) => c.toUpperCase()))
    .filter((s) => s && !/\bnext lesson\b/i.test(s));

/** The verbs a list of words takes. */
const MANY = "count|are|mean|come|go|stand|always";

/** A text without the words `later` in its lists, with what stands beside them: “一つ, 二つ, 三つ” is “一つ”, and
 * “好きです／嫌いです” is “好きです”. */
const unlisted = (text: string, later: readonly string[]) => {
  if (!later.length) return text;
  const word = `(?:${[...later].sort((a, b) => b.length - a.length).join("|")})`;
  return text
    .replace(new RegExp(`, (?:and )?${word} (?:is|asks) (?:"[^"]*"|[^,.:"]+)(?: \\([^()]*\\))?(?:: [^.]*(?=\\.))?`, "g"), "")
    .replace(new RegExp(`(?:, |／)${word}(?:です|[ぁ-ん]?ます|[ぁ-ん] → ${word}[ぁ-ん]?ます)?(?: [ぁ-ん]+)?(?: \\([^()]*\\))?(?=[,.／]|$| ＋| (?:${MANY})\\b)`, "g"), "");
};

/** A point's name without the words not taught yet in what it lists: 数え方（〜つ・〜枚・〜本） is 数え方（〜つ） until they
 * come. `later`: those words, of the point's place or any after it. One written like a word known already is among them
 * (〜人 is じん before it is にん); a counter keeps its 〜, which 本 (a book) has not. */
export function headed(label: string, later: readonly Pick<Word, "label" | "reading" | "pos">[]): string {
  const late = new Set(later.flatMap((w) => [w.label.replace(/～/g, "〜"), ...(w.pos === "counter" ? [`〜${w.label}`] : []), ...inKana(w)]));
  const open = (x: string) => !late.has(x.trim().replace(/～/g, "〜").replace(/です$/, ""));
  const inside = label.replace(/（([^（）]*)）/g, (_, list: string) => {
    const kept = list.split("・").filter(open);
    return kept.length ? `（${kept.join("・")}）` : "";
  });
  // (この／その／あの／どの N: the noun is not a part of the last)
  const noun = inside.endsWith(" N") ? " N" : "";
  const [first, ...rest] = inside.slice(0, inside.length - noun.length).split("／");
  return [first, ...rest.filter(open)].join("／") + noun;
}

/** What is left of a list as the subject of a verb for many: “一つ ひとつ count most things.” */
const alone = (s: string) => new RegExp(`^[^\\x00-\\x7f]+(?: [ぁ-ん]+)? (?:${MANY})\\b`).test(s);

/** A place's content with its explanations as they can be read in a lesson. `known`: words taught at places before it.
 * `hidden`: for a point, the lesson's words whose cards come only after it can first be opened (./grammar.ts): its
 * example sentences do without them. What it says of them stands, with their English: cut out of a rule that is about
 * several words, they would leave it broken (“高い are i-adjectives”). */
export function explainedAt<T extends BuiltPlace>(content: T, lesson: number, known: readonly string[], hidden: ReadonlyMap<string, readonly Word[]> = new Map()): T {
  const words = content.words.map((w) => ({ w, text: inText(w) }));
  const now = [...known, ...words.filter(({ w }) => taughtBy(w.lesson, lesson)).map((x) => x.text)];
  const later = words.filter(({ w }) => !taughtBy(w.lesson, lesson)).flatMap(({ w, text }) => [text, ...inKana(w)]);
  const can = (text: string, more: readonly string[] = []) => !names(text, [...later, ...more], now);
  const cut = (text: string, more: readonly string[] = []) => sentencesOf(unlisted(text, [...later, ...more])).filter((s) => can(s, more)).join(" ");
  // (one of a point's remarks goes on from its first sentence: without that, the rest says nothing)
  const remark = (text: string) => {
    const short = unlisted(text, later);
    const first = sentencesOf(short)[0] ?? "";
    return can(first) && (short === text || !alone(first)) ? cut(text) : "";
  };

  const word = (w: Word, i: number): Word => {
    if (!w.note) return w;
    // (its card opens before those of the words after it in the lesson)
    const { note: _, ...rest } = w;
    const after = w.lesson === lesson ? words.slice(i + 1).filter((x) => x.w.lesson === lesson).map((x) => x.text) : [];
    const note = cut(w.note, after);
    return note ? { ...rest, note } : rest;
  };
  const point = (g: Point): Point => {
    const hide = hidden.get(g.code) ?? [];
    const hideText = hide.flatMap((w) => [inText(w), ...inKana(w)]);
    const readNow = now.filter((x) => !hideText.includes(x));
    const untaught = new Set([...[...content.words, ...content.grammar].filter((x) => !taughtBy(x.lesson, lesson)), ...hide].map((x) => x.code));
    // (examples held back are made up for by sentences of the place)
    const own = content.sentences.filter((s) => s.grammar.some((alts) => alts.includes(g.code)) && !s.words.some((c) => untaught.has(c)) && s.grammar.every((alts) => alts.some((c) => !untaught.has(c))));
    const examples = <E extends { ja: string; en: string }>(es: readonly E[]) => {
      const kept: { ja: string; en: string }[] = es.filter((e) => !names(e.ja, [...later, ...hideText], readNow));
      for (const s of own) if (kept.length < es.length && !kept.some((e) => e.ja === s.ja)) kept.push({ ja: s.ja, en: s.en });
      return kept as E[];
    };
    const d = g.detail;
    return {
      ...g,
      explain: cut(g.explain) || g.explain,
      examples: examples(g.examples),
      ...(d
        ? {
            detail: {
              form: d.form.map((x) => unlisted(x, later)).filter((x) => can(x)),
              points: d.points.map(remark).filter(Boolean),
              examples: examples(d.examples),
              mistakes: d.mistakes.filter((m) => can(`${m.right} ${m.wrong} ${m.why}`)),
            },
          }
        : {}),
    };
  };
  return { ...content, words: content.words.map(word), grammar: content.grammar.map(point) };
}
