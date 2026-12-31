/**
 * The content of a syllabus place (docs/教材の構成.md): written by hand in content/syllabus/<rank>/places/<town>-<place>.json,
 * checked here, and loaded into the database with each sentence's tiles and tags (tools: apps/web/scripts/syllabus-content.ts).
 *
 * File format (arrays keep the files short to write):
 *   words:     { "<written>" | "<written>:<reading>": [meaning_en, example_ja, example_en] }   every word the place teaches
 *   grammar:   { "<G..>": { "explain": "...", "examples": [[ja, en], [ja, en]], "lesson"?: 1 | 2 } }
 *              every grammar point of the place; "lesson" moves it from its usual lesson (e.g. 〜ます with lesson 1's verbs)
 *   sentences: [[ja, en] | [ja, en, [other accepted ja, ...]]]                                 at least MIN_SENTENCES
 *   talks:     [{ scene, who, turns: [[line_ja, line_en, reply_ja, hint_en, scene_en?] × 2], end: [ja, en] }]
 *              (docs/教材の構成.md, 3.8): who says each line and you reply with one of the sentences; scene is one line in
 *              English on where you are (a turn's own: what happens in between); hint tells what to answer
 *   practice:  1 to 7                                                                           lessons of practice alone between
 *              lessons 2 and 3 (lib/lesson/order.ts): the more there are, the more sentences each word needs (practiceUses)
 *   dialogue:  [[speaker, ja, en, ("turn"|"wrong")?]]                                                          the scene that ends lesson 3
 *   questions: [[question_en, right_en, wrong_en, wrong_en]]                                   about the scene, asked after hearing it
 *   kana:      { "<kana or rule>": { "note"?: "...", "examples"?: [[kana word, meaning_en]] } }   (kana places) how each is shown
 *   read:      [[kana word, meaning_en]]                                                       (kana places) words to read with the kana so far
 *   homework:  [[kappa, fix, alt, en, reason]]                                                     Kappa's homework (docs/ゲームと学び方.md)
 *              kappa: the sentence as Kappa writes it, the one mistake in brackets: "私[わ]かっぱです。"; fix: what goes in
 *              place of the brackets ("" when the bracketed piece should go); alt: another wrong way to correct it, the
 *              third choice ("ハ"); en: what Kappa wanted to say; reason: why the right answer is right, shown after
 *              answering. Either "pair: A / B", comparing the right word with Kappa's in the wording of
 *              explanations.json ("pair: の / は"), or a short sentence: "あの大きい店 is the thing you ask about, so it takes は."
 *   translate: [[source_en, kappa, fix, alt, reason]]                                         Kappa's translations (docs/ゲームと学び方.md)
 *              the teacher's English and Kappa's Japanese for it, which is good Japanese but says something else: one
 *              piece in brackets changes the meaning ("りんごが[あります]。" for "I don't have apples."); fix, alt and
 *              reason as in homework. Kappa's sentence is checked like any other sentence (it must be good Japanese).
 *   essay:     [{ title, lines: [[ja, en] | [kappa, fix, alt, en, reason]] }]                   Kappa's essays (docs/ゲームと学び方.md)
 *              a diary, letter or note of ESSAY.lines sentences; ESSAY.mistakes of them are written like homework, with a
 *              mistake that shows only against the rest of the essay (きのう … 行きます; 100円のりんご3つ … 200円).
 *   call:      { from, about, new?, lines }       a phone call from a character once the place is done (docs/ゲームと学び方.md)
 *              from: kappa | chochin | tengu | tanuki | kitsune (who calls); about: one English line for the ringing
 *              screen; new: { "<word>": meaning_en } for words met only on the phone (もしもし), allowed though no place
 *              teaches them; lines in order, the caller first and last:
 *                [caller, ja, en]                                        what the caller says
 *                ["you", ja, task_en, [other accepted ja], [wrong, wrong]]  your turn: ja is the answer to give, task_en
 *                what to say ("Ask for tea and sweets."), the wrong pair is for answering by tapping instead of talking
 *   meet:      { who, about, new?, lines }        a yokai met on the road, out of the blue (docs/ゲームと学び方.md)
 *              once the place is done, the next walk on the town's map stops halfway: who (chochin | tengu | tanuki |
 *              kitsune) steps out and talks to you face to face. about: one English line for the moment you meet
 *              ("Tanuki jumps out from behind a stall."); new and lines as in a call. Not at a place with a call.
 *
 * Pure: the caller gives a tagger that runs the tokenizer and the syllabus check for a place.
 */
import { placeCode } from "@/lib/lesson/code";
import { canRead, knownFrom, romajiOf } from "@/lib/lesson/script";
import { MAX_PRACTICE, practiceOf } from "@/lib/lesson/order";
import { practiceFor, shapeOf } from "@/lib/lesson/rules";
import { LEXICAL_GRAMMAR, type Problem } from "./check";

export const MIN_SENTENCES = 30;
/** Places that teach kana have few words to write sentences with. */
export const MIN_SENTENCES_KANA = 10;
export const MIN_USES = { use: 3, know: 1, grammar: 3 };
/** What the content aims for (docs/教材の書き方.md), shown as warnings for now: practice sentences other than the
 * word's own card example, and new words in one lesson. */
export const AIM = { otherSentences: { use: 3, know: 2 }, newWords: 4 };

/** The sentences each word needs, besides its card's example, at a place with `practice` lessons of practice alone: the
 * least, and what to aim for (words to know only: half). The least is low, for a natural sentence comes before their
 * number (docs/教材の構成.md, 3.7; the user, 2026-12-27: 12 before, which トイレ has not at that point of the course). */
export const practiceUses = (practice: number, tier: "use" | "know") => {
  const half = (n: number) => (tier === "know" ? Math.ceil(n / 2) : n);
  return { least: half(4), aim: half(6 + 2 * practice) };
};

export type PlaceItem = {
  kind: "word" | "grammar" | "kana";
  code: string;
  label: string;
  reading?: string;
  tier?: "use" | "know";
  meaning?: string;
  script?: string;
  rule?: boolean;
  pos?: string;
};
export type SyllabusPlace = {
  rank: string;
  seq: number;
  town: number;
  townJa: string;
  townEn: string;
  map: string;
  number: number;
  sceneEn: string;
  sceneJa: string;
  canDo: string;
  items: PlaceItem[];
};

export type PlaceFile = {
  words?: Record<string, [string, string, string]>;
  grammar?: Record<string, { explain: string; examples: [string, string][]; lesson?: 1 | 2 }>;
  sentences?: ([string, string] | [string, string, string[]])[];
  talks?: { scene: string; who: string; turns: ([string, string, string, string] | [string, string, string, string, string])[]; end: [string, string] }[];
  practice?: number;
  dialogue?: ([string, string, string] | [string, string, string, string])[];
  questions?: [string, string, string, string][];
  kana?: Record<string, { note?: string; examples?: ([string, string] | [string, string, string])[] }>;
  read?: [string, string][];
  homework?: [string, string, string, string, string][];
  translate?: [string, string, string, string, string][];
  essay?: { title: string; lines: ([string, string] | [string, string, string, string, string])[] }[];
  call?: { from: string; about: string; new?: Record<string, string>; lines: (string | string[])[][] };
  meet?: { who: string; about: string; new?: Record<string, string>; lines: (string | string[])[][] };
};

/** Who can call: the kappa, the yokai of the towns, and from N4 on each town's guest (lib/mascot.ts, GUEST_IDS). */
export const CALLERS = ["kappa", "chochin", "tengu", "tanuki", "kitsune", "ittan", "karakasa", "zashiki", "amabie", "ningyo", "oni", "nekomata", "baku"] as const;
export type Caller = (typeof CALLERS)[number];
/** Who can be met on the road: the yokai of the towns (the kappa walks with you). */
export const MEETERS = ["chochin", "tengu", "tanuki", "kitsune"] as const satisfies readonly Caller[];
/** A line of a phone call: the caller's, or your turn (the answer to give with the others that count and their
 * readings, for hearing them in kana; two wrong ones to tap instead of talking). */
export type BuiltCallLine =
  | { who: Caller; ja: string; en: string }
  | { who: "you"; ja: string; task: string; answers: string[]; wrong: string[]; /** the wrong answers and their readings, for judging what is said (older content: none) */ wrongSaid?: string[]; /** parts every answer says, with their readings: what leaves one out is not the line (older content: none) */ needs?: [string, string][] };
export type BuiltCall = { from: Caller; about: string; new: { word: string; meaning: string }[]; lines: BuiltCallLine[] };

export type Tagged = { problems: Problem[]; words: string[]; grammar: string[][]; tiles: string[]; surfaces?: [string, string][]; readings?: string[]; /** the whole text in kana (六百円 is ろっぴゃくえん, its tiles 六 and 百円 are not) */ reading?: string };
/** Tags a text for a place: what it uses before the place teaches it, its syllabus words and grammar, its tiles. */
export type Tagger = (text: string, seq: number) => Promise<Tagged>;

export type BuiltWord = {
  code: string;
  label: string;
  reading: string;
  meaning: string;
  tier: "use" | "know";
  lesson: number; // 1 or 2; shared out over more at a place taught by lib/lesson/rules.ts
  ja: string;
  en: string;
  picture?: string;
  category?: string; // content/syllabus/<rank>/categories.json, for "which one doesn't belong?"
  forms?: string[]; // other ways the word is written in this place's texts (買います for 買う), for tapping it
  pos?: string; // part of speech: noun, verb, i-adjective …
  note?: string; // how the word is used (content/syllabus/<rank>/word-notes.json)
  opposite?: string[];
  related?: string[];
  group?: "ru" | "u"; // verbs: る-verb or う-verb, for its forms
  more?: { ja: string; en: string }[]; // more sentences with the word, from this place
  uses?: { words: string[]; grammar: string[][] }; // what the example (ja) uses: a lesson shows it only once all is known
  kanjiReading?: KanjiReading; // its reading's kind and the same kanji's other readings, for "how do you read it?"
};

/** How a kanji reading is read: on'yomi, kun'yomi, both mixed (毎朝), or a special reading of the whole word (今日). */
export type ReadingKind = "on" | "kun" | "mixed" | "special";
/** A word's reading's kind, and readings of its kanji from other words, offered as the wrong readings once the
 * student has met the word they come from (content/syllabus/<rank>/kanji-readings.json, keyed like word notes). */
export type KanjiReading = { kind: ReadingKind; traps: { reading: string; kind: ReadingKind; from: string }[] };
export const READING_KINDS: ReadingKind[] = ["on", "kun", "mixed", "special"];
const KANA_ONLY = /^[ぁ-ゖー]+$/;

/** What is wrong in a word's kanji readings entry (Japanese, for staff). `exists` tells if a `from` word is taught. */
export function kanjiReadingErrors(key: string, reading: string, k: KanjiReading, exists?: (from: string) => boolean): string[] {
  const errors: string[] = [];
  if (!READING_KINDS.includes(k.kind)) errors.push(`漢字の読み「${key}」の kind「${k.kind}」は on・kun・mixed・special のどれでもない`);
  if (!k.traps?.length || k.traps.length > 2) errors.push(`漢字の読み「${key}」の罠は 1〜2 個にする`);
  for (const t of k.traps ?? []) {
    if (!KANA_ONLY.test(t.reading)) errors.push(`漢字の読み「${key}」の罠「${t.reading}」はひらがなだけで書く`);
    if (t.reading === reading) errors.push(`漢字の読み「${key}」の罠「${t.reading}」が正しい読みと同じ`);
    if (!READING_KINDS.includes(t.kind)) errors.push(`漢字の読み「${key}」の罠「${t.reading}」の kind「${t.kind}」は on・kun・mixed・special のどれでもない`);
    if (exists && !exists(t.from)) errors.push(`漢字の読み「${key}」の罠「${t.reading}」のもとの語「${t.from}」は教材で教える語ではない`);
  }
  if (new Set((k.traps ?? []).map((t) => t.reading)).size !== (k.traps ?? []).length) errors.push(`漢字の読み「${key}」の罠が重なっている`);
  return errors;
}

/** A word's notes (content/syllabus/<rank>/word-notes.json, by label, or by label:reading where one label has two
 * readings: 〜人:にん, the counter, beside 〜人 read じん). */
export type WordNote = { pos?: string; note?: string; opposite?: string[]; related?: string[]; group?: "ru" | "u" };
/** A grammar point explained in full (content/syllabus/<rank>/grammar-notes.json, by code). */
export type GrammarDetail = {
  form: string[];
  points: string[];
  examples: [string, string, string?][];
  mistakes: [string, string, string][];
};

/** Where a word's picture is served from (apps/web/public/words/<code>.webp), when it has one. */
export const picturePath = (code: string) => `/words/${code}.webp`;
export type BuiltSentence = { ja: string; en: string; accepted: string[]; tiles: string[]; words: string[]; grammar: string[][] };
/** A talk you answer twice: who with, where you are, each line with your reply (one of the sentences) and what to answer
 * (`hint`), the line that ends it, and all it uses. */
export type BuiltTalk = { who: string; scene: string; turns: { ja: string; en: string; reply: string; hint: string; scene?: string }[]; end: { ja: string; en: string }; words: string[]; grammar: string[][] };
/** The longest scene and hint of a reply: two lines each on a phone. */
export const MAX_SCENE = 80;
const MAX_HINT = 60;
/** English as a choice question tells it apart: case, punctuation, articles and Mr./Ms. aside. */
export const sameEnglish = (en: string) =>
  en
    .toLowerCase()
    .replace(/\b(mr|ms|mrs)\.?\s/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\b(a|an|the)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Sentences and word examples, across places, that the same English stands for with different Japanese not accepted
 * for each other (the third field of a sentence). Lessons put a sentence's English or Japanese among other
 * sentences' as choices, so such a pair can make a question with two right answers (docs/教材の書き方.md).
 */
export function meaningClashes(places: { name: string; sentences: Pick<BuiltSentence, "ja" | "en" | "accepted">[]; words: Pick<BuiltWord, "ja" | "en">[] }[]): string[] {
  const byEnglish = new Map<string, { ja: string; en: string; accepted: string[]; where: string }[]>();
  for (const p of places)
    for (const s of [...p.sentences, ...p.words.map((w) => ({ ja: w.ja, en: w.en, accepted: [] as string[] }))]) {
      const key = sameEnglish(s.en);
      const list = byEnglish.get(key) ?? [];
      if (!list.some((x) => x.ja === s.ja)) list.push({ ...s, where: p.name });
      byEnglish.set(key, list);
    }
  const out: string[] = [];
  for (const list of byEnglish.values())
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i], list[j]];
        if (a.accepted.includes(b.ja) || b.accepted.includes(a.ja)) continue;
        out.push(`${a.where}「${a.ja}」(${a.en}) と ${b.where}「${b.ja}」(${b.en}) は同じ英語：英語を変えるか、一方の3つ目の欄にもう一方を書く`);
      }
  return out;
}

/** What a word or grammar point is for, in the one wording homework reasons use (content/syllabus/<rank>/explanations.json). */
export type Explanation = { verb: string; use: string; from: string };

/**
 * A reason written "pair: A / B" (keys of the explanation table) as the sentence it stands for:
 * "A <verb> <use of A>, and B <verb> <use of B>." Other reasons are returned as they are.
 */
export function expandReason(
  reason: string,
  table: Record<string, Explanation> | undefined,
): { reason: string; pair?: [string, string]; error?: string } {
  const m = /^pair:\s*(\S+)\s*\/\s*(\S+)\s*$/.exec(reason);
  if (!m) return { reason };
  const [a, b] = [m[1], m[2]];
  const ea = table?.[a];
  const eb = table?.[b];
  if (!ea || !eb) return { reason, error: `説明の表に「${!ea ? a : b}」がない` };
  if (ea.verb !== eb.verb) return { reason, error: `「${a}」と「${b}」の説明の動詞が違う（${ea.verb} / ${eb.verb}）` };
  const term = (k: string) => k.split(":")[0];
  return { reason: `${term(a)} ${ea.verb} ${ea.use}, and ${term(b)} ${eb.verb} ${eb.use}.`, pair: [a, b] };
}

/** A sentence of Kappa's homework, ready to show: the sentence as Kappa wrote it in parts, the wrong part, what it
 * should be (`fix`, "" when it should go), another wrong way to correct it (`alt`), the right sentence and why. */
export type BuiltHomework = {
  parts: { text: string; tile: boolean }[];
  wrong: number;
  fix: string;
  alt: string;
  ja: string;
  en: string;
  why: string; // why the right sentence is right, one or two short sentences
  words: string[];
  grammar: string[][];
  codes: string[]; // the items the mistake is about (what a right answer tests)
};
/** A sentence of a Kappa's essay: in parts, with its mistake when Kappa made one there. */
export type BuiltEssayLine = {
  parts: { text: string; tile: boolean }[];
  ja: string;
  en: string;
  words: string[];
  grammar: string[][];
  mistake?: { wrong: number; fix: string; alt: string; why: string; codes: string[] };
};
export type BuiltEssay = { title: string; lines: BuiltEssayLine[] };
/** How long an essay is, and how many of its sentences have a mistake. */
export const ESSAY = { lines: [3, 5], mistakes: [1, 2], title: 40 } as const;

export type BuiltPlace = {
  seq: number;
  words: BuiltWord[];
  grammar: {
    code: string;
    label: string;
    lesson: number;
    explain: string;
    examples: { ja: string; en: string }[];
    detail?: { form: string[]; points: string[]; examples: { ja: string; en: string; note?: string }[]; mistakes: { wrong: string; right: string; why: string }[] };
  }[];
  sentences: BuiltSentence[];
  talks?: BuiltTalk[];
  practice?: number; // lessons of practice alone (lib/lesson/order.ts)
  dialogue: { who: string; ja: string; en: string; words: string[]; grammar: string[][]; turn?: boolean; wrong?: boolean }[];
  questions?: { question: string; right: string; wrong: string[] }[];
  // Places that teach kana: the kana (letters and rules) in teaching order, words to read, and each text's readings.
  kana?: { code: string; label: string; script: "hiragana" | "katakana"; rule: boolean; romaji: string; lesson: 1 | 2; note?: string; examples?: { kana: string; en: string; romaji: string }[] }[];
  read?: { kana: string; en: string; romaji: string }[];
  readings?: Record<string, [string, string][]>;
  homework?: BuiltHomework[];
  translate?: BuiltHomework[]; // en is the teacher's English
  essay?: BuiltEssay[];
  call?: BuiltCall;
  /** A yokai met on the road after the place (the same shape as a call: `from` is who you meet). */
  meet?: BuiltCall;
};

/**
 * A homework sentence in parts: `kappa` has the mistake in brackets ("私[わ]かっぱです。"), `fix` goes in its place, and
 * `tiles` are the right sentence's tiles. The wrong part grows to whole tiles (こんにち[わ] → the tile こんにちわ, fixed
 * to こんにちは); a part that should go ("かっぱ[さん]です", fix "") is a tile of its own. Null when the brackets are not
 * one pair or the tiles do not fit the sentence.
 */
export function homeworkParts(kappa: string, fix: string, lessonTiles: string[]) {
  const tiles = pieceTiles(lessonTiles);
  const m = /^([^[\]]*)\[([^[\]]+)\]([^[\]]*)$/.exec(kappa);
  if (!m) return null;
  const [, pre, x, post] = m;
  const ja = pre + fix + post;
  const spots: { tile: string; at: number }[] = [];
  let at = 0;
  for (const t of tiles) {
    const i = ja.indexOf(t, at);
    if (i < 0) return null;
    spots.push({ tile: t, at: i });
    at = i + t.length;
  }
  const p = pre.length;
  const q = p + fix.length;
  let start = p;
  let end = q;
  for (const sp of spots) {
    const e = sp.at + sp.tile.length;
    if (fix ? sp.at < q && e > p : sp.at < p && e > p) {
      start = Math.min(start, sp.at);
      end = Math.max(end, e);
    }
  }
  const parts: { text: string; tile: boolean }[] = [];
  let cursor = 0;
  const gap = (to: number) => {
    if (to > cursor) parts.push({ text: ja.slice(cursor, to), tile: false });
  };
  for (const sp of spots.filter((sp) => sp.at + sp.tile.length <= start)) {
    gap(sp.at);
    parts.push({ text: sp.tile, tile: true });
    cursor = sp.at + sp.tile.length;
  }
  gap(start);
  const wrong = parts.length;
  parts.push({ text: ja.slice(start, p) + x + ja.slice(q, end), tile: true });
  cursor = end;
  for (const sp of spots.filter((sp) => sp.at >= end)) {
    gap(sp.at);
    parts.push({ text: sp.tile, tile: true });
    cursor = sp.at + sp.tile.length;
  }
  gap(ja.length);
  // what the part keeps around the brackets, so another correction (alt) is a whole part too: 忘れ[ます] → 忘れ + alt
  const around: [string, string] = [ja.slice(start, p), ja.slice(q, end)];
  return { ja, parts, wrong, fix: ja.slice(start, end), around };
}

/** Lesson tiles keep です and さん on their word (かっぱさんです); Kappa's pages show them apart, so a mistake can be one of them. */
function pieceTiles(lessonTiles: string[]) {
  return lessonTiles.flatMap((t) => {
    const out: string[] = [];
    let rest = t;
    const tail = rest.length > 2 && rest.endsWith("です") ? "です" : "";
    rest = rest.slice(0, rest.length - tail.length);
    if (rest.length > 2 && rest.endsWith("さん")) out.push(rest.slice(0, -2), "さん");
    else out.push(rest);
    if (tail) out.push(tail);
    return out;
  });
}

/** A right sentence in the pieces Kappa's pages show (tiles to tap, and the punctuation between them). Null when the
 * tiles do not fit the sentence. */
export function sentenceParts(ja: string, lessonTiles: string[]) {
  const parts: { text: string; tile: boolean }[] = [];
  let at = 0;
  for (const t of pieceTiles(lessonTiles)) {
    const i = ja.indexOf(t, at);
    if (i < 0) return null;
    if (i > at) parts.push({ text: ja.slice(at, i), tile: false });
    parts.push({ text: t, tile: true });
    at = i + t.length;
  }
  if (at < ja.length) parts.push({ text: ja.slice(at), tile: false });
  return parts;
}

/** Which lesson introduces each item: the first half of the place's "use" words in lesson 1, the rest (with the
 * "know" words and the grammar) in lesson 2. A place that teaches kana also halves its kana the same way (its words
 * are shown in romaji until their kana are learned). Lesson 3 brings nothing new. */
export function lessonOf(place: SyllabusPlace, file?: PlaceFile): Map<string, 1 | 2> {
  const out = new Map<string, 1 | 2>();
  // Letters and rules in teaching order, halved (a place of rules only, like the katakana rules, splits them too).
  const kana = place.items.filter((i) => i.kind === "kana");
  kana.forEach((k, i) => out.set(k.code, i < Math.ceil(kana.length / 2) ? 1 : 2));
  const use = place.items.filter((i) => i.kind === "word" && i.tier === "use");
  const first = Math.ceil(use.length / 2);
  use.forEach((w, i) => out.set(w.code, i < first ? 1 : 2));
  for (const i of place.items) {
    if (out.has(i.code)) continue;
    // A grammar point that is really words (これ／それ) comes with those words.
    const lexical = LEXICAL_GRAMMAR[i.code] ?? [];
    const withWords = place.items.some((w) => w.kind === "word" && (lexical.includes(w.label) || lexical.includes(`${w.label}:${w.reading}`)) && out.get(w.code) === 1);
    out.set(i.code, file?.grammar?.[i.code]?.lesson ?? (i.kind === "grammar" && withWords ? 1 : 2));
  }
  return out;
}

const keyOf = (w: PlaceItem, ambiguous: Set<string>) => (ambiguous.has(w.label) ? `${w.label}:${w.reading}` : w.label);

/** Checks a place file and builds what the database stores. Errors say what to fix, in Japanese (staff). */
export async function buildPlace(
  place: SyllabusPlace,
  file: PlaceFile,
  tag: Tagger,
  // word codes that have a picture; label → category; word notes by label; grammar explained in full by code
  opts: {
    pictures?: Set<string>;
    categories?: Map<string, string>;
    notes?: Record<string, WordNote>;
    grammarNotes?: Record<string, GrammarDetail>;
    kanaBefore?: PlaceItem[]; // the kana taught at earlier places, for what kana places may show
    explanations?: Record<string, Explanation>; // the wording of homework reasons written "pair: A / B"
    kanjiReadings?: Record<string, KanjiReading>; // reading kinds and wrong readings, by label (or label:reading)
  } = {},
): Promise<{ errors: string[]; warnings: string[]; built: BuiltPlace }> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const where = placeCode(place.rank, place.town, place.number);
  const lesson = lessonOf(place, file);
  const words = place.items.filter((i) => i.kind === "word");
  const grammar = place.items.filter((i) => i.kind === "grammar");
  const labels = words.map((w) => w.label);
  const ambiguous = new Set(labels.filter((l, i) => labels.indexOf(l) !== i));
  const ownLesson2 = new Set([...lesson].filter(([, n]) => n === 2).map(([c]) => c));
  /** Whether a text needs this place's lesson-2 words or grammar (a grammar hit counts when no alternative is earlier). */
  const usesLesson2 = (words: string[], grammar: string[][], except?: string) =>
    words.some((c) => ownLesson2.has(c) && c !== except) || grammar.some((alts) => alts.every((c) => ownLesson2.has(c)) && !alts.includes(except ?? ""));

  const problemText = (p: Problem) => (p.why === "outside" ? `${p.text}（シラバスにない）` : `${p.text}（${p.place}で教える${p.label ? `：${p.label}` : ""}）`);
  const written = new Map<string, Set<string>>(); // word code → how it is written in this place's texts
  const teachesKana = place.items.some((i) => i.kind === "kana");
  const readings: Record<string, [string, string][]> = {};
  const checked = async (text: string, what: string, allow?: Set<string>) => {
    const t = await tag(text, place.seq);
    if (allow) t.problems = t.problems.filter((p) => !allow.has(p.text));
    if (teachesKana && t.readings) readings[text] = t.tiles.map((tile, i) => [tile, t.readings![i] ?? tile]);
    // A place that teaches kana shows kana not learned yet in romaji (lib/lesson/script.ts), so kana are not checked.
    if (teachesKana) t.problems = t.problems.filter((p) => p.kind !== "kana");
    for (const [surface, code] of t.surfaces ?? []) written.set(code, (written.get(code) ?? new Set()).add(surface));
    if (t.problems.length) errors.push(`${where} ${what}「${text}」：未習 ${t.problems.map(problemText).join("、")}`);
    return t;
  };

  const built: BuiltPlace = { seq: place.seq, words: [], grammar: [], sentences: [], dialogue: [] };
  const known = new Set(Object.keys(file.words ?? {}));
  for (const w of words) {
    const key = keyOf(w, ambiguous);
    const entry = file.words?.[key];
    known.delete(key);
    if (!entry) {
      errors.push(`${where} 語「${key}」のカードがない`);
      continue;
    }
    const [meaning, ja, en] = entry;
    const t = await checked(ja, `語「${key}」の例文`);
    if (!t.words.includes(w.code)) errors.push(`${where} 語「${key}」の例文「${ja}」にその語が入っていない`);
    if (lesson.get(w.code) === 1) {
      const early = [...t.words, ...t.grammar.flat()].filter((c) => ownLesson2.has(c));
      if (early.length) errors.push(`${where} 語「${key}」（Lesson 1）の例文「${ja}」が Lesson 2 の項目を使っている：${[...new Set(early)].join("、")}`);
    }
    built.words.push({
      code: w.code,
      label: w.label,
      reading: w.reading ?? "",
      meaning: meaning || w.meaning || "",
      tier: w.tier ?? "use",
      lesson: lesson.get(w.code) ?? 1,
      ja,
      en,
      uses: { words: t.words, grammar: t.grammar },
      ...(opts.pictures?.has(w.code) ? { picture: picturePath(w.code) } : {}),
      ...(opts.categories?.has(w.label) ? { category: opts.categories.get(w.label) } : {}),
      ...wordNote(w, opts.notes?.[`${w.label}:${w.reading}`] ?? opts.notes?.[w.label]),
      ...kanjiReadingOf(w),
    });
  }
  for (const k of known) errors.push(`${where} 語「${k}」はこの Chapter で教える語ではない`);
  // (a word's kanji readings: the shape here, whether each `from` word is taught in the rank's test)
  function kanjiReadingOf(w: PlaceItem): Partial<BuiltWord> {
    const key = opts.kanjiReadings?.[`${w.label}:${w.reading}`] ? `${w.label}:${w.reading}` : w.label;
    const k = opts.kanjiReadings?.[key];
    if (!k) return {};
    const bad = kanjiReadingErrors(key, w.reading ?? "", k);
    errors.push(...bad.map((e) => `${where} ${e}`));
    return bad.length ? {} : { kanjiReading: { kind: k.kind, traps: k.traps.map((t) => ({ reading: t.reading, kind: t.kind, from: t.from })) } };
  }

  for (const g of grammar) {
    const entry = file.grammar?.[g.code];
    if (!entry || !entry.explain || (entry.examples ?? []).length < 2) {
      errors.push(`${where} 文法 ${g.code}（${g.label}）の説明か例文（2つ）がない`);
      continue;
    }
    const grammarLesson = lesson.get(g.code) ?? 2;
    // A lesson-1 grammar point is explained in lesson 1: its sentences may not use lesson 2's words or grammar.
    const early = (t: Tagged, ja: string, what: string) => {
      if (grammarLesson !== 1 || !usesLesson2(t.words, t.grammar, g.code)) return;
      const late = [...t.words, ...t.grammar.flat()].filter((c) => ownLesson2.has(c) && c !== g.code);
      errors.push(`${where} 文法 ${g.code}（Lesson 1）の${what}「${ja}」が Lesson 2 の項目を使っている：${[...new Set(late)].join("、")}`);
    };
    for (const [ja] of entry.examples) {
      const t = await checked(ja, `文法 ${g.code} の例文`);
      early(t, ja, "例文");
      if (!t.grammar.some((alts) => alts.includes(g.code))) errors.push(`${where} 文法 ${g.code} の例文「${ja}」にその文法が見つからない`);
    }
    const d = opts.grammarNotes?.[g.code];
    let detail: BuiltPlace["grammar"][number]["detail"];
    if (d) {
      // The full explanation's sentences are checked like any other: only what is taught by this place.
      for (const [ja] of d.examples) early(await checked(ja, `文法 ${g.code} の詳しい例文`), ja, "詳しい例文");
      for (const [, right] of d.mistakes) early(await checked(right, `文法 ${g.code} の正しい言い方`), right, "正しい言い方");
      detail = {
        form: d.form,
        points: d.points,
        examples: d.examples.map(([ja, en, note]) => ({ ja, en, ...(note ? { note } : {}) })),
        mistakes: d.mistakes.map(([wrong, right, why]) => ({ wrong, right, why })),
      };
    }
    built.grammar.push({
      code: g.code,
      label: g.label,
      lesson: lesson.get(g.code) ?? 2,
      explain: entry.explain,
      examples: entry.examples.map(([ja, en]) => ({ ja, en })),
      ...(detail ? { detail } : {}),
    });
  }
  for (const k of Object.keys(file.grammar ?? {})) if (!grammar.some((g) => g.code === k)) errors.push(`${where} 文法 ${k} はこの Chapter で教える文法ではない`);

  const own = new Set(place.items.map((i) => i.code));
  const uses = new Map<string, number>();
  const seen = new Set<string>();
  for (const row of file.sentences ?? []) {
    const [ja, en, accepted = []] = row;
    if (seen.has(ja)) errors.push(`${where} 例文「${ja}」が重複している`);
    seen.add(ja);
    const t = await checked(ja, "例文");
    const mine = [...new Set([...t.words, ...t.grammar.flat()])].filter((c) => own.has(c));
    if (mine.length === 0) errors.push(`${where} 例文「${ja}」にこの Chapter の語も文法もない`);
    for (const c of mine) uses.set(c, (uses.get(c) ?? 0) + 1);
    if (t.tiles.length < 2) errors.push(`${where} 例文「${ja}」が短すぎる（並べ替えにできない）`);
    built.sentences.push({ ja, en, accepted, tiles: t.tiles, words: t.words, grammar: t.grammar });
  }
  // Talks: two lines of someone's and your reply to each (docs/教材の構成.md, 3.8).
  const replied = new Set<string>();
  for (const [k, t] of (file.talks ?? []).entries()) {
    const bad = (why: string) => errors.push(`${where} 会話 ${k + 1}：${why}`);
    const sceneOk = (x: string | undefined) => !!x?.trim() && x.length <= MAX_SCENE;
    if (!(CALLERS as readonly string[]).includes(t.who)) bad(`話し手「${t.who}」がいない`);
    if (!sceneOk(t.scene)) bad(`場面は英語 1 行（${MAX_SCENE} 字まで）`);
    if (t.turns?.length !== 2) bad("やり取りは 2 回");
    const words = new Set<string>();
    const grammar: string[][] = [];
    const uses = async (ja: string) => {
      const x = await checked(ja, `会話 ${k + 1} の相手のせりふ`);
      x.words.forEach((w) => words.add(w));
      grammar.push(...x.grammar);
    };
    for (const [ja, en, reply, hint, scene] of t.turns ?? []) {
      const s = built.sentences.find((x) => x.ja === reply);
      if (!s) bad(`返事「${reply}」が例文にない`);
      else {
        s.words.forEach((w) => words.add(w));
        grammar.push(...s.grammar);
        if (s.tiles.length < 3) bad(`返事「${reply}」が短すぎる（並べ替えにできない）`);
      }
      if (replied.has(reply)) bad(`返事「${reply}」が 2 回ある`);
      replied.add(reply);
      if (!hint?.trim() || hint.length > MAX_HINT) bad(`返事「${reply}」のヒントは英語 1 行（${MAX_HINT} 字まで）`);
      if (reply.startsWith("すみません、") && !/excuse me/i.test(hint ?? "")) bad(`返事「${reply}」：「すみません」から始まる返事は、ヒントに Excuse me と書く`);
      if (scene !== undefined && !sceneOk(scene)) bad(`2 回目の場面は英語 1 行（${MAX_SCENE} 字まで）`);
      if (!en?.trim()) bad(`せりふ「${ja}」の英語がない`);
      await uses(ja);
    }
    if (!t.end?.[0]?.trim() || !t.end[1]?.trim()) bad("終わりのせりふと英語がない");
    else await uses(t.end[0]);
    (built.talks ??= []).push({ who: t.who, scene: t.scene, turns: (t.turns ?? []).map(([ja, en, reply, hint, scene]) => ({ ja, en, reply, hint, ...(scene ? { scene } : {}) })), end: { ja: t.end?.[0] ?? "", en: t.end?.[1] ?? "" }, words: [...words], grammar });
  }
  const minSentences = teachesKana ? MIN_SENTENCES_KANA : MIN_SENTENCES;
  if ((file.sentences ?? []).length < minSentences) errors.push(`${where} 例文が ${(file.sentences ?? []).length} 文（${minSentences} 文以上必要）`);
  for (const i of [...words, ...grammar]) {
    const need = i.kind === "grammar" ? MIN_USES.grammar : MIN_USES[i.tier ?? "use"];
    const n = uses.get(i.code) ?? 0;
    if (n < need) errors.push(`${where} ${i.kind === "grammar" ? "文法" : "語"}「${i.label}」が例文に ${n} 回（${need} 回以上必要）`);
  }

  // Kappa's pages: the right sentence is checked like any other; the mistake must be one part of it.
  // `what` names the kind of page in errors; `sound`: Kappa's own sentence must be good Japanese too (translations).
  const kappaRow = async (kappa: string, fix: string, alt: string, en: string, reason: string, what: string, sound = false): Promise<BuiltHomework | null> => {
    const bad = (why: string) => errors.push(`${where} ${what}「${kappa}」：${why}`);
    const ja = kappa.replace(/\[[^\]]*\]/, fix);
    // The right sentence with the fix put in: an ending said twice means the [ ] does not cover what the fix replaces
    // (行きましたした, 好きじゃありませんです, 暑いときとき).
    const twice = DOUBLED.exec(ja)?.[0] ?? doubledAtFix(kappa, fix);
    if (twice) bad(`直しを入れた文で「${twice}」が重なる（[ ] の範囲を確かめる）`);
    const t = await checked(ja, what);
    const hp = homeworkParts(kappa, fix, t.tiles);
    if (!hp) {
      bad("[ ] が1組でないか、部品に分けられない");
      return null;
    }
    const wrongText = hp.parts[hp.wrong].text;
    if (wrongText === hp.fix) bad("直す前と直したあとが同じ");
    // The broken sentence may not use words the place has not taught either (its grammar is wrong on purpose).
    const plain = kappa.replace(/[[\]]/g, "");
    const k = sound ? await checked(plain, `${what}（河童の文）`) : await tag(plain, place.seq);
    const late = k.problems.filter((x) => x.kind === "word" && x.why === "later");
    if (late.length) bad(`間違いの文に未習の語：${late.map(problemText).join("、")}`);
    // The third choice: another wrong correction, of the same part (with what the part keeps around the brackets, so the
    // sentence it makes is the one checked here: docs/依頼/app/2026-12-21_reviewからapp_宿題と翻訳と作文の誤答候補から前後の文字が消える件.md).
    const altPiece = hp.around[0] + alt + hp.around[1];
    if (altPiece === hp.fix || altPiece === wrongText) bad("違う直しが、正しい直しか河童の部品と同じ");
    const altSentence = kappa.replace(/\[[^\]]*\]/, alt);
    if (altSentence === ja) bad("違う直しの文が正しい文と同じ");
    const ka = await tag(altSentence, place.seq);
    const altLate = ka.problems.filter((x) => x.kind === "word" && x.why === "later");
    if (altLate.length) bad(`違う直しの文に未習の語：${altLate.map(problemText).join("、")}`);
    const ex = expandReason(reason, opts.explanations);
    if (ex.error) {
      bad(ex.error);
      return null;
    }
    if (ex.pair) {
      // a pair compares the right word (in the right sentence) with Kappa's (in Kappa's sentence), both taught by now
      const [a, b] = ex.pair;
      const term = (k: string) => k.split(":")[0];
      if (!ja.includes(term(a))) bad(`「${term(a)}」が正しい文にない（pair: 正しい言葉 / 河童の言葉）`);
      if (!plain.includes(term(b))) bad(`「${term(b)}」が河童の文にない（pair: 正しい言葉 / 河童の言葉）`);
      for (const k of [a, b]) {
        const [ft, fp] = opts.explanations![k].from.split("-").map(Number);
        if (ft > place.town || (ft === place.town && fp > place.number)) bad(`説明「${k}」は ${opts.explanations![k].from} で教えるので、ここではまだ使えない`);
      }
    }
    const why = ex.reason.trim();
    if (/[{}|]/.test(why)) bad("理由に { } | は使わない（ふつうの文で書く）");
    if (why.length > 160) bad("理由が長すぎる（160文字まで）");
    if (!/[.!?]$/.test(why)) bad("理由は . で終える");
    // What a right answer tests: the grammar points of the sentence that the mistake is in, else the words of the part.
    const piece = `${hp.fix}${wrongText}`;
    const grammarCodes = [...new Set(t.grammar.map((alts) => alts[0]))];
    const pieceWords = [...new Set([...(t.surfaces ?? []), ...(k.surfaces ?? [])].filter(([surface]) => surface && piece.includes(surface)).map(([, c]) => c))];
    const codes = pieceWords.length ? pieceWords : grammarCodes.length ? grammarCodes : t.words;
    return { ja: hp.ja, parts: hp.parts, wrong: hp.wrong, fix: hp.fix, alt: altPiece, en, why: why.charAt(0).toUpperCase() + why.slice(1), words: t.words, grammar: t.grammar, codes };
  };
  const isText = (x: unknown) => typeof x === "string" && !!x.trim();
  const fixShape = (row: unknown[]) => row.length === 5 && typeof row[1] === "string" && typeof row[2] === "string" && [row[0], row[3], row[4]].every(isText);

  const homework: BuiltHomework[] = [];
  const hwSeen = new Set<string>();
  for (const row of file.homework ?? []) {
    if (!Array.isArray(row) || !fixShape(row)) {
      errors.push(`${where} 宿題の形が違う：${JSON.stringify(row)}（[河童の文, 直し, 違う直し, 英語, 理由]）`);
      continue;
    }
    const [kappa, fix, alt, en, reason] = row;
    const ja = kappa.replace(/\[[^\]]*\]/, fix);
    if (hwSeen.has(ja)) errors.push(`${where} 宿題「${kappa}」：同じ文の宿題が重複している`);
    hwSeen.add(ja);
    const h = await kappaRow(kappa, fix, alt, en, reason, "宿題");
    if (h) homework.push(h);
  }
  if (homework.length) built.homework = homework;

  // Kappa's translations: the teacher's English, and Kappa's good Japanese that says something else.
  const translate: BuiltHomework[] = [];
  for (const row of file.translate ?? []) {
    if (!Array.isArray(row) || row.length !== 5 || !row.every(isText)) {
      errors.push(`${where} 翻訳の形が違う：${JSON.stringify(row)}（[先生の英語, 河童の文, 直し, 違う直し, 理由]）`);
      continue;
    }
    const [source, kappa, fix, alt, reason] = row;
    if (!/[.?!]$/.test(source.trim())) errors.push(`${where} 翻訳「${kappa}」：先生の英語は . ? ! で終える`);
    const ja = kappa.replace(/\[[^\]]*\]/, fix);
    if (hwSeen.has(ja)) errors.push(`${where} 翻訳「${kappa}」：同じ正しい文が宿題か翻訳にもある`);
    hwSeen.add(ja);
    const h = await kappaRow(kappa, fix, alt, source.trim(), reason, "翻訳", true);
    if (h) translate.push(h);
  }
  if (translate.length) built.translate = translate;

  // Kappa's essays: a few sentences, one or two with a mistake that shows only against the others.
  const essays: BuiltEssay[] = [];
  for (const e of file.essay ?? []) {
    const lines = Array.isArray(e?.lines) ? e.lines : [];
    const name = typeof e?.title === "string" ? e.title : "";
    const bad = (why: string) => errors.push(`${where} 作文「${name}」：${why}`);
    if (!name.trim() || name.length > ESSAY.title) bad(`題（title）が空か ${ESSAY.title} 字を超える`);
    if (lines.length < ESSAY.lines[0] || lines.length > ESSAY.lines[1]) bad(`${lines.length} 文（${ESSAY.lines[0]}〜${ESSAY.lines[1]} 文）`);
    const built: BuiltEssayLine[] = [];
    for (const row of lines) {
      if (Array.isArray(row) && row.length === 2 && row.every(isText)) {
        const [ja, en] = row;
        if (/[[\]]/.test(ja)) bad(`「${ja}」：間違いのある文は [河童の文, 直し, 違う直し, 英語, 理由] で書く`);
        const t = await checked(ja, "作文");
        const parts = sentenceParts(ja, t.tiles);
        if (!parts) bad(`「${ja}」を部品に分けられない`);
        else built.push({ parts, ja, en, words: t.words, grammar: t.grammar });
      } else if (Array.isArray(row) && fixShape(row)) {
        const [kappa, fix, alt, en, reason] = row as [string, string, string, string, string];
        const h = await kappaRow(kappa, fix, alt, en, reason, "作文");
        if (h) built.push({ parts: h.parts, ja: h.ja, en: h.en, words: h.words, grammar: h.grammar, mistake: { wrong: h.wrong, fix: h.fix, alt: h.alt, why: h.why, codes: h.codes } });
      } else bad(`文の形が違う：${JSON.stringify(row)}（[日本語, 英語] か [河童の文, 直し, 違う直し, 英語, 理由]）`);
    }
    const mistakes = built.filter((l) => l.mistake).length;
    if (built.length === lines.length && (mistakes < ESSAY.mistakes[0] || mistakes > ESSAY.mistakes[1])) bad(`間違いが ${mistakes} か所（${ESSAY.mistakes[0]}〜${ESSAY.mistakes[1]} か所）`);
    if (new Set(built.map((l) => l.ja)).size !== built.length) bad("同じ文が2回ある");
    essays.push({ title: name.trim(), lines: built });
  }
  if (essays.length) built.essay = essays;

  const lines = file.dialogue ?? [];
  if (lines.length < 4 || lines.length > 10) errors.push(`${where} 会話が ${lines.length} 行（4〜10 行）`);
  for (const [who, ja, en, mark] of lines) {
    const t = await checked(ja, "会話");
    // (a 4th entry marks your line: "turn" — the scene turns here, it does not answer the line before; "wrong" — a
    // mistake the scene then corrects, never practised)
    if (mark !== undefined && mark !== "turn" && mark !== "wrong") errors.push(`${where} 会話の 4 つ目は "turn" か "wrong"：${JSON.stringify(mark)}`);
    built.dialogue.push({ who, ja, en, words: t.words, grammar: t.grammar, ...(mark === "turn" ? { turn: true } : mark === "wrong" ? { wrong: true } : {}) });
  }
  if (file.call) built.call = await buildCall(file.call, where, checked, errors, "call", (text) => tag(text, place.seq));
  if (file.meet) {
    if (file.call) errors.push(`${where} 電話のある Chapter に出会いは置かない（続けて会話が二つになる）`);
    const { who, ...rest } = file.meet;
    built.meet = await buildCall({ from: who, ...rest }, where, checked, errors, "meet", (text) => tag(text, place.seq));
  }
  const questions = file.questions ?? [];
  for (const q of questions) {
    if (!Array.isArray(q) || q.length !== 4 || q.some((x) => typeof x !== "string" || !x.trim())) errors.push(`${where} 会話の質問の形が違う：${JSON.stringify(q)}（[質問, 正解, 違う答え, 違う答え]）`);
    else if (new Set(q.slice(1)).size !== 3) errors.push(`${where} 会話の質問「${q[0]}」の答えが重複している`);
  }
  if (questions.length) built.questions = questions.map(([question, right, ...wrong]) => ({ question, right, wrong }));
  if (teachesKana) {
    // Kana in teaching order; their examples and the words to read must be readable with the kana known by then.
    const kanaItems = place.items.filter((i) => i.kind === "kana");
    const knownAt = (n: 1 | 2) => knownFrom([...(opts.kanaBefore ?? []), ...kanaItems.filter((k) => (lesson.get(k.code) ?? 2) <= n)]);
    built.kana = kanaItems.map((k) => {
      const entry = file.kana?.[k.label];
      const n = lesson.get(k.code) ?? 2;
      for (const [kana] of entry?.examples ?? []) if (!canRead(kana, knownAt(n))) errors.push(`${where} かな「${k.label}」の例「${kana}」が、まだ習っていないかなを使っている`);
      return {
        code: k.code,
        label: k.label,
        script: (k.script === "katakana" ? "katakana" : "hiragana") as "hiragana" | "katakana",
        rule: !!k.rule,
        romaji: k.rule ? "" : romajiOf(k.label),
        lesson: n,
        ...(entry?.note ? { note: entry.note } : {}),
        // (a third element gives the romaji where a particle is read differently: そこは → soko wa)
        ...(entry?.examples?.length ? { examples: entry.examples.map(([kana, en, romaji]) => ({ kana, en, romaji: romaji ?? romajiOf(kana) })) } : {}),
      };
    });
    for (const k of kanaItems) if (!file.kana?.[k.label] && k.rule) errors.push(`${where} かなの決まり「${k.label}」の説明（note）がない`);
    for (const label of Object.keys(file.kana ?? {})) if (!kanaItems.some((k) => k.label === label)) errors.push(`${where} かな「${label}」はこの Chapter で教えるかなではない`);
    built.read = (file.read ?? []).map(([kana, en]) => {
      if (!canRead(kana, knownAt(2))) errors.push(`${where} 読む語「${kana}」が、まだ習っていないかなを使っている`);
      return { kana, en, romaji: romajiOf(kana) };
    });
    if ((file.read ?? []).length < 4) errors.push(`${where} 読む語（read）が ${(file.read ?? []).length} 語（4 語以上必要）`);
    // Lesson 1 teaches only letters: it needs words to read with them (and the kana from before).
    const atOne = (file.read ?? []).filter(([kana]) => canRead(kana, knownAt(1))).length;
    if (atOne < 3) errors.push(`${where} 1回目の授業で読める読む語が ${atOne} 語（3 語以上必要：1回目までのかなだけで書ける語を read に足す）`);
    built.readings = readings;
  }
  for (const w of built.words) {
    const forms = [...(written.get(w.code) ?? [])].filter((f) => f !== w.label).sort();
    if (forms.length) w.forms = forms;
    // Up to three more of this place's sentences with the word, shortest first.
    // (a lesson-1 word's card is open in lesson 1: no sentence with lesson 2's words or grammar)
    const readable = (x: BuiltSentence) => w.lesson !== 1 || !usesLesson2(x.words, x.grammar);
    const more = built.sentences.filter((x) => x.words.includes(w.code) && x.ja !== w.ja && readable(x)).sort((a, b) => a.ja.length - b.ja.length).slice(0, 3);
    if (more.length) w.more = more.map((x) => ({ ja: x.ja, en: x.en }));
  }
  // Lessons of practice alone: every word needs enough sentences not to come round in the same ones.
  if (file.practice !== undefined) {
    const practice = practiceOf(file.practice);
    if (!practice) errors.push(`${where} practice は 1〜${MAX_PRACTICE} の整数（${file.practice}）`);
    else if (teachesKana) errors.push(`${where} かなを教える Chapter に practice はまだ使えない`);
    else {
      built.practice = practice;
      for (const w of built.words) {
        const { least, aim } = practiceUses(practice, w.tier);
        const n = built.sentences.filter((x) => x.words.includes(w.code) && x.ja !== w.ja).length;
        const text = `${where} 語「${w.label}」：practice ${practice} に、カードの例文と別の例文が ${n} 文`;
        if (n < least) errors.push(`${text}（${least} 文以上必要）`);
        else if (n < aim) warnings.push(`${text}（${aim} 文が目安）`);
      }
    }
  }
  // (every town but the first is taught by the rules of lib/lesson/rules.ts: what is stored says how many lessons it takes)
  const shape = shapeOf(place.rank, place.town);
  if (shape && !teachesKana) built.practice ??= practiceFor(shape, built.words.length);
  // Warnings (not errors yet): words practised in too few sentences besides their card's example, and lessons
  // that bring many new words at once.
  for (const w of built.words) {
    const aim = AIM.otherSentences[w.tier === "know" ? "know" : "use"];
    const n = built.sentences.filter((x) => x.words.includes(w.code) && x.ja !== w.ja).length;
    if (n < aim) warnings.push(`${where} 語「${w.label}」：カードの例文と別の例文が ${n} 文（${aim} 文が目安）`);
  }
  for (const n of [1, 2] as const) {
    const fresh = built.words.filter((w) => w.lesson === n);
    if (fresh.length > AIM.newWords)
      warnings.push(`${where} ${n}回目の新しい語が ${fresh.length} 語（use ${fresh.filter((w) => w.tier !== "know").length}・know ${fresh.filter((w) => w.tier === "know").length}。${AIM.newWords} 語までが目安）`);
  }
  return { errors, warnings, built };
}

/** A word's part of speech and notes: the notes file wins over the syllabus (これ is a pronoun, not an interjection). */
function wordNote(item: PlaceItem, note?: WordNote): Partial<BuiltWord> {
  const pos = note?.pos ?? item.pos;
  return {
    ...(pos ? { pos } : {}),
    ...(note?.note ? { note: note.note } : {}),
    ...(note?.opposite?.length ? { opposite: note.opposite } : {}),
    ...(note?.related?.length ? { related: note.related } : {}),
    ...(note?.group ? { group: note.group } : {}),
  };
}

/** Endings said twice, which no right sentence has (行きましたした, 好きじゃありませんです, 泳げるようになりしました). */
export const DOUBLED = /ました(?:した|でした)|ません(?:でした)?です|ですです|でしたでした|になりしました/;
/** The same kana on both sides of where the fix goes in (暑い[とき]とき): the [ ] left out a piece the fix repeats. */
export function doubledAtFix(kappa: string, fix: string): string | null {
  const m = kappa.match(/^(.*)\[[^\]]*\](.*)$/s);
  if (!m) return null;
  const [, left, right] = m;
  for (let n = 4; n >= 2; n--) {
    const kana = (x: string) => /^[ぁ-ん]+$/.test(x);
    if (fix.length >= n && kana(fix.slice(0, n)) && left.endsWith(fix.slice(0, n))) return fix.slice(0, n).repeat(2);
    if (fix.length >= n && kana(fix.slice(-n)) && right.startsWith(fix.slice(-n))) return fix.slice(-n).repeat(2);
  }
  return null;
}

/** The limits of a phone call: how many lines and turns, and how long its English lines may be. */
export const CALL = { lines: [5, 14], turns: [3, 6], about: 80, task: 60 } as const;

/** Checks a place's phone call and makes it ready to play. Every Japanese line (the wrong answers too) may use only
 * what has been taught by the place, besides the call's own new words. */
async function buildCall(
  call: NonNullable<PlaceFile["call"]>,
  where: string,
  checked: (text: string, what: string, allow?: Set<string>) => Promise<Tagged>,
  errors: string[],
  kind: "call" | "meet" = "call",
  read: (text: string) => Promise<Tagged> = (text) => checked(text, ""),
): Promise<BuiltCall | undefined> {
  const from = call.from as Caller;
  // The messages say 電話 for a call and 出会い for a meeting; the rules are the same.
  const err = (m: string) => errors.push(kind === "call" ? m : m.replaceAll("電話をかける人", "出会う妖怪").replaceAll("電話の相手", "出会う相手").replaceAll("電話", "出会い"));
  const allowed: readonly Caller[] = kind === "call" ? CALLERS : MEETERS;
  if (!allowed.includes(from)) err(`${where} 電話をかける人「${call.from}」がいない（${allowed.join("・")}）`);
  if (!call.about?.trim() || call.about.length > CALL.about) err(`${where} 電話の about が空か ${CALL.about} 字を超える`);
  const fresh = Object.entries(call.new ?? {});
  for (const [word, meaning] of fresh) if (!word.trim() || !meaning?.trim()) err(`${where} 電話の新しい語「${word}」の意味がない`);
  const allow = new Set(fresh.map(([w]) => w));
  const rows = call.lines ?? [];
  const turns = rows.filter((r) => r[0] === "you").length;
  if (rows.length < CALL.lines[0] || rows.length > CALL.lines[1]) err(`${where} 電話が ${rows.length} 行（${CALL.lines[0]}〜${CALL.lines[1]} 行）`);
  if (turns < CALL.turns[0] || turns > CALL.turns[1]) err(`${where} 電話であなたが話すのが ${turns} 回（${CALL.turns[0]}〜${CALL.turns[1]} 回）`);
  if (rows.length && (rows[0][0] === "you" || rows[rows.length - 1][0] === "you")) err(`${where} 電話は相手が話し始め、相手が話し終える`);
  const lines: BuiltCallLine[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row[0] === "you") {
      const [, ja, task, accepted, wrong] = row as [string, string, string, string[], string[]];
      if (row.length !== 5 || typeof ja !== "string" || typeof task !== "string" || !Array.isArray(accepted) || !Array.isArray(wrong)) {
        err(`${where} 電話の行の形が違う：${JSON.stringify(row)}（["you", 答え, 何を言うか, [ほかに正しい答え], [違う答え, 違う答え]]）`);
        continue;
      }
      if (rows[i - 1]?.[0] === "you") err(`${where} 電話であなたが続けて話す：「${ja}」`);
      if (!task.trim() || task.length > CALL.task || !/[.?!]$/.test(task)) err(`${where} 電話の「${ja}」の task は ${CALL.task} 字以内の英語の文（. で終わる）`);
      if (wrong.length !== 2 || new Set([ja, ...accepted, ...wrong]).size !== 3 + accepted.length) err(`${where} 電話の「${ja}」の違う答えは、答えと別の 2 つ`);
      const answers = [ja, ...accepted];
      const readings: string[] = [];
      for (const a of answers) {
        const t = await checked(a, kind === "call" ? "電話の答え" : "出会いの答え", allow);
        if (t.readings?.length) readings.push((t.reading ?? t.readings.join("")));
      }
      const wrongReadings: string[] = [];
      for (const w of wrong) {
        const t = await checked(w, kind === "call" ? "電話の違う答え" : "出会いの違う答え", allow);
        if (t.readings?.length) wrongReadings.push((t.reading ?? t.readings.join("")));
      }
      // a part of the line that every answer says (見てみます of ありがとう。見てみます。): saying the rest is not enough
      const parts = (s: string) => s.split(/[。、！？!?]/).map((p) => p.trim()).filter(Boolean);
      const needs: [string, string][] = [];
      for (const part of parts(ja).filter((p) => p.length >= 3 && answers.every((a) => parts(a).includes(p)))) {
        const t = await read(part);
        needs.push([part, t.readings?.length ? (t.reading ?? t.readings.join("")) : part]);
      }
      lines.push({ who: "you", ja, task, answers: [...new Set([...answers, ...readings])], wrong, wrongSaid: [...new Set([...wrong, ...wrongReadings])], ...(needs.length ? { needs } : {}) });
    } else {
      const [who, ja, en] = row as string[];
      if (row.length !== 3 || [who, ja, en].some((x) => typeof x !== "string" || !x.trim())) {
        err(`${where} 電話の行の形が違う：${JSON.stringify(row)}（[話す人, 日本語, 英語]）`);
        continue;
      }
      if (who !== call.from) err(`${where} 電話の「${ja}」を話すのが「${who}」（電話の相手は ${call.from} だけ）`);
      await checked(ja, kind === "call" ? "電話" : "出会い", allow);
      lines.push({ who: from, ja, en });
    }
  }
  for (const [word] of fresh) if (!rows.some((r) => r.some((x) => typeof x === "string" && x.includes(word)))) err(`${where} 電話の新しい語「${word}」が電話の中にない`);
  if (!lines.length) return undefined;
  return { from, about: call.about, new: fresh.map(([word, meaning]) => ({ word, meaning })), lines };
}
