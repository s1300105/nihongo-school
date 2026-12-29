/**
 * The admins' keyword search through the lesson content (/admin/content/search): every text of a place that a student
 * can meet, and which of a place's screens hold the words looked for. Pure: the page, the place's walk and the tests
 * share it.
 */
import { exerciseSummary } from "@/lib/admin";
import type { Step } from "@/lib/admin-review";
import { HAS_KANJI, rubyOf } from "@/lib/furigana";
import type { Exercise } from "@/lib/lesson/build";
import type { BuiltCall, BuiltHomework, BuiltPlace } from "@/lib/syllabus/content";
import type { Recording } from "@/lib/town-audio";

/** One thing found in the content: what it is, its Japanese, its English and what else is written with it. */
export type SearchEntry = { kind: string; ja: string; en?: string; more?: string[]; /** What its recording is of, where that is not `ja`. */ said?: string };

const fold = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
/** Punctuation says nothing about what is looked for: 何語ですか？ finds 何語ですか。 */
const bare = (s: string) => fold(s).replace(/[^\p{L}\p{N}\p{M}ー\s]/gu, "");

/** The words looked for: cut at spaces, and all of them must be there. Case, punctuation, full-width letters and
 * hiragana or katakana make no difference. */
export const searchTerms = (q: string): string[] => [...new Set(bare(q.slice(0, 100)).split(/\s+/).filter(Boolean))];

/** A text as it is searched: its letters, and where in the text each comes from. */
type Letters = { text: string; from: number[]; to: number[] };
function lettersOf(pieces: readonly { text: string; ruby?: string }[]): Letters {
  const out: Letters = { text: "", from: [], to: [] };
  let at = 0;
  const add = (s: string, from: number, to: number) => {
    const t = bare(s);
    out.text += t;
    for (let i = 0; i < t.length; i++) {
      out.from.push(from);
      out.to.push(to);
    }
  };
  for (const p of pieces) {
    if (p.ruby) add(p.ruby, at, at + p.text.length);
    else {
      let i = at;
      for (const c of p.text) {
        add(c, i, i + c.length);
        i += c.length;
      }
    }
    at += p.text.length;
  }
  return out;
}

/** The stretches of a text that hold a word looked for: as it is written, or as its kanji are read (なにご finds 何語). */
export function termRanges(text: string, term: string): [number, number][] {
  const found = (l: Letters) => {
    const out: [number, number][] = [];
    for (let i = l.text.indexOf(term); i >= 0; i = l.text.indexOf(term, i + term.length)) out.push([l.from[i], l.to[i + term.length - 1]]);
    return out;
  };
  const written = found(lettersOf([{ text }]));
  return written.length || !HAS_KANJI.test(text) ? written : found(lettersOf(rubyOf(text)));
}

/** Whether these texts, taken together, hold every word looked for. */
export function holds(texts: readonly string[], terms: readonly string[]): boolean {
  if (!terms.length) return false;
  const written = texts.map(bare);
  return terms.every((t) => written.some((w) => w.includes(t)) || texts.some((x) => HAS_KANJI.test(x) && termRanges(x, t).length > 0));
}

/** A text in pieces, those looked for marked. */
export function markTerms(text: string, terms: readonly string[]): { text: string; hit: boolean }[] {
  const ranges = terms.flatMap((t) => termRanges(text, t)).sort((a, b) => a[0] - b[0]);
  const out: { text: string; hit: boolean }[] = [];
  let at = 0;
  for (const [from, to] of ranges) {
    if (to <= at) continue;
    if (from > at) out.push({ text: text.slice(at, from), hit: false });
    out.push({ text: text.slice(Math.max(from, at), to), hit: true });
    at = to;
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false });
  return out;
}

const written = (parts: readonly { text: string }[]) => parts.map((p) => p.text).join("");
const homeworkEntry = (kind: string, h: BuiltHomework): SearchEntry => ({ kind, ja: h.ja, en: h.en, more: [`河童の文：${written(h.parts)}`, h.why] });
const callEntries = (kind: string, c: BuiltCall | undefined): SearchEntry[] =>
  c
    ? [
        { kind, ja: "", en: c.about },
        ...c.new.map((w) => ({ kind: `${kind}の言葉`, ja: w.word, en: w.meaning })),
        ...c.lines.map((l) =>
          l.who === "you" ? { kind: `${kind}（生徒の番）`, ja: l.ja, en: l.task, more: [...l.answers.filter((a) => a !== l.ja), ...l.wrong.map((w) => `違う答え：${w}`)] } : { kind, ja: l.ja, en: l.en },
        ),
      ]
    : [];

/** Every text of a place that a student can meet, in the order of its page. */
export function placeEntries(c: BuiltPlace): SearchEntry[] {
  return [
    ...(c.kana ?? []).flatMap((k) => [
      { kind: "かな", ja: k.label, en: k.romaji, more: k.note ? [k.note] : [] },
      ...(k.examples ?? []).map((e) => ({ kind: "かなの例", ja: e.kana, en: e.en })),
    ]),
    ...(c.read ?? []).map((r) => ({ kind: "かなで読む語", ja: r.kana, en: r.en })),
    ...c.words.flatMap((w) => [
      { kind: "語", ja: w.reading && w.reading !== w.label ? `${w.label}（${w.reading}）` : w.label, en: w.meaning, more: w.note ? [w.note] : [], said: w.label },
      { kind: "語の例文", ja: w.ja, en: w.en },
    ]),
    ...c.grammar.flatMap((g) => [
      { kind: "文法", ja: g.label, en: g.explain, more: [...(g.detail?.form ?? []), ...(g.detail?.points ?? [])] },
      ...[...g.examples, ...(g.detail?.examples ?? [])].map((e: { ja: string; en: string; note?: string }) => ({ kind: "文法の例文", ja: e.ja, en: e.en, more: e.note ? [e.note] : [] })),
      ...(g.detail?.mistakes ?? []).map((m) => ({ kind: "文法のよくある間違い", ja: m.right, en: m.why, more: [`間違い：${m.wrong}`] })),
    ]),
    ...c.sentences.map((x) => ({ kind: "例文", ja: x.ja, en: x.en, more: x.accepted.map((a) => `ほかの正解：${a}`) })),
    ...(c.talks ?? []).flatMap((t) => [
      ...t.turns.map((x) => ({ kind: "相手のせりふ", ja: x.ja, en: x.en, more: [x.scene ?? t.scene, x.hint, `返事：${x.reply}`] })),
      { kind: "相手のせりふ", ja: t.end.ja, en: t.end.en, more: [t.scene] },
    ]),
    ...c.dialogue.map((l) => ({ kind: "会話", ja: l.ja, en: l.en })),
    ...(c.questions ?? []).map((q) => ({ kind: "会話の質問", ja: "", en: q.question, more: [q.right, ...q.wrong] })),
    ...callEntries("電話", c.call),
    ...callEntries("出会い", c.meet),
    ...(c.homework ?? []).map((h) => homeworkEntry("河童の宿題", h)),
    ...(c.translate ?? []).map((h) => homeworkEntry("河童の翻訳", h)),
    ...(c.essay ?? []).flatMap((e) => [
      { kind: "河童の作文", ja: "", en: e.title },
      ...e.lines.map((l) => ({ kind: "河童の作文", ja: l.ja, en: l.en, more: l.mistake ? [`河童の文：${written(l.parts)}`, l.mistake.why] : [] })),
    ]),
  ];
}

/** The entries that hold every word looked for, each once. */
export function searchEntries(entries: readonly SearchEntry[], terms: readonly string[]): SearchEntry[] {
  const seen = new Set<string>();
  return entries.filter((e) => {
    const key = JSON.stringify([e.kind, e.ja, e.en]);
    if (seen.has(key) || !holds([e.ja, e.en ?? "", ...(e.more ?? [])], terms)) return false;
    seen.add(key);
    return true;
  });
}

/** The recordings of a town that hold every word looked for, or say one of the lines a search found (`lines`: found by
 * their English, say). */
export const foundRecordings = (list: readonly Recording[], terms: readonly string[], lines: ReadonlySet<string>): Recording[] =>
  list.filter((r) => lines.has(r.text) || holds([r.text, r.say ?? ""], terms));

/** Every text in some data, but for what only the program reads. */
const CODES = new Set(["kind", "code", "codes", "picture", "voice", "from", "who", "side"]);
function textsIn(x: unknown): string[] {
  if (typeof x === "string") return x.startsWith("/words/") ? [] : [x];
  if (Array.isArray(x)) return x.flatMap(textsIn);
  return x && typeof x === "object" ? Object.entries(x).flatMap(([k, v]) => (CODES.has(k) ? [] : textsIn(v))) : [];
}
/** What a screen shows, its sentences whole where the screen has them in pieces. */
function screenTexts(x: Exercise): string[] {
  const out = [...textsIn(x), exerciseSummary(x).prompt];
  if (x.kind === "fill") out.push(`${x.before}${x.options[x.answer]}${x.after}`);
  if (x.kind === "type" && x.before !== undefined) out.push(`${x.before}${x.show}${x.after ?? ""}`);
  return out;
}

/** Which of a place's screens hold every word looked for (their places in `steps`). */
export const stepHits = (steps: readonly Step[], talks: { call?: BuiltCall; meet?: BuiltCall }, terms: readonly string[]): number[] =>
  steps.flatMap((s, i) => (holds(s.kind === "call" || s.kind === "meet" ? textsIn(talks[s.kind]) : screenTexts(s.x), terms) ? [i] : []));
