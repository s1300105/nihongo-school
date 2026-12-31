/**
 * The lessons of a place, eight on three squares or three to five on one, in one fixed shape (docs/教材の構成.md, 3.5; the user, 2026-12-25): every
 * place asks the same kinds of question in the same order, and the student makes more of the answers
 * on each square — about 70, 70 and 85 in 100. Every town but the first (./rules.ts, with the numbers). Where a question cannot be
 * made from one sentence, another sentence is taken, not another kind of question. The first time through, a few
 * questions on earlier places' words are the student's own; the rest is the same for everyone. Pure and seeded.
 */
import type { BuiltSentence, BuiltTalk, BuiltWord } from "@/lib/syllabus/content";
import { chance, isCommon, supportRates } from "@/lib/syllabus/support";
import { type Exercise, isGraded, type Line, rng, shuffle } from "./build";
import { KANJI } from "./kit";
import { pickWaiting } from "./mix";
import { lessonOrder } from "./order";
import { aimsOf, type BuiltLesson, cardOf, shownWrong, SPEAKER } from "./place";
import { partsOf, passedBy, type PracticeInput, unmetIn, usedIn } from "./practice";
import { practised, readsSentence } from "./readable";
import { recallRun } from "./recall";
import { RECENT } from "./rules";
import { plain } from "./tiles";

/** The kinds of question made from one sentence. */
type Ask = "meaning" | "hear" | "reading" | "gap" | "build" | "heardBuild" | "type";
/** ... and those made from several, or from words. */
type Kind = Ask | "say" | "recall" | "match" | "talk";
/** A row of questions of one kind: how many, and how many of them are the student's own (words of earlier places). */
type Row = readonly [kind: Kind, n: number, own?: number];

/** A lesson's questions in the order they are asked, written short: one letter for each (LETTER), a capital for one of
 * the student's own. */
const LETTER: Record<string, Kind> = { m: "meaning", h: "heardBuild", r: "reading", g: "gap", b: "build", y: "type", s: "say", q: "recall", t: "talk" };
const row = (order: string): readonly Row[] => [...order.replaceAll(" ", "")].map((c) => [LETTER[c.toLowerCase()], 1, Number(c !== c.toLowerCase())] as const);

/** The lessons with nothing new, by their place in the order they are played (the others bring new words: ./rules.ts).
 * The kinds take turns, so that none comes twice in a row and something to make comes from the second question on
 * (the user, 2026-12-31: three or four of one kind in a row felt like one kind after another). Squares 1 and 2 have the
 * same kinds in the same order, as each brings words of its own (2026-12-27); the share of the student's own is PAST's
 * for the square. */
export const ROWS: Record<number, readonly Row[]> = {
  3: row("mbrhy Bqh Mbsgy Hbr Byb s"),
  6: row("mbrHy Bqh MbsgY hbR byB s"),
  // Square 3
  7: row("mbYHq BybhsY MBGy Hb YB s"),
  8: row("qBhyBs HB GY bHBs Bq"), // (then the scene)
};

/** The lesson that ends a place of three to five lessons: the kinds of the eighth, with fewer questions of the student's own
 * (five in sixteen), as the place's words have had no other lesson of practice. */
const SHORT_LAST = row("qbhyBs hb GY bHbs Bq"); // (then the scene)

/** The same lessons at a place with talks: a talk is two questions, put in order like the ones it stands for (the user,
 * 2026-12-29: 3, 3, 4 and 3 talks). As many questions as above: 20, 19 with the scene. As many of them are the student's
 * own on squares 1 and 2; on square 3 all those of one sentence but the talks, which is a little less than PAST's half. */
const TALK_ROWS: Record<number, readonly Row[]> = {
  3: row("mtrhyq tMHsyg trHY s"),
  6: row("mtrHyq tMhsYg tRHY s"),
  7: row("MtYHt qYMt HsGt YH s"),
  8: row("qtHsYt GHYt sHq"),
};
/** How many talks each of them has, in the order they are played. */
export const TALKS = [3, 6, 7, 8].map((n) => [n, TALK_ROWS[n].filter(([kind]) => kind === "talk").length] as const);

/** SHORT_LAST with talks: three, and two in the lesson before it (the user, 2026-12-31). As many questions as without: in
 * the lesson before, which brings the last new words, they stand for two of its sentences built and two earlier words'. */
const SHORT_TALKS = row("qthyBs tGY tHsq");
const TALKS_BEFORE_LAST = 2;
/** The lessons of a place that have talks, and how many. */
export const talksOf = (lessons: number): readonly (readonly [n: number, count: number])[] =>
  lessons >= 8 ? TALKS : [[lessons - 1, TALKS_BEFORE_LAST], [lessons, SHORT_TALKS.filter(([kind]) => kind === "talk").length]];

/** Sentences said aloud in one question, and words in one match. */
const SAY_EACH = 3;
const PAIRS = 4;
/** The questions a new word has at least in its lesson. */
const ASKED = 4;
/** Words that can be asked to be written: not those to know only. */
const canWrite = (w: BuiltWord) => w.tier !== "know" && !/[〜A-Za-z0-9０-９]/.test(w.label);
/** Earlier words' questions at the end of a lesson with new words. */
const REVIEW: readonly Ask[] = ["build", "heardBuild", "build"];
/** The fewest pieces of a sentence to be put in order, and how many it has best once its words are known: the shortest
 * sentences are much the same (the user, 2026-12-27). */
const PIECES = 3;
const BEST = 5;
/** Lessons a sentence of an earlier place waits for before it may come again, where another has the same word. */
const TURNS = 5;

export type SetInput = Omit<PracticeInput, "index" | "practice" | "upTo"> & { lesson: number };

type Here = { place: { content: Pick<PracticeInput["place"]["content"], "practice"> } };
/** A place's lessons in the order they are played: eight, or three to five (./rules.ts, shareOut). */
const orderOf = ({ place }: Here) => lessonOrder(place.content.practice);

export function buildSetLesson(input: SetInput): BuiltLesson {
  const n = orderOf(input).indexOf(input.lesson) + 1;
  const base: PracticeInput = { ...input, index: 0, practice: input.place.content.practice ?? 0, ...(input.lesson === 3 ? {} : { upTo: input.lesson }) };
  // (everyone's part is made without looking at the student, but for one who never met a word of an earlier place, having
  // skipped it: a lesson of practice brings no word, so they get other sentences there. The user, 2026-12-27)
  const avoid = without(base, n);
  const all = everyones(avoid ? { ...base, place: avoid.place } : base, n, avoid?.words);
  const lesson = fillOwn(base, n, all);
  if (!input.firstTime || avoid) lesson.shared.fill(false);
  const cards = passedBy(base, lesson, wordSteps(lesson));
  return {
    exercises: [...cards.exercises, ...lesson.exercises],
    tested: [...cards.tested, ...lesson.tested],
    shared: [...cards.exercises.map(() => false), ...lesson.shared],
    items: [...cards.items, ...lesson.items],
  };
}

/** What a reply may be, beside the sentence itself: as right without its 「すみません、」 (the user, 2026-12-29) or its
 * 「私は」, with the two of 「AですかBですか」 the other way round, and each thing asked for with ください or with
 * おねがいします (one of each too: both can be among the tiles). */
export function replyForms(accepted: readonly string[]): string[] {
  const forms = (one: string) => {
    const asked = [one, one.replace(/おねがいします。$/, "ください。"), one.replace(/ください。$/, "おねがいします。"), one.replace(/^(.+?は)(.+)ですか、(.+)ですか。$/, "$1$3ですか、$2ですか。")];
    const bare = asked.flatMap((a) => [a, a.replace(/^すみません、/, "")]);
    return [...new Set(bare.flatMap((a) => [a, a.replace(/^(すみません、)?私は/, "$1")]))];
  };
  const whole = (a: string) => (a.match(/[^。]+。?/g) ?? [a]).reduce<string[]>((said, one) => said.flatMap((s) => forms(one).map((f) => s + f)), [""]);
  return [...new Set(accepted.flatMap(whole))];
}
/** What the student can read in lesson `n`: the earlier places' items, and those the lessons before it brought. */
const readBy = (base: Pick<PracticeInput, "before" | "place">, n: number): ReadonlySet<string> => {
  const done = orderOf(base).slice(0, n);
  const { words, grammar } = base.place.content;
  return new Set([...base.before, ...[...words, ...grammar].filter((x) => done.includes(x.lesson)).map((x) => x.code)]);
};

/** The place's talks lesson `n` has (talksOf), as many as the student can read by then: a talk is
 * in one lesson only, in lesson 6 first one with a word of square 2 (docs/教材の構成.md, 3.8). */
function talksIn(input: Pick<PracticeInput, "before" | "place">, n: number, avoid: ReadonlySet<string>): BuiltTalk[] {
  let left = input.place.content.talks ?? [];
  const square1 = readBy(input, 3);
  for (const [at, count] of talksOf(orderOf(input).length)) {
    const known = readBy(input, at);
    const can = left.filter((t) => readsSentence(t, known)).sort((a, b) => (at === 6 ? Number(readsSentence(a, square1)) - Number(readsSentence(b, square1)) : 0));
    const mine = can.slice(0, count);
    if (at === n) return mine.filter((t) => !t.words.some((c) => avoid.has(c)));
    left = left.filter((t) => !mine.includes(t));
  }
  return [];
}

/** The fewest sentences of the place a lesson of practice is made of, and how many to choose from for each question of
 * the student's own, for those with a word never met to be left out. */
const ENOUGH = 40;
const CHOICE = 3;

/** For a lesson with nothing new: the words of earlier places the student never met, and the place without the sentences
 * that have them (null: there are none). The words of a place skipped whole too, which come without a card
 * (gonePast), while enough sentences are left without them. A word the place's scene has is shown first all the same (passedBy). */
function without(base: PracticeInput, n: number): { place: PracticeInput["place"]; words: ReadonlySet<string> } | null {
  const { place } = base;
  const lesson = orderOf(base)[n - 1];
  if (place.content.words.some((w) => w.lesson === lesson)) return null;
  const own = new Set(place.content.words.map((w) => w.code));
  const leftBy = (words: ReadonlySet<string>) => place.content.sentences.filter((s) => !s.words.some((c) => words.has(c)));
  const never = new Set(base.earlier.flatMap((p) => p.content.words).map((w) => w.code).filter((c) => !own.has(c) && !base.seen.get(c)));
  const some = new Set(unmetIn(base).map((w) => w.code).filter((c) => !own.has(c)));
  const words = leftBy(never).length >= ENOUGH ? never : some;
  return words.size ? { place: { ...place, content: { ...place.content, sentences: leftBy(words) } }, words } : null;
}

/** What the place's lessons before this one asked: each word, each sentence, and each word written. */
type Before = { asked: Map<string, number>; used: ReadonlyMap<string, number>; typed: Map<string, number>; helped: Map<string, number> };
const count = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);

/** What was asked by the end of each lesson, by the place's sentences (the copy the server keeps) and the dice: a lesson
 * needs all those before it. Everyone's part is the same for all, so it is counted once. */
const history = new WeakMap<object, Map<string, Before>>();

/** Everyone's part of lesson `n` (from 1), after what the lessons before it asked. */
function everyones(base: PracticeInput, n: number, avoid?: ReadonlySet<string>): Slot[] {
  const lesson = orderOf(base)[n - 1];
  // (played again, the sentences the student has had least come first; the first time through, everyone's are the same, and
  // none of them has been asked but in the lessons before)
  const past = askedBefore(base, n);
  const before = !base.firstTime && base.asked?.size ? { ...past, used: base.asked } : past;
  const input: PracticeInput = { ...base, back: undefined, upTo: lesson === 3 ? undefined : lesson };
  return base.place.content.words.some((w) => w.lesson === lesson) ? newWords(input, lesson, before) : practice(input, n, before, avoid);
}

function askedBefore(base: PracticeInput, n: number): Before {
  if (n <= 1) return { asked: new Map(), used: new Map(), typed: new Map(), helped: new Map() };
  const { sentences } = base.place.content;
  const key = [n, base.seed, base.before.size, ...base.earlier.map((p) => p.seq)].join();
  const kept = history.get(sentences) ?? new Map<string, Before>();
  history.set(sentences, kept);
  const made = kept.get(key);
  if (made) return made;
  const last = askedBefore(base, n - 1);
  const used = new Map(last.used);
  const out: Before = { asked: new Map(last.asked), used, typed: new Map(last.typed), helped: new Map(last.helped) };
  const byText = new Map([base.place, ...base.earlier].flatMap((p) => p.content.sentences).map((s) => [s.ja, s] as const));
  for (const m of everyones({ ...base, firstTime: true }, n - 1)) {
    if (!("x" in m)) continue;
    for (const c of m.tests) count(out.asked, c);
    if (m.x.kind === "type") for (const c of m.tests) count(out.typed, c);
    const ja = sentenceOf(m.x);
    if (ja) count(used, ja);
    for (const c of new Set(byText.get(ja ?? "")?.words)) count(out.helped, c);
  }
  kept.set(key, out);
  return out;
}

/** How worn the supporting words of a sentence are (lib/syllabus/support.ts), from 0: how often each word of an earlier
 * place came in the sentences of the places since, and in this place's questions (`helped`), at the most WORN each. One
 * with none but everyday words is as worn as can be: it brings nothing back. */
const WORN = 6;
/** How much that counts beside the rest of a sentence's score. */
const WEAR = 0.5;
function wearOf(input: PracticeInput, parts: Parts, helped: ReadonlyMap<string, number>) {
  const { place, earlier } = input;
  const { own, words } = parts;
  // (played again, it is the student's own: how often they met those words)
  if (!input.firstTime) {
    const metOf = metBy(input, parts, helped);
    return (s: BuiltSentence): number => WORN * (1 - chance(metOf(s)));
  }
  const rates = supportRates([...earlier].sort((a, b) => a.seq - b.seq).concat(place).map((p) => p.content));
  return (s: BuiltSentence): number => {
    const support = [...new Set(s.words)].filter((c) => !own.has(c) && words.has(c) && !isCommon(words.get(c)!));
    if (!support.length) return WORN;
    return sum(support.map((c) => Math.min(WORN, (rates.get(c)?.rate ?? 0) + (helped.get(c) ?? 0)))) / support.length;
  };
}

/** How often the student met a sentence's supporting words, beside the meetings to aim for with each (1: as often as
 * that), on the average, with the times they come in this place (`helped`). One missed lately counts as never met. One with
 * none but everyday words counts as met MOST_MET times as often: it brings nothing back. `but`: the main word. */
const MOST_MET = 3;
function metBy({ place, earlier, back, seen, missed }: PracticeInput, { own, words }: Parts, helped: ReadonlyMap<string, number>) {
  const aims = aimsOf([...(back ?? []), ...earlier, place]);
  return (s: BuiltSentence, but?: string): number => {
    const support = [...new Set(s.words)].filter((c) => c !== but && !own.has(c) && words.has(c) && !isCommon(words.get(c)!));
    if (!support.length) return MOST_MET;
    return sum(support.map((c) => ((missed?.has(c) ? 0 : (seen.get(c) ?? 0)) + (helped.get(c) ?? 0)) / (aims.get(c) ?? 1))) / support.length;
  };
}

/** A sentence without its nouns, particles and question: 卵は好きですか and 魚も好きですか ask the same thing again. */
const frames = new WeakMap<BuiltSentence, string>();
function frameOf(s: BuiltSentence, words: ReadonlyMap<string, BuiltWord>): string {
  const made = frames.get(s);
  if (made !== undefined) return made;
  const frame = s.words
    .flatMap((c) => words.get(c) ?? [])
    .filter((w) => /^(noun|pronoun|number)/.test(w.pos ?? ""))
    .sort((a, b) => b.label.length - a.label.length)
    .reduce((ja, w) => ja.replaceAll(w.label, "＿"), plain(s.ja))
    .replace(/＿[はがもをの]/g, "＿")
    .replace(/＿+/g, "＿")
    .replace(/か?[。？]*$/, "");
  frames.set(s, frame);
  return frame;
}

type Parts = ReturnType<typeof partsOf>;
/** A question, what it counts as met, and what its answer tests. */
type Made = { x: Exercise; items: readonly string[]; tests: readonly string[] };
/** A place kept for a question of the student's own. */
type Slot = Made | { own: Ask };

/** A question of this kind on this sentence (`only`: the word to be typed or read; `hint`: what a reply is made from), or null when there is none. */
function ask({ kit, words, codesOf, own }: Parts, kind: Ask, s: BuiltSentence, only?: BuiltWord, hint?: string): Made | null {
  const codes = codesOf(s);
  const whole = (x: Exercise | null): Made | null => (x && !("options" in x && x.options.length < 3) ? { x, items: codes, tests: codes } : null);
  const onWord = (make: (w: BuiltWord) => Exercise | null): Made | null => {
    // (this place's words first)
    const mine = only ? [only] : [...new Set(s.words)].flatMap((c) => words.get(c) ?? []).sort((a, b) => Number(own.has(b.code)) - Number(own.has(a.code)));
    for (const w of mine) {
      kit.focus(s.ja);
      const x = make(w);
      kit.focus(null);
      if (x && sentenceOf(x) === s.ja) return { x, items: codes, tests: [w.code] };
    }
    return null;
  };
  switch (kind) {
    case "meaning":
      return whole(kit.sentenceMeaning(s));
    case "hear":
      return whole(kit.heardMeaning(s));
    case "gap":
      return whole(kit.fillOf(s, "particle") ?? kit.fillOf(s, "word"));
    case "build":
    case "heardBuild":
      return s.tiles.length >= PIECES ? whole(kit.build(s, kind === "heardBuild", hint)) : null;
    case "reading":
      return onWord((w) => kit.readingOf(w));
    case "type":
      // (words to know only are never asked to be written)
      return onWord((w) => (w.tier === "know" ? null : kit.typeOf(w)));
  }
}

/** The sentence a question is on. */
export const sentenceOf = (x: Exercise): string | undefined =>
  x.kind === "choice" ? x.prompt : x.kind === "build" ? x.answer : x.kind === "comprehend" ? x.lines[0]?.ja : x.kind === "intro" ? x.phrase.exampleJa : "say" in x ? x.say : undefined;

/** A word of an earlier place never met, after its card: the same steps as a new word's — its meaning, then a sentence
 * with it heard and another built — before the lesson goes on to other sentences (the user, 2026-12-27: あなた was shown,
 * and came in a sentence only ten questions later). Sentences the lesson has not are taken first. */
const wordSteps =
  (lesson: BuiltLesson) =>
  (parts: Parts, w: BuiltWord, known: ReadonlySet<string>): Made[] => {
    const inLesson = new Set(lesson.exercises.map((x) => plain(sentenceOf(x) ?? "")));
    const pool = [...parts.mine, ...parts.old]
      .filter((s) => s.words.includes(w.code) && readsSentence(s, known))
      .sort((a, b) => Number(inLesson.has(plain(a.ja))) - Number(inLesson.has(plain(b.ja))) || a.tiles.length - b.tiles.length);
    const out: Made[] = [{ x: parts.kit.meaningAlone(w, true), items: [w.code], tests: [w.code] }];
    const taken = new Set<string>();
    for (const kind of ["heardBuild", "build"] as const)
      for (const s of pool) {
        const m = taken.has(plain(s.ja)) ? null : ask(parts, kind, s);
        if (!m) continue;
        taken.add(plain(s.ja));
        out.push(m);
        break;
      }
    return out;
  };

const diceOf = (input: PracticeInput, n: number, extra = 0) => rng((input.seed + extra) * 211 + input.place.seq * 17 + n);

const sayOf = (ss: readonly BuiltSentence[], codesOf: Parts["codesOf"]): Made => ({
  x: { kind: "say", unit: "sentence", items: ss.map((s) => ({ text: s.ja, en: s.en, answers: [s.ja, ...s.accepted] })) },
  items: ss.flatMap(codesOf),
  tests: [],
});

const matchOf = (ws: readonly BuiltWord[], rand: () => number): Made | null => {
  const pick = ws.filter((w, i, all) => all.findIndex((o) => o.meaning === w.meaning || o.label === w.label) === i).slice(0, PAIRS);
  if (pick.length < 2) return null;
  const pairs = shuffle(pick, rand).map((w) => ({ ja: w.label, en: w.meaning, code: w.code, ...(KANJI.test(w.label) && w.reading !== w.label ? { reading: w.reading } : {}) }));
  return { x: { kind: "match", pairs }, items: pick.map((w) => w.code), tests: [] };
};

/** A talk as its two questions, or null where they cannot be asked. */
function talkOf(parts: Parts, t: BuiltTalk): Made[] | null {
  const name = SPEAKER[t.who] ?? t.who;
  const made = t.turns.flatMap((x, i) => {
    const s = parts.mine.find((m) => m.ja === x.reply);
    const m = s && ask(parts, "build", s, undefined, x.hint);
    if (!m || m.x.kind !== "build") return [];
    const before = t.turns.slice(0, i).flatMap((b) => [{ name, ja: b.ja }, { name: "You", ja: b.reply }]);
    const scene = i ? x.scene : t.scene;
    return [{ ...m, x: { ...m.x, accepted: replyForms(m.x.accepted), cue: { name, ja: x.ja, en: x.en, hint: x.hint, before, ...(scene ? { scene } : {}), ...(i + 1 < t.turns.length ? { goesOn: true } : { end: t.end }) } } }];
  });
  return made.length === 2 ? made : null;
}

/** A lesson with new words (its number). Each new word: its card, its meaning, a sentence with it heard, a sentence with it built — of words
 * known by then alone. The cards come each time the lesson is played: it is the lesson of these words, and without them
 * it would not look so (the user, 2026-12-26). Then the new grammar, each point in a sentence whose meaning is asked; its words said from their English, a gap, sentences
 * built, a word written, some sentences said aloud; last, earlier words. */
function newWords(input: PracticeInput, n: number, before: Before): Slot[] {
  const rand = diceOf(input, n);
  const parts = partsOf(input, rand);
  const { here, taught, words, mine, old, kit, codesOf } = parts;
  // (what is said in its talks is kept for them, but for a new word with no other sentence)
  const talks = talksIn(input, orderOf(input).indexOf(n) + 1, new Set());
  const inTalk = new Set(talks.flatMap((t) => t.turns.map((x) => x.reply)));
  const kept = (s: BuiltSentence) => (inTalk.has(s.ja) ? 10 : 0);
  const fresh = here.words.filter((w) => w.lesson === n);
  const points = here.grammar.filter((g) => g.lesson === n);
  const known = new Set([...taught].filter((c) => !fresh.some((w) => w.code === c) && !points.some((g) => g.code === c)));
  kit.only((s) => readsSentence(s, known), known);
  const out: Slot[] = [];
  const used = new Map(before.used);
  const alike = new Map<string, number>();
  const helped = new Map(before.helped);
  const wear = wearOf(input, parts, helped);
  const use = (m: Made) => {
    out.push(m);
    kit.shown(m.x);
    const ja = sentenceOf(m.x);
    const s = ja ? [...mine, ...old].find((x) => x.ja === ja) : undefined;
    if (ja) count(used, ja);
    if (s) count(alike, frameOf(s, words));
    for (const c of new Set(s?.words)) count(helped, c);
  };
  /** The sentences on the last screens. */
  const justShown = () => out.slice(-2).map((m) => ("x" in m ? plain(sentenceOf(m.x) ?? "") : ""));
  /** The sentence least used and not on the last screens, least like those before it, then the shortest that can be
   * asked so (`best`: the nearest to that many pieces). */
  const from = (pool: readonly BuiltSentence[], kind: Ask, codes: (s: BuiltSentence) => string[] = codesOf, best = 0): Made | null => {
    const last = justShown();
    const order = pool
      .map((s) => ({ s, again: Number(last.includes(plain(s.ja))), at: 100 * ((used.get(s.ja) ?? 0) + kept(s)) + 5 * (alike.get(frameOf(s, words)) ?? 0) + Math.abs(s.tiles.length - best) + 4 * WEAR * wear(s) + 2 * rand() }))
      .sort((a, b) => a.again - b.again || a.at - b.at);
    for (const { s } of order) {
      const m = ask(parts, kind, s);
      if (m) return { ...m, items: codes(s), tests: codes(s) };
    }
    return null;
  };
  // (new grammar is first met in a sentence whose meaning is asked, its English among the choices)
  const brought = new Set<string>();
  const ofLesson = points.map((g) => g.code);
  const bring = (s: readonly string[]) => {
    for (const c of s) if (ofLesson.includes(c)) known.add(c), brought.add(c);
  };
  // Words whose sentence to build is only the one just read and heard (これは何ですか): it would be copied from the last
  // screen, so it is built after the next word's questions instead.
  let later: BuiltWord[] = [];
  const buildWith = (w: BuiltWord, must: boolean): boolean => {
    const readable = (ss: readonly BuiltSentence[]) => ss.filter((s) => s.words.includes(w.code) && readsSentence(s, known));
    const withWord = readable(mine).some((s) => s.tiles.length >= PIECES) ? readable(mine) : [...readable(mine), ...readable(old)];
    const m = from(withWord, "build", (s) => practised(s, known));
    if (m && !must && justShown().includes(plain(sentenceOf(m.x) ?? ""))) return false;
    if (m) use(m);
    return true;
  };
  // One of its words written, in a sentence of its own; `now`: only with what is known so far.
  const write = (ws: readonly BuiltWord[], now = false): Made | null => {
    // (last one that differs from those just shown in its nouns alone: the word could be copied from them)
    const last = mine.filter((s) => justShown().includes(plain(s.ja))).map((s) => frameOf(s, words));
    const again = (s: BuiltSentence) => Number(last.includes(frameOf(s, words)));
    for (const w of ws.filter(canWrite))
      for (const s of mine.filter((x) => x.words.includes(w.code) && (!now || readsSentence(x, known))).sort((a, b) => again(a) - again(b) || kept(a) - kept(b) || (used.get(a.ja) ?? 0) - (used.get(b.ja) ?? 0))) {
        const m = justShown().includes(plain(s.ja)) ? null : ask(parts, "type", s, w);
        if (m) return m;
      }
    return null;
  };
  const put = (m: Made | null): boolean => {
    if (m) use(m);
    return !!m;
  };
  let [wrote, gapped] = [false, false];
  fresh.forEach((w, i) => {
    known.add(w.code);
    const readable = (ss: readonly BuiltSentence[], by: ReadonlySet<string> = known) => ss.filter((s) => s.words.includes(w.code) && readsSentence(s, by));
    const now = (s: BuiltSentence) => practised(s, known);
    // (its example has no grammar of this lesson: that is met in a sentence whose meaning is asked)
    use({ x: cardOf(kit, w, i, false).x, items: [w.code], tests: [] });
    // Its meaning: of the word alone; or, when nothing can be built with it but by this lesson's grammar (これ), of such a
    // sentence, which brings the grammar with it.
    const buildable = [...readable(mine), ...readable(old)].some((s) => s.tiles.length >= PIECES);
    const withPoint = buildable ? null : from(readable(mine, new Set([...known, ...ofLesson])).filter((s) => s.tiles.length >= PIECES), "meaning");
    if (withPoint) {
      use(withPoint);
      bring(withPoint.items);
    } else use({ x: kit.meaningAlone(w, true), items: [w.code], tests: [w.code] });
    const withWord = readable(mine).some((s) => s.tiles.length >= PIECES) ? readable(mine) : [...readable(mine), ...readable(old)];
    // (heard and put in order; but where its only such sentence was just read, chosen by its meaning)
    const last = justShown();
    const heard = (withWord.some((s) => s.tiles.length >= PIECES && !last.includes(plain(s.ja))) ? from(withWord, "heardBuild", now) : null) ?? from(withWord, "hear", now);
    if (heard) use(heard);
    later = [...later, w].filter((x) => !buildWith(x, false));
    // (between the words, something harder on those before: the first one written, then a gap)
    if (i === 1) wrote = put(write([fresh[0]], true));
    if (i === 2) gapped = put(from(mine.filter((s) => readsSentence(s, known) && s.words.some((c) => fresh.slice(0, 2).some((x) => x.code === c))), "gap", (s) => practised(s, known)));
  });
  for (const w of later) buildWith(w, true);
  kit.only(null);

  for (const g of points) {
    if (brought.has(g.code)) continue;
    const m = from(mine.filter((s) => codesOf(s).includes(g.code)), "meaning");
    if (m) use(m);
    // (a point no sentence of the place has yet is met all the same: it is in the student's grammar from now on)
    else if (out.length) out[out.length - 1] = { ...(out[out.length - 1] as Made), items: [...(out[out.length - 1] as Made).items, g.code] };
    bring(m?.items ?? []);
  }
  // Its words said from their English (with words before them, when they are few), or matched where too few can be.
  const sayable = [...words.values()].filter((w) => known.has(w.code));
  const recall = () => {
    const run = recallRun([...shuffle(fresh, rand), ...shuffle(here.words.filter((w) => known.has(w.code) && !fresh.includes(w)), rand), ...shuffle(sayable.filter((w) => !parts.own.has(w.code)), rand)], sayable);
    return run ? { x: run.x, items: run.codes, tests: [] } : matchOf(shuffle(fresh, rand), rand);
  };
  // The sentences with this lesson's words and grammar, those not read yet first.
  const lessons = new Set([...fresh, ...points].map((x) => x.code));
  const pool = mine.filter((s) => codesOf(s).some((c) => lessons.has(c)));
  // (first those whose word has been asked least: いくら can be neither said from its English nor written; `n`: with that
  // many such words)
  const behind = (n = 1) => {
    const timesOf = (w: BuiltWord) => out.filter((m) => "x" in m && m.tests.includes(w.code)).length;
    const short = fresh.filter((w) => timesOf(w) < ASKED);
    return pool.filter((s) => short.filter((w) => s.words.includes(w.code)).length >= n);
  };
  // (where no word of it is to be written, one of the place's from before)
  const older = here.words.filter((w) => known.has(w.code) && !fresh.includes(w));
  const between: (() => Made | null)[] = [
    recall,
    ...(gapped ? [] : [() => from(behind(), "gap") ?? from(pool, "gap")]),
    ...(wrote ? [] : [() => write([...shuffle(fresh, rand), ...shuffle(older, rand)]) ?? from(pool, "gap")]),
  ];
  // Sentences built, with the other questions between them; where those have run out, every other one is heard.
  const built: BuiltSentence[] = [];
  const isBuild = () => {
    const last = out.at(-1);
    return !!last && "x" in last && last.x.kind === "build" && !last.x.say;
  };
  const told = talks.flatMap((t) => talkOf(parts, t) ?? []);
  for (let k = Math.max(2, Math.round(fresh.length - 2 + (2 * points.length) / 3)) - Math.floor(told.length / 2); k > 0; k--) {
    if (isBuild() && between.length) put(between.shift()!());
    const kind = isBuild() ? "heardBuild" : "build";
    const m = from(behind(2), kind, codesOf, BEST) ?? from(behind(), kind, codesOf, BEST) ?? from(pool, kind, codesOf, BEST);
    if (!m) break;
    use(m);
    built.push(mine.find((s) => s.ja === sentenceOf(m.x))!);
  }
  for (const make of between) put(make());
  // (its talks, with what is said aloud between them; with none built, some of the replies are)
  told.slice(0, 2).forEach(use);
  const aloud = [...built, ...mine.filter((s) => told.some((m) => sentenceOf(m.x) === s.ja))].slice(0, built.length > 1 ? Math.min(built.length, SAY_EACH) : told.length ? 2 : 1);
  if (aloud.length) use(sayOf(aloud, codesOf));
  told.slice(2).forEach(use);
  return [...out, ...REVIEW.slice(Math.floor(told.length / 2)).map((own) => ({ own }))];
}

/** The lessons with nothing new, by their rows. */
function practice(input: PracticeInput, n: number, before: Before, avoid: ReadonlySet<string> = new Set()): Slot[] {
  const rand = diceOf(input, n);
  const parts = partsOf(input, rand);
  const { here, words, mine, kit, codesOf, taught } = parts;
  // The place's sentences: those that bring the words asked least, no sentence again while another has the word, nor one
  // that says much the same, and none of the very short ones first.
  const queue: BuiltSentence[] = [];
  /** The word each was put there for: the one asked least. */
  const mainOf = new Map<BuiltSentence, string>();
  const asked = new Map(before.asked);
  const alike = new Map<string, number>();
  const helped = new Map(before.helped);
  const wear = wearOf(input, parts, helped);
  const left = new Set(mine);
  const due = new Map(here.words.filter((w) => taught.has(w.code)).map((w) => [w.code, w.tier === "know" ? 0.5 : 1]));
  const luck = new Map(mine.map((s) => [s, rand() * 0.5]));
  const frame = new Map(mine.map((s) => [s, frameOf(s, words)]));
  while (left.size) {
    const score = (s: BuiltSentence) => {
      const codes = [...new Set(s.words)].filter((c) => due.has(c));
      const behind = codes.length ? Math.min(...codes.map((c) => (asked.get(c) ?? 0) / due.get(c)!)) : 99;
      return -behind + 0.4 * (codes.length - 1) - 3 * (before.used.get(s.ja) ?? 0) - 2 * (alike.get(frame.get(s)!) ?? 0) - 0.5 * Math.abs(Math.min(s.tiles.length, BEST) - BEST) - WEAR * wear(s) + luck.get(s)!;
    };
    let best: BuiltSentence | null = null;
    let top = -Infinity;
    for (const s of left) {
      const at = score(s);
      if (at > top) [best, top] = [s, at];
    }
    if (!best) break;
    left.delete(best);
    queue.push(best);
    const codes = best.words.filter((c) => due.has(c));
    if (codes.length) mainOf.set(best, codes.reduce((a, b) => ((asked.get(b) ?? 0) / due.get(b)! < (asked.get(a) ?? 0) / due.get(a)! ? b : a)));
    count(alike, frame.get(best)!);
    for (const c of new Set(best.words)) count(due.has(c) ? asked : helped, c);
  }
  const taken = new Set<string>();
  const known = [...words.values()].filter((w) => taught.has(w.code) && !avoid.has(w.code));

  // Words written take turns through the place, so that each comes round.
  const typed = new Map(before.typed);
  const writable = here.words.filter((w) => taught.has(w.code) && canWrite(w));

  const talks = talksIn(input, n, avoid);
  // (what is said in a talk is kept for it)
  const inTalk = new Set((here.talks ?? []).flatMap((t) => t.turns.map((x) => x.reply)));
  for (const t of talks) for (const x of t.turns) taken.add(x.reply);
  /** A talk as its two questions, or as two sentences put in order where there is none left to have. */
  const talk = (t: BuiltTalk | undefined): (Slot | null)[] => {
    return (t && talkOf(parts, t)) ?? [next("build"), next("build")];
  };
  const next = (kind: Ask): Made | null => {
    const free = queue.filter((s) => !taken.has(s.ja)).sort((a, b) => Number(inTalk.has(a.ja)) - Number(inTalk.has(b.ja)));
    // (played again: of the sentences with that word, those the student has had least, in the queue's order)
    const least = (ss: readonly BuiltSentence[]) => (input.firstTime ? ss : [...ss].sort((a, b) => (before.used.get(a.ja) ?? 0) - (before.used.get(b.ja) ?? 0)));
    const take = (s: BuiltSentence, m: Made | null) => {
      if (m) taken.add(s.ja);
      return m;
    };
    if (kind === "type")
      for (const w of [...writable].sort((a, b) => (typed.get(a.code) ?? 0) - (typed.get(b.code) ?? 0))) {
        for (const s of least(free.filter((x) => x.words.includes(w.code)))) {
          const m = take(s, ask(parts, kind, s, w));
          if (m) {
            count(typed, w.code);
            return m;
          }
        }
      }
    for (const first of free) {
      const w = mainOf.get(first);
      if (!ask(parts, kind, first)) continue;
      for (const s of input.firstTime || !w ? [first] : least(free.filter((x) => x.words.includes(w)))) {
        const m = take(s, ask(parts, kind, s));
        if (m) return m;
      }
    }
    return null;
  };

  const out: Slot[] = [];
  const put = (m: Slot | null) => {
    if (!m) return;
    out.push(m);
    if ("x" in m) kit.shown(m.x);
  };
  let said = 0;
  // (a place with too few words for lessons 4 and 5 has the practice of its square there)
  const last = n === orderOf(input).length;
  const rows = last && n < 8 ? (here.talks?.length ? SHORT_TALKS : SHORT_LAST) : ((here.talks?.length ? TALK_ROWS[n] : null) ?? ROWS[n] ?? ROWS[6]);
  const recalls = sum(rows.map(([kind, count]) => (kind === "recall" ? count : 0)));
  let recalled = 0;
  const saidWords = new Set<string>();
  for (const [kind, count, own = 0] of rows) {
    // (the student's own stand evenly among the row's)
    const mark = new Set(Array.from({ length: own }, (_, i) => Math.floor(((i + 1) * count) / (own + 1))));
    for (let k = 0; k < count; k++) {
      if (kind === "talk") talk(talks.shift()).forEach(put);
      else if (kind === "match") put(matchOf(shuffle(here.words.filter((w) => taught.has(w.code)), rand), rand));
      else if (kind === "recall") {
        // (this place's words, shared out over the runs of the lesson; those that are too few are filled up with
        // earlier ones, and those said before come last)
        const ws = shuffle(here.words.filter((w) => taught.has(w.code)), rng(input.seed * 31 + input.place.seq));
        const half = ws.filter((_, i) => i % recalls === recalled);
        const all = [...half, ...shuffle(known.filter((w) => !parts.own.has(w.code)), rand), ...ws.filter((w) => !half.includes(w))];
        const run = recallRun([...all.filter((w) => !saidWords.has(w.code)), ...all.filter((w) => saidWords.has(w.code))], known);
        recalled++;
        for (const c of run?.codes ?? []) saidWords.add(c);
        put(run && { x: run.x, items: run.codes, tests: [] });
      } else if (kind === "say") {
        // (said aloud: the sentences of the lesson, in the order they were built)
        const built = out.flatMap((m) => ("x" in m && (m.x.kind === "build" || m.x.kind === "type") ? (mine.find((s) => s.ja === sentenceOf(m.x)) ?? []) : []));
        const run = built.slice(said, said + SAY_EACH);
        said += run.length;
        // (few are built here between the student's own questions: sentences of the lessons before fill the run)
        for (const s of queue) {
          if (run.length >= SAY_EACH) break;
          if (s.tiles.length < PIECES || taken.has(s.ja)) continue;
          taken.add(s.ja);
          run.push(s);
        }
        if (run.length >= 2) put(sayOf(run, codesOf));
      } else put(mark.has(k) && parts.old.length ? { own: kind } : next(kind)); // (a rank's first place has no earlier ones)
    }
  }
  if (last) out.push(...sceneOf(parts, rand));
  return out;
}

/** The place's scene: heard without its text and asked about, read, and your part of it said aloud. */
function sceneOf({ here, codesOf }: Parts, rand: () => number): Made[] {
  if (!here.dialogue.length) return [];
  const lines: Line[] = here.dialogue.map((l) => ({ name: SPEAKER[l.who] ?? l.who, side: l.who === "you" ? "a" : "b", ja: l.ja, en: l.en }));
  const out: Made[] = [];
  const codes = here.dialogue.flatMap((l) => practisedIn(l, codesOf));
  if (here.questions?.length) {
    const q = here.questions[Math.floor(rand() * here.questions.length)];
    const all = shuffle([q.right, ...q.wrong], rand);
    out.push({ x: { kind: "comprehend", lines, question: q.question, options: all, answer: all.indexOf(q.right) }, items: [], tests: [...new Set(codes)] });
  }
  out.push({ x: { kind: "story", lines }, items: codes, tests: [] });
  const yours = here.dialogue.filter((l, j) => l.who === "you" && !shownWrong(here.dialogue, j)).slice(0, 4);
  if (yours.length) out.push({ x: { kind: "say", unit: "sentence", items: yours.map((l) => ({ text: l.ja, en: l.en, answers: [l.ja] })) }, items: [], tests: [] });
  return out;
}
const practisedIn = (l: { ja: string; en: string; words: string[]; grammar: string[][] }, codesOf: Parts["codesOf"]) => codesOf({ ...l, accepted: [], tiles: [] });

const sum = (ns: readonly number[]) => ns.reduce((a, b) => a + b, 0);

/** The lesson with the student's own questions in their places: sentences of earlier places, for the words that wait
 * most to be met again, in turn one of the last few places' and one of all before those; when nothing waits, any. */
function fillOwn(input: PracticeInput, n: number, slots: readonly Slot[]): BuiltLesson {
  const rand = diceOf(input, n, 1000 + (input.firstTime ? (input.sample ?? 0) : 0));
  const parts = partsOf(input, rand);
  const { own, words, old, kit } = parts;
  const everyones = slots.flatMap((m) => ("x" in m ? [m] : []));
  // (no sentence with a word never met, but those the lesson uses anyway, which are shown first)
  const used = usedIn({ items: everyones.flatMap((m) => [...m.items]), tested: [] });
  const unmet = new Set(unmetIn(input).map((w) => w.code).filter((c) => !used.has(c)));
  const need = slots.length - everyones.length;
  const can = old.filter((s) => !s.words.some((c) => unmet.has(c)));
  // (nor one of a place skipped whole, while there are others)
  const read = can.filter((s) => s.words.every((c) => own.has(c) || !!input.seen.get(c)));
  const free = read.length >= CHOICE * need ? read : can;
  const waiting = [...input.waiting].filter(([c]) => words.has(c));
  const recent = new Set(input.earlier.filter((p) => p.seq < input.place.seq && p.seq >= input.place.seq - RECENT).flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => x.code)));
  // (what everyone's questions of the place have used so far, this lesson's too)
  const helped = new Map(askedBefore(input, n).helped);
  const byText = new Map([...parts.mine, ...old].map((s) => [s.ja, s] as const));
  for (const m of everyones) for (const c of new Set(byText.get(sentenceOf(m.x) ?? "")?.words)) count(helped, c);
  const met = metBy(input, parts, helped);
  const worn = wearOf({ ...input, firstTime: true }, parts, helped);
  // (and how worn the words are in the sentences of all: most of those with 店 are left for others)
  const metOf = (s: BuiltSentence, code?: string) => met(s, code) + worn(s) / WORN;
  // (the word that waits chooses; of its sentences, the one the student has been asked least, and among those one
  // whose other words they have met seldom is the likelier (lib/syllabus/support.ts). With no record of sentences yet, one whose turn it is, so that the same does not come
  // lesson after lesson)
  const asked = input.asked?.size ? input.asked : null;
  const turnOf = (s: BuiltSentence) => [...s.ja].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7) % TURNS === n % TURNS;
  const timesOf = (s: BuiltSentence) => (asked ? (asked.get(s.ja) ?? 0) : Number(!turnOf(s)));
  /** Sentences in the order they are drawn: those asked least, each as likely as its words are new to the student, and a
   * little likelier the nearer it is to the best length. */
  const drawn = (ss: readonly BuiltSentence[], code?: string) =>
    ss
      .map((s) => ({ s, times: timesOf(s), luck: rand() ** (1 / (chance(metOf(s, code)) / (1 + Math.abs(s.tiles.length - BEST) / 2))) }))
      .sort((a, b) => a.times - b.times || b.luck - a.luck)
      .map((x) => x.s);
  const inTurn = (picked: { s: BuiltSentence; code: string }[]) => {
    const out: typeof picked = [];
    for (const p of picked) {
      const others = free.filter((s) => s.words.includes(p.code) && s.tiles.length >= PIECES && ![...picked, ...out].some((o) => o !== p && o.s.ja === s.ja));
      const s = drawn(others, p.code)[0] ?? p.s;
      for (const c of new Set(s.words)) if (c !== p.code) count(helped, c);
      out.push({ s, code: p.code });
    }
    return out;
  };
  const pick = (near: boolean, not: readonly { s: BuiltSentence }[]) =>
    need ? inTurn(pickWaiting(free.filter((s) => !not.some((o) => o.s.ja === s.ja)), new Map(waiting.filter(([c]) => recent.has(c) === near)), own, need * 2, rand)) : [];
  const near = pick(true, []);
  const far = pick(false, near);
  const rest = need ? drawn(free.filter((s) => ![...near, ...far].some((f) => f.s.ja === s.ja))).map((s) => ({ s, code: "" })) : [];
  let turn = 0;
  const askOwn = (kind: Ask, { s, code }: { s: BuiltSentence; code: string }) => {
    const w = words.get(code);
    return (w && (kind === "type" || kind === "reading") ? ask(parts, kind, s, w) : null) ?? ask(parts, kind, s);
  };
  const out: BuiltLesson = { exercises: [], items: [], tested: [], shared: [] };
  const add = (m: Made, shared: boolean) => {
    out.exercises.push(m.x);
    out.items.push(...m.items);
    out.tested.push(isGraded(m.x) && !["match", "say", "recall"].includes(m.x.kind) ? [...new Set(m.tests)] : []);
    out.shared.push(shared);
  };
  for (const [i, slot] of slots.entries()) {
    if ("x" in slot) {
      add(slot, true);
      kit.shown(slot.x);
      continue;
    }
    const after = slots[i + 1];
    kit.ahead(after && "x" in after ? after.x : undefined);
    let m: Made | null = null;
    for (const from of turn++ % 2 ? [far, near, rest] : [near, far, rest]) {
      for (let at = 0; at < from.length && !m; at++) {
        m = askOwn(slot.own, from[at]);
        if (m) from.splice(at, 1);
      }
      if (m) break;
    }
    if (!m) continue;
    add(m, false);
    kit.shown(m.x);
  }
  return out;
}
