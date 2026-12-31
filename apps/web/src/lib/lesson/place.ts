/**
 * Builds one lesson of a syllabus place (docs/教材の構成.md), in the same exercise types as set lessons.
 * Every lesson has the same shape: new words (each shown, then asked) → grammar tip → match → sentences → review of
 * what came before; the last one: this place's words and sentences → earlier places' words → the place's dialogue. The
 * kinds of question take turns, and something to make (a sentence, a word written) comes among the new words already,
 * not after all of them (the user, 2026-12-31). A lesson opens with what it is about (the user, 2026-12-25). Sentences
 * come from this place and recent places and are picked by how much the student still needs to meet their words: this
 * place's words weigh most, the last few places'
 * next, older ones least. The first time through, only the review is made for the student (what they have met and what
 * waits): all the rest is the same for everyone, so that checking a lesson once checks it for every student (the user,
 * 2026-12-24). Played again, the whole lesson follows the student. Pure and seeded.
 */
import type { BuiltPlace, BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { isGraded, rng, shuffle, type Exercise, type Line, type Phrase } from "./build";
import { wordForms } from "@/lib/glossary";
import { canRead, knownFrom } from "./script";
import { voiceOfSpeaker } from "@/lib/speech";
import { CHARACTERS, GUEST_IDS } from "@/lib/mascot";
import { KANJI, type Kit, makeKit, PARTICLES } from "./kit";
import { kanaNear, kanaNearBy } from "./near";
import { soundOf } from "./sound";
import { plain } from "./tiles";
import { practised, readsSentence } from "./readable";
import { aimOfPractice, practiceOf } from "./order";
import { pickWaiting } from "./mix";
import { recallRun } from "./recall";

export type PlaceData = { seq: number; content: BuiltPlace };
export type PlaceLessonInput = {
  place: PlaceData;
  earlier: PlaceData[]; // recent places before this one that have content (any order)
  far?: PlaceData[]; // the places before those: other stories, for wrong replies in the scene's questions
  before: Set<string>; // every syllabus code taught before this place (from the syllabus, content or not)
  seen: Map<string, number>; // meetings so far, by syllabus code
  lesson: 1 | 2 | 3;
  firstTime: boolean;
  seed: number;
  /** Another run of the dice for the review alone, the first time through (the admins' "another sample"). */
  sample?: number;
  /** Words and grammar of earlier places to bring back: further places to take sentences from, and how much each met item waits
   * (lib/lesson/mix.ts). */
  back?: { places: PlaceData[]; waiting: ReadonlyMap<string, number> };
};

/** Meetings to aim for (docs/教材の構成.md): words to use 15, words to know 6, grammar 12. */
export const TARGET = { use: 15, know: 6, grammar: 12 };
/** The meetings to aim for with each word and grammar point these places teach. */
export const aimsOf = (places: readonly PlaceData[]): Map<string, number> =>
  new Map(places.flatMap((p) => [
    ...p.content.words.map((w) => [w.code, w.tier === "know" ? TARGET.know : TARGET.use] as const),
    ...p.content.grammar.map((g) => [g.code, TARGET.grammar] as const),
  ]));
const RECENT = 3; // places that count as "the last few"
const SENTENCES = { 1: 5, 2: 5, 3: 6 } as const;


/** How each one is called in a line (their name with さん, or 先生 for Kitsune, the teacher). */
const CALLED: Record<string, RegExp> = {
  kappa: /かっぱさん|河童さん/,
  tanuki: /たぬきさん|狸さん/,
  kitsune: /きつねさん|狐さん|先生/,
  tengu: /てんぐさん|天狗さん/,
  chochin: /ちょうちんさん|提灯さん/,
};
type DialogueLine = { who: string; ja: string; turn?: boolean; wrong?: boolean };
/** A line of yours shown as a mistake: marked so, or the next line quotes it to correct it (「私のお兄さん」じゃないです). */
export function shownWrong(lines: DialogueLine[], j: number) {
  const l = lines[j];
  if (l.wrong) return true;
  const next = lines[j + 1];
  if (!next || next.who === "you") return false;
  return [...next.ja.matchAll(/「([^」]+)」/g)].some((m) => m[1].length >= 2 && l.ja.includes(m[1]));
}
/** Whether line j is your answer to the line before it: not a turn of the scene, not a mistake shown, and not said to
 * someone else (おやすみなさい、かっぱさん after Tanuki speaks). */
export function answers(lines: DialogueLine[], j: number) {
  const me = lines[j];
  const to = lines[j - 1];
  if (!to || me.who !== "you" || to.who === "you" || me.turn || shownWrong(lines, j)) return false;
  const called = Object.keys(CALLED).filter((w) => CALLED[w].test(me.ja));
  return !called.length || called.includes(to.who);
}

/** A greeting fits after any line with a greeting (「こんにちは。どこへ行きますか。」). */
const GREETS = /こんにちは|こんばんは|おはよう|はじめまして|いらっしゃい|ようこそ/;
/** Replies that fit almost any line: thanks, praise, agreeing, let's go (matched without marks: `plain`). */
const FITS_ANY = /^(?:はい|いいえ|じゃ|でも|本当ですか|すごいですね|そうですか)?(?:(?:どうも)?ありがとうございます(?:いただきます|.{1,6}さん)?|おねがいします|お願いします|そうです|いいですね|いい計画ですね|いい習慣ですね|よかったですね|わかりました|急ぎましょう|手伝いましょうか|手伝います|どうしてですか|ぜひ来ます|見てもいいですか|大丈夫ですか?|本当ですか|嘘でしょう)?$/;

export const SPEAKER: Record<string, string> = {
  you: "You",
  kappa: "Kappa",
  tanuki: "Tanuki",
  kitsune: "Kitsune",
  tengu: "Tengu",
  chochin: "Chochin",
  // N4: each town's guest (their names in a talk: lib/mascot.ts), and the people of the towns.
  ...Object.fromEntries(GUEST_IDS.map((id) => [id, CHARACTERS[id].name])),
  shop: "Shopkeeper",
  ojiisan: "Old fisherman",
  clerk: "Clerk",
  teacher: "Teacher", // e.g. the drum teacher at the summer festival (N4 6-2)
  guest: "Guest", // e.g. the guest at the inn of the post town (N4 7-6, 7-8)
  sailor: "Sailor",
  kid: "Child",
  guard: "Guard",
  villager: "Local",
};

/** Sentences that bring back words and grammar of earlier places, in each lesson. */
const BRING_BACK = 4;

/** Words of this place among those said from their English (the rest are of places before). */
const RECALL_OWN = 4;

/** The most words of places already played, never met, that one lesson introduces. */
const CATCH_UP = 4;

/** The words of places already played that the student never met (moved there since), in the order they are taught.
 * `gone`: whether a word's lesson is behind the student. Where most of a place is unmet it was never played (an admin,
 * or a lesson looked at on its own), and nothing is missing. */
export function gonePast(places: readonly PlaceData[], seen: ReadonlyMap<string, number>, gone: (p: PlaceData, w: BuiltWord) => boolean): BuiltWord[] {
  return [...places]
    .sort((a, b) => a.seq - b.seq)
    .flatMap((p) => {
      const behind = p.content.words.filter((w) => gone(p, w));
      const unmet = behind.filter((w) => !seen.get(w.code));
      return unmet.length * 2 <= behind.length ? unmet : [];
    });
}

/** A verb's polite form, for its new-word card. */
function polite(w: BuiltWord) {
  if (!(w.pos ?? "").startsWith("verb") && !w.group) return undefined;
  return wordForms(w).find(([k]) => k === "Polite")?.[1];
}

/** A word's card: its sentence, reading and meaning (no sentence readable yet: the word only, unless the content
 * cannot tell), and the words of its sentence. `ahead`: whether its own example may have grammar this lesson explains
 * only later. */
export function cardOf(kit: Kit, w: BuiltWord, i: number, ahead = true): { x: Exercise; words: readonly string[] } {
  const c = kit.inSentence(w, undefined, ahead);
  const example = c ? { exampleJa: c.s.ja, exampleEn: c.s.en, mark: c.mark } : { exampleJa: w.uses ? "" : w.ja, exampleEn: w.uses ? "" : w.en };
  // (a card of the word alone, its grammar still to come, does not give its polite form away either)
  const said = c || ahead ? polite(w) : undefined;
  const phrase: Phrase = {
    position: i + 1,
    code: w.code,
    expression: w.label,
    reading: w.reading,
    meaning: w.meaning,
    ...(w.picture ? { picture: w.picture } : {}),
    ...(said ? { polite: said } : {}),
    ...example,
  };
  return { x: { kind: "intro", phrase }, words: c?.s.words ?? [] };
}

/** The most new letters taught before they are asked and matched (Kappa's Pond). */
const KANA_GROUP = 5;

/** How far everyone is taken to be with the words and grammar of earlier places, where a lesson is the same for all: this
 * share of the meetings to aim for (what a student who plays each lesson once has had, about, one place later). */
const STANDARD = 0.75;

/** Meetings with a grammar point in the lessons of its own place, to aim for. */
const POINT_MET = 6;

/** The fewest pieces of a new word's sentence for it to be put in order right away. */
const BUILD_FROM = 3;
/** The screens the new words may go on with nothing for the student to make, before something is asked. */
const MADE_WITHIN = 6;
/** The questions whose answer the student makes. */
const MAKES = new Set<Exercise["kind"]>(["build", "type", "say", "recall"]);

/** Questions a place's new word is tested by in its three lessons, to aim for. */
const ASKED_AT_LEAST = 4;

/** A lesson, or the part of one. `shared`: for each exercise, whether every student gets it the first time through. */
export type BuiltLesson = { exercises: Exercise[]; items: string[]; tested: string[][]; shared: boolean[] };

/** The whole lesson as one (played again), only what everyone gets, or only the student's review. */
type Part = "all" | "shared" | "review";
type Pieces = Omit<BuiltLesson, "shared"> & {
  marks: Marks;
  uses: Set<string>; // every item shown, the words of the cards' examples too
  read: Set<string>; // the letters in the words read at the end of the letters
  asked?: Map<string, number>; // how many questions test each item, in this lesson and the place's lessons before it
};

/** Where the parts of a lesson end, in the order they are made: the letters gone over, the new letters, the words gone past
 * without meeting them, the review, and what comes before the scene. `own`: the review's questions on this place's words. */
type Marks = { oldKana: number; kana: number; caught: number; review: number; scene: number; own: Set<Exercise> };

/** Two questions that must not follow each other: the second is the first again, or the first gives its answer away. */
function clash(a: Exercise, b: Exercise): boolean {
  const ja = a.kind === "choice" ? a.prompt : "say" in a ? a.say : undefined;
  if (b.kind === "fill") return b.say === ja;
  return b.kind === "choice" && ((a.kind === "choice" && a.label === b.label && a.prompt === b.prompt) || ((a.kind === "fill" || a.kind === "listen") && b.prompt === a.say));
}

/** The Japanese sentences an exercise shows, says or answers with. */
function sentencesIn(x: Exercise): string[] {
  const all = x.kind === "say" ? x.items.map((i) => i.text) : x.kind === "choice" ? (x.promptJa ? [x.prompt] : []) : x.kind === "build" ? [x.answer] : x.kind === "intro" ? [x.phrase.exampleJa] : [];
  return [...all, ...("say" in x && x.say ? [x.say] : [])].map(plain).filter(Boolean);
}

/** An exercise with what goes with it, to be moved as one. */
type Asked = { x: Exercise; tested: string[]; shared: boolean };

/** Whether `b` should not come right after `a`: a sentence of it was just shown (the last of those said aloud too), or
 * it asks the same one word. */
function tooClose(a: Asked | undefined, b: Asked | undefined): boolean {
  if (!a || !b) return false;
  const said = sentencesIn(a.x);
  return clash(a.x, b.x) || sentencesIn(b.x).some((t) => said.includes(t)) || (a.tested.length === 1 && b.tested.length === 1 && a.tested[0] === b.tested[0]);
}

/** A block of the review between what comes before and after it: as it is where nothing is too close to the question
 * before it, else with as few questions moved as that takes. */
function settle(before: Asked | undefined, block: readonly Asked[], after: Asked | undefined): Asked[] {
  const out: Asked[] = [];
  const left = [...block];
  while (left.length) {
    const i = left.findIndex((b) => !tooClose(out.at(-1) ?? before, b));
    out.push(...left.splice(Math.max(0, i), 1));
  }
  // (one that cannot follow, or cannot come last, goes where it can stand between two others)
  const fits = (list: readonly Asked[]) => [before, ...list, after].filter((b, i, all) => i > 0 && tooClose(all[i - 1], b)).length;
  for (let n = out.length; n > 0 && fits(out) > 0; n--) {
    const rest = out.filter((_, i) => i !== n - 1);
    const spots = out.map((_, at) => [...rest.slice(0, at), out[n - 1], ...rest.slice(at)]);
    const best = spots.reduce((a, b) => (fits(b) < fits(a) ? b : a));
    if (fits(best) < fits(out)) out.splice(0, out.length, ...best);
  }
  return out;
}

/** How a question looks to the student: its kind, heard or read, and for a choice what it asks. */
const formOf = (x: Exercise) => (x.kind === "choice" ? x.label : x.kind === "build" ? `build ${!!x.say}` : x.kind === "type" ? `type ${!!x.listen}` : x.kind);

/** Two rows of questions as one, neither done before the other: `line` stays in its order, those of `others` come evenly
 * among it, each where it neither looks like the question before it nor gives its answer away (the user, 2026-12-31).
 * The end of `line` that says its sentences aloud, or their words, stays the end. */
function mingle(line: readonly Asked[], others: readonly Asked[], before?: Asked): Asked[] {
  const end = line.findIndex((q) => q.x.kind === "say");
  const rest = end < 0 ? [] : line.slice(end);
  const a = end < 0 ? [...line] : line.slice(0, end);
  const b = [...others];
  const total = [a.length, b.length];
  const out: Asked[] = [];
  while (a.length || b.length) {
    const last = out.at(-1) ?? before;
    const cost = (q: Asked) => (tooClose(last, q) ? 10 : 0) + (last && formOf(last.x) === formOf(q.x) ? 5 : 0);
    // (how far each row is, to keep them side by side; the review opens, as it did)
    const far = (left: readonly Asked[], of: number) => (of ? (of - left.length) / of : 1);
    const lag = far(a, total[0]) - far(b, total[1]);
    let best: { from: Asked[]; i: number; at: number } | null = null;
    for (const c of [...b.map((q, i) => ({ from: b, i, at: cost(q) + 0.1 * i - 3 * lag })), ...a.slice(0, 1).map((q) => ({ from: a, i: 0, at: cost(q) + 3 * lag + 0.05 }))]) if (!best || c.at < best.at) best = c;
    out.push(...best!.from.splice(best!.i, 1));
  }
  return [...out, ...rest];
}

/** The order a lesson is played in: what is new first, then the review (the last lesson, with nothing new: this place's
 * words and sentences by turns, and earlier places' words before the scene). `mine` has the student's own parts, `all`
 * those everyone gets. */
function inOrder(lesson: 1 | 2 | 3, mine: Pieces, all: Pieces): Omit<BuiltLesson, "items"> {
  const of = (p: Pieces, shared: boolean) => (from: number, to?: number): Asked[] => p.exercises.slice(from, to).map((x, i) => ({ x, tested: p.tested[from + i], shared }));
  const [m, a] = [mine.marks, all.marks];
  const own = of(mine, false);
  const everyones = of(all, mine !== all);
  const review = own(m.caught, m.review);
  // (each with whether it is review, which may move)
  const caught = own(m.kana, m.caught);
  const blocks: [Asked[], boolean][] =
    lesson === 3
      ? [
          [caught, false],
          [mingle(mingle(everyones(a.review, a.scene), everyones(a.oldKana, a.kana)), [...own(0, m.oldKana), ...review.filter((q) => m.own.has(q.x))], caught.at(-1)), false],
          [review.filter((q) => !m.own.has(q.x)), true],
          [everyones(a.scene), false],
        ]
      : [
          [everyones(a.oldKana, a.kana), false],
          [caught, false],
          [everyones(a.review), false],
          [own(0, m.oldKana), true],
          [review, true],
        ];
  const out: Asked[] = [];
  blocks.forEach(([block, moves], i) => out.push(...(moves ? settle(out.at(-1), block, blocks.slice(i + 1).find(([b]) => b.length)?.[0][0]) : block)));
  return { exercises: out.map((q) => q.x), tested: out.map((q) => q.tested), shared: out.map((q) => q.shared) };
}

/** The part of a first lesson that is the same for everyone: made from the content alone, for a student who has met
 * earlier places' items as STANDARD says and played this place's lessons before this one. */
function sharedPart(input: PlaceLessonInput): Pieces {
  const seen = standardSeen(input.earlier, input.place.seq);
  const lesson = (n: 1 | 2 | 3) => build({ ...input, lesson: n, seen, back: undefined }, "shared");
  const asked = new Map<string, number>();
  const count = (p: Pieces) => {
    for (const c of p.tested.flat()) asked.set(c, (asked.get(c) ?? 0) + 1);
    return p;
  };
  for (const n of [1, 2] as const) if (n < input.lesson) for (const c of count(lesson(n)).items) seen.set(c, (seen.get(c) ?? 0) + 1);
  return { ...count(lesson(input.lesson)), asked };
}

/** How often anyone is taken to have met what these places teach, on coming to the place at `seq`. */
export function standardSeen(places: readonly PlaceData[], seq: number): Map<string, number> {
  const seen = new Map<string, number>();
  const words = places.flatMap((p) => p.content.read ?? []);
  for (const p of places) {
    for (const w of p.content.words) seen.set(w.code, Math.round(STANDARD * (w.tier === "know" ? TARGET.know : TARGET.use)));
    for (const g of p.content.grammar) seen.set(g.code, Math.round(STANDARD * TARGET.grammar));
    // (letters: the last place's come back first in the words read, those that stand in few words before the others)
    for (const k of p.content.kana ?? []) seen.set(k.code, 100 * (seq - p.seq) + words.filter((r) => r.kana.includes(k.label)).length);
  }
  return seen;
}

/** The lesson, the items it showed (one entry per meeting, for item_exposures), and for each exercise the items its
 * answer tests (for item memory; empty for cards, tips, stories, matches and saying aloud). */
export function buildPlaceLesson(input: PlaceLessonInput): BuiltLesson {
  if (!input.firstTime) {
    const whole = build(input, "all");
    return { ...inOrder(input.lesson, whole, whole), items: whole.items };
  }
  const all = sharedPart(input);
  const mine = build(input, "review", all);
  return { ...inOrder(input.lesson, mine, all), items: [...mine.items, ...all.items] };
}

/** `everyones`: with the part "review", the part of the lesson everyone gets, which it goes with. */
function build(input: PlaceLessonInput, part: Part, everyones?: Pieces): Pieces {
  const { place, earlier, seen, lesson, firstTime } = input;
  const rand = rng((input.seed + (part === "review" ? (input.sample ?? 0) + 1000 : 0)) * 37 + lesson);
  const here = place.content;

  // What the student knows by the end of this lesson's introductions.
  const taught = new Set<string>(input.before);
  for (const p of earlier) {
    for (const w of p.content.words) taught.add(w.code);
    for (const g of p.content.grammar) taught.add(g.code);
  }
  for (const w of here.words) if (lesson === 3 || w.lesson <= lesson) taught.add(w.code);
  for (const g of here.grammar) if (lesson === 3 || g.lesson <= lesson) taught.add(g.code);

  // Words the student has gone past without meeting: moved, since, to a place (or a lesson of this one) already
  // played. They are introduced before the review, a few in each lesson; the rest wait, unused, for the next one.
  const unmetBefore = gonePast([...earlier, place], seen, (p, w) => p !== place || w.lesson < lesson);
  // (what everyone gets stays as it is: the words it uses come first, all of them, then the others up to the limit)
  const usedNext = everyones ? unmetBefore.filter((w) => everyones.uses.has(w.code)) : [];
  const missed = part === "shared" ? [] : [...usedNext, ...unmetBefore.filter((w) => !usedNext.includes(w))];
  const now = new Set(missed.slice(0, Math.max(CATCH_UP, usedNext.length)));
  const catchUp = unmetBefore.filter((w) => now.has(w)); // (shown in the order they are taught)
  for (const w of missed) if (!now.has(w)) taught.delete(w.code);

  const words = new Map<string, { word: BuiltWord; seq: number }>();
  for (const p of [...earlier, place]) for (const w of p.content.words) words.set(w.code, { word: w, seq: p.seq });
  const tiers = aimsOf([...earlier, place]);
  const met = new Map(seen);
  const need = (code: string) => Math.max(0, (tiers.get(code) ?? 0) - (met.get(code) ?? 0));
  const share = (code: string) => need(code) / (tiers.get(code) || 1);
  const grammarSeq = new Map<string, number>();
  for (const p of [...earlier, place]) for (const g of p.content.grammar) if (!grammarSeq.has(g.code)) grammarSeq.set(g.code, p.seq);
  const seqOf = (code: string) => words.get(code)?.seq ?? grammarSeq.get(code) ?? 0;
  const weight = (code: string) => {
    const s = seqOf(code);
    return s === place.seq ? 3 : s >= place.seq - RECENT ? 2 : 1;
  };
  const items: string[] = [];
  const uses = new Set<string>();
  const meet = (codes: string[]) => {
    for (const c of codes) {
      items.push(c);
      uses.add(c);
      met.set(c, (met.get(c) ?? 0) + 1);
    }
  };

  const known = [...words.values()].filter((w) => taught.has(w.word.code)).map((w) => w.word);
  const particlesSeen = new Set<string>();
  // これは…です can be read once some readable sentence starts that way (これ may come from a place before these).
  const koreKnown = [place, ...earlier].some((p) => p.content.sentences.some((x) => x.ja.startsWith("これは") && x.words.every((c) => taught.has(c))));
  // A place that teaches kana shows text by its reading (romaji for kana not learned yet): no exercise that cuts a
  // sentence into parts or asks a kanji's reading.
  const gated = (here.kana ?? []).length > 0;
  // A lesson that brings many letters and new words too is long as it is: what is known already is gone over in the
  // place's next lesson instead (review-38: up to 59 screens in the first town).
  const full = lesson !== 3 && (here.kana ?? []).filter((k) => k.lesson === lesson).length >= 7 && here.words.some((w) => w.lesson === lesson);

  // Sentences the student can read by the end of this lesson's introductions.
  const pool: { s: BuiltSentence; seq: number }[] = [];
  for (const p of [place, ...earlier]) {
    for (const s of p.content.sentences) {
      const ok = readsSentence(s, taught);
      if (ok) pool.push({ s, seq: p.seq });
    }
  }
  const others = pool.map((p) => p.s);
  for (const s of others) for (const t of s.tiles) if (PARTICLES.has(t)) particlesSeen.add(t);
  const kit = makeKit({
    rand,
    known,
    wordByCode: new Map([...words].map(([c, v]) => [c, v.word])),
    isCore: (k) => k.tier === "use" || seqOf(k.code) === place.seq,
    particles: particlesSeen,
    sentences: others,
    gated,
    koreKnown,
  });
  const { options, meaningOf, wordFor, hear, pictureOf, wordOfPicture, readingOf, typeOf, listenTypeOf, fillOf, trueFalseOf, spotOf, sentenceForPicture, build: order } = kit;

  /** Harder the more often the word has been met: recognise it, then pick it from its meaning or sound (and one in
   * four written), then write it. Words to know only are never asked to be written. */
  const askWord = (w: BuiltWord, turn: number): Exercise => {
    const m = seen.get(w.code) ?? 0;
    if (m < 4) return (turn % 2 === 0 ? pictureOf(w) : null) ?? meaningOf(w);
    if (m < 8 || w.tier === "know") {
      const pick = [
        () => wordOfPicture(w) ?? wordFor(w),
        () => hear(w),
        () => trueFalseOf(w) ?? readingOf(w) ?? meaningOf(w),
        () => (w.tier === "know" ? null : typeOf(w)) ?? readingOf(w) ?? trueFalseOf(w) ?? hear(w),
      ][turn % 4];
      return pick();
    }
    const pick = [() => typeOf(w), () => listenTypeOf(w), () => readingOf(w) ?? typeOf(w)][turn % 3];
    return pick() ?? wordFor(w);
  };
  const out: Exercise[] = [];
  const tested: string[][] = [];
  /** Whether this asks the meaning of the sentence on the word's card just shown, which gives it. */
  const onCard = (x: Exercise): boolean => {
    const card = out.at(-1);
    return card?.kind === "intro" && x.kind === "choice" && x.label === "What does this mean?" && x.prompt === card.phrase.exampleJa;
  };
  /** Whether the lesson has this gap in this sentence already, in this part or in the one everyone gets (it would be the
   * same question again, with only the options in another order). */
  const askedGap = (x: Exercise): boolean =>
    x.kind === "fill" && [...out, ...(everyones?.exercises ?? [])].some((o) => o.kind === "fill" && o.before === x.before && o.after === x.after);
  /** Whether the last two questions have this one's form already. */
  const thirdAlike = (x: Exercise): boolean => {
    const form = (e: Exercise | undefined) => e && `${e.kind} ${e.kind === "choice" ? e.label : ""}`;
    return form(out.at(-1)) === form(x) && form(out.at(-2)) === form(x);
  };
  /** Whether one of the last three questions asked what this sentence means. */
  const meaningSoon = (ja: string): boolean =>
    out.slice(-3).some((o) => o.kind === "choice" && o.label === "What does this mean?" && o.prompt === ja);
  const againSoon = (x: Exercise): boolean => x.kind === "choice" && x.label === "What does this mean?" && meaningSoon(x.prompt);
  /** The question, or another way of asking (the first there is) when it would be the third of its form in a row, or the
   * same question again so soon. */
  const vary = (x: Exercise, ways: (() => Exercise | null)[]): Exercise => {
    const dull = (o: Exercise) => thirdAlike(o) || againSoon(o) || onCard(o);
    if (!dull(x)) return x;
    // (nor anything on the sentence of a card just shown)
    const card = out.at(-1);
    const onIt = (o: Exercise) => card?.kind === "intro" && o.kind === "choice" && o.prompt === card.phrase.exampleJa;
    for (const way of ways) {
      const o = way();
      if (o && !onIt(o) && !dull(o) && !askedGap(o) && !kit.copied(o)) return o;
    }
    return x;
  };
  /** An exercise and the items its answer tests (none when it is not graded, or not one answer per item). */
  const add = (x: Exercise, codes: string[] = []): boolean => {
    // (with one option there is nothing to pick: the first word of all, before a second is known. It is asked
    // after the next word's card)
    if ("options" in x && x.options.length < 2) return false;
    // (nor the same question twice in a row: two ways of asking a word can both fall back to its meaning)
    const last = out.at(-1);
    if (x.kind === "choice" && last?.kind === "choice" && last.label === x.label && last.prompt === x.prompt) return false;
    if (askedGap(x)) return false;
    // (nor a gap in the sentence just read, to be copied from memory; nor its meaning, when a card just gave it)
    if (kit.copied(x) || onCard(x)) return false;
    out.push(x);
    kit.shown(x);
    tested.push(isGraded(x) && x.kind !== "match" && x.kind !== "memory" && x.kind !== "say" && x.kind !== "recall" ? [...new Set(codes)] : []);
    return true;
  };
  /** Whether the last question showed this sentence's English: under a gap to fill, or after a wrong answer by ear. */
  const justTold = (s: BuiltSentence): boolean => {
    const last = out.at(-1);
    return (last?.kind === "fill" && last.en === s.en) || (last?.kind === "listen" && last.say === s.ja);
  };
  /** Whether the last question, or a card, had this sentence on the screen: it would be put in order from memory. */
  const justSaid = (ja: string): boolean => !!out.length && sentencesIn(out.at(-1)!).includes(plain(ja));
  /** The same, and the item it is about counts as met once more, if it is really shown. */
  const show = (x: Exercise, code: string, codes: string[] = [code]): boolean => {
    if (!add(x, codes)) return false;
    meet([code]);
    return true;
  };
  /** The items a sentence (or a dialogue line) tests: its words, and the known form of each grammar point (before the
   * lesson's new words and grammar have come, of what is known by then). */
  const codesOf = (x: { words: string[]; grammar: string[][] }, known: ReadonlySet<string> = taught) => practised(x, known);

  // 0. Kana (Kappa's Pond): review earlier kana, then each new kana shown and heard, matched with its romaji, and
  // words read with the kana known so far.
  const read = new Set<string>();
  // The words to read in kana: not in one row, but one or two after each new word (or among the last lesson's sentences).
  const toReadNext: (() => void)[] = [];
  const readSome = (n: number) => toReadNext.splice(0, n).forEach((ask) => ask());
  let oldKana = 0;
  if (gated) {
    const all = [...earlier.flatMap((p) => p.content.kana ?? []), ...(here.kana ?? [])];
    const knownKana = all.filter((k) => !here.kana!.includes(k) || lesson === 3 || k.lesson <= lesson);
    const letters = knownKana.filter((k) => !k.rule);
    const freshKana = lesson === 3 ? [] : here.kana!.filter((k) => k.lesson === lesson);
    const known = knownFrom(knownKana.map((k) => ({ label: k.label, script: k.script, rule: k.rule })));
    const hearKana = (k: (typeof letters)[number]): Exercise => {
      const others = kit.nearest(letters.filter((x) => x.script === k.script && soundOf(x.label) !== soundOf(k.label)), (x) => Number(kanaNear(k.label, x.label))).slice(0, 3);
      const all4 = shuffle([k, ...others], rand);
      return { kind: "listen", say: k.label, options: all4.map((x) => x.label), answer: all4.indexOf(k), meaning: k.romaji };
    };
    // (the least met first; most katakana are in few words yet, and came back in no other lesson; review-43)
    const back = letters.filter((k) => !freshKana.includes(k)).sort((a, b) => (seen.get(a.code) ?? 0) - (seen.get(b.code) ?? 0) + (rand() - 0.5));
    const heard = lesson === 3 ? 6 : full ? 0 : 2;
    const matches = lesson === 3 ? 2 : 1;
    const coming = back.slice(0, heard + matches * 5);
    // The words to read at the end, written only in kana known now (and the examples of the rules just learned). They
    // too ask their letters: half of them (where they are the same for everyone, all) are chosen for the letters coming
    // back, each for ones the others do not have.
    const readable = [...earlier.flatMap((p) => p.content.read ?? []), ...(here.read ?? []), ...freshKana.flatMap((k) => k.examples ?? [])].filter((r) =>
      canRead(r.kana, known),
    );
    const lettersIn = (r: { kana: string }) => letters.filter((k) => r.kana.includes(k.label));
    // (the words take turns, a third of them each lesson, so the same word is not read lesson after lesson; the others
    // only fill in)
    const isTurn = (r: { kana: string }) => [...r.kana].reduce((n, c) => n + c.charCodeAt(0), 0) % 3 === lesson % 3;
    const mixed = shuffle([...new Map(readable.map((r) => [r.kana, r])).values()], rand);
    const toRead = [...mixed.filter(isTurn), ...mixed.filter((r) => !isTurn(r))];
    const reads = lesson === 3 ? 5 : full ? 2 : 4;
    const readHere = new Set(letters.filter((k) => everyones?.read.has(k.code)));
    const pick: typeof toRead = [];
    while (part !== "review" && pick.length < reads && pick.length < toRead.length) {
      const rest = toRead.filter((r) => !pick.includes(r));
      const left = isTurn(rest[0]) ? rest.filter(isTurn) : rest;
      const brings = (r: { kana: string }) => lettersIn(r).filter((k) => coming.includes(k) && !readHere.has(k)).length;
      const next = part === "shared" || pick.length < reads / 2 ? left.reduce((a, b) => (brings(b) > brings(a) ? b : a)) : left[0];
      pick.push(next);
      for (const k of lettersIn(next)) readHere.add(k);
    }
    for (const k of readHere) read.add(k.code);
    // Of those that come back here, the ones no word asks are heard, as a match asks nothing of a letter alone.
    const reviewKana = part === "shared" ? [] : [...coming.filter((k) => !readHere.has(k)), ...coming.filter((k) => readHere.has(k))].slice(0, heard);
    for (const k of reviewKana) {
      show(hearKana(k), k.code);
    }
    // The new letters come in small groups: each shown and heard, then the other way round (see it, pick its sound,
    // in a new order), then matched, so no long row of the same question builds up.
    // (one letter per sound: て and テ are both te, and a match needs each answer once)
    const oneEach = (ks: typeof letters) => [...new Map(ks.map((k) => [k.romaji, k])).values()];
    const matchKana = (ks: typeof letters) => {
      const pairs = oneEach(ks).slice(0, 5);
      if (pairs.length >= 2) add({ kind: "match", pairs: shuffle(pairs, rand).map((k) => ({ ja: k.label, en: k.romaji })) });
    };
    // Five more come back in one match (two in the place's last lesson, a short one): a single screen, so in the
    // longest lessons too.
    let rest = back.filter((k) => !reviewKana.includes(k));
    for (let n = part === "shared" ? 0 : matches; n > 0; n--) {
      const matched = oneEach(rest).slice(0, 5);
      if (matched.length < 5) break;
      matchKana(matched);
      meet(matched.map((k) => k.code));
      rest = rest.filter((k) => !matched.includes(k));
    }
    oldKana = out.length;
    const newLetters = freshKana.filter((k) => !k.rule);
    const groupSize = Math.ceil(freshKana.length / Math.max(1, Math.ceil(freshKana.length / KANA_GROUP)));
    for (let from = 0; part !== "review" && from < freshKana.length; from += groupSize) {
      const group = freshKana.slice(from, from + groupSize);
      // (which sound a letter is: asked while the next ones come, never right after its own card)
      const own = group.filter((k) => !k.rule);
      const waiting: typeof own = [];
      const askSound = (k: (typeof own)[number]) => {
        const o = options(k.romaji, letters.filter((x) => x.script === k.script).map((x) => x.romaji), 3, kanaNearBy(k, letters));
        if (o.options.length >= 3)
          show({ kind: "choice", label: "Which sound is this?", prompt: k.label, promptJa: true, sayAfter: k.label, options: o.options, optionsJa: false, answer: o.answer, correct: `${k.label} = ${k.romaji}` }, k.code);
      };
      for (const k of group) {
        if (firstTime) show({ kind: "kana", char: k.label, romaji: k.romaji, rule: k.rule, ...(k.note ? { note: k.note } : {}), examples: k.examples ?? [] }, k.code, []);
        if (k.rule) continue;
        show(hearKana(k), k.code);
        if (waiting.length) askSound(waiting.splice(Math.floor(rand() * waiting.length), 1)[0]);
        waiting.push(k);
      }
      for (const k of waiting) askSound(k);
      matchKana(own);
    }
    if (part !== "review" && newLetters.length < 2) matchKana(shuffle(letters, rand));
    // Wrong options: the romaji of any reading word of the town so far (only romaji is shown, so nothing unread).
    const romajiPool = [...earlier.flatMap((p) => p.content.read ?? []), ...(here.read ?? [])].map((x) => x.romaji);
    for (const r of pick) {
      const o = options(r.romaji, [...readable.map((x) => x.romaji), ...romajiPool]);
      if (o.options.length < 3) continue;
      // (it tests the letters it is written with)
      const letterCodes = lettersIn(r).map((k) => k.code);
      toReadNext.push(() => void add({ kind: "choice", label: "How do you read this?", prompt: r.kana, promptJa: true, sayAfter: r.kana, options: o.options, optionsJa: false, answer: o.answer, correct: `${r.kana} = ${r.romaji} (${r.en})` }, letterCodes));
    }
  }
  const kana = out.length;

  // What is known before this lesson's new words (and grammar) come: the review and each new word's practice use
  // only that, and it grows as each new word is shown.
  const fresh = lesson === 3 ? [] : here.words.filter((w) => w.lesson === lesson);
  const lessonGrammar = new Set(here.grammar.filter((g) => lesson !== 3 && g.lesson === lesson).map((g) => g.code));
  const knownNow = new Set([...taught].filter((c) => !fresh.some((f) => f.code === c) && !catchUp.some((w) => w.code === c) && !lessonGrammar.has(c)));
  kit.only((x) => readsSentence(x, knownNow), knownNow);

  const introOf = (w: BuiltWord, i: number): Exercise => {
    const { x, words } = cardOf(kit, w, i);
    for (const code of words) uses.add(code);
    return x;
  };

  // 0b. Words gone past without meeting them: each shown, then asked.
  catchUp.forEach((w, i) => {
    knownNow.add(w.code);
    show(introOf(w, i), w.code, []);
    const first = pictureOf(w) ?? meaningOf(w);
    show(onCard(first) ? kit.meaningAlone(w) : first, w.code);
  });
  const caught = out.length;

  // 1. Review: the words met before this lesson that most need meeting again (2, 3, then 4 in the last lesson,
  // which also goes back over this place's own words), asked harder the more often they have been met.
  const freshHere = new Set(here.words.filter((w) => lesson !== 3 && w.lesson === lesson).map((w) => w.code));
  // (in the last lesson, this place's words that few questions have tested come before the others)
  const own = new Set(here.words.map((w) => w.code));
  const fewAsked = (code: string) => (lesson === 3 && everyones?.asked && own.has(code) ? Math.max(0, ASKED_AT_LEAST - (everyones.asked.get(code) ?? 0)) : 0);
  const waits = (code: string) => share(code) * weight(code) + fewAsked(code);
  const reviewable = known
    .filter((w) => !freshHere.has(w.code) && !catchUp.includes(w) && (seqOf(w.code) < place.seq || here.words.some((h) => h.code === w.code && h.lesson < lesson)))
    // (by how much of its target is still missing, so a word to know only comes back as often as a word to use)
    .sort((a, b) => waits(b.code) - waits(a.code) + (rand() - 0.5) * 0.2);
  // (and one more word to know only, still short of its target: such words are met in few sentences)
  const toReview = reviewable.slice(0, full ? 1 : lesson + 1);
  const knowOnly = reviewable.find((w) => w.tier === "know" && need(w.code) > 0 && !toReview.includes(w));
  if (knowOnly && !full) toReview.push(knowOnly);
  // (a word of this place that one question would still leave with two is asked again at the end, another way: in the
  // place of a word the lessons have asked enough, while one of those is left)
  const again = part === "review" ? toReview.filter((w) => ASKED_AT_LEAST - fewAsked(w.code) <= 1) : [];
  const enough = toReview.filter((w) => !fewAsked(w.code)).slice(1);
  const makeWay = new Set(again.length ? enough.slice(-again.length) : []);
  const askedAs = new Map<string, string>();
  const ownAsked = new Set<Exercise>(); // (the last lesson plays these first, and the others before its scene)
  if (part !== "shared") [...toReview.filter((w) => !makeWay.has(w)), ...again].forEach((w, i) => {
    const x = askWord(w, i + lesson);
    const y = askedGap(x) ? meaningOf(w) : x;
    // (not a third question of the same form in a row, nor the word asked the same way twice, when there is another way)
    const fits = (o: Exercise) => !thirdAlike(o) && formOf(o) !== askedAs.get(w.code);
    const other = fits(y) ? null : [readingOf(w), trueFalseOf(w), hear(w)].find((o) => o && fits(o) && !askedGap(o));
    if (!show(other ?? y, w.code)) return;
    askedAs.set(w.code, formOf(other ?? y));
    if (own.has(w.code)) ownAsked.add(other ?? y);
  });

  // 1b. Words and grammar of earlier places that wait most to be met again (from any place, however far back), each in a sentence.
  if (input.back && !gated) {
    const met = new Set(items);
    const asked = new Set(everyones?.exercises.flatMap((x) => (x.kind === "say" ? x.items.map((i) => i.text) : x.kind === "choice" ? [x.prompt] : x.kind === "build" ? [x.answer] : "say" in x && x.say ? [x.say] : [])));
    const old = [...earlier, ...input.back.places].flatMap((p) => p.content.sentences).filter((x) => readsSentence(x, knownNow) && !asked.has(x.ja));
    const waiting = new Map([...input.back.waiting].filter(([c]) => !met.has(c)));
    pickWaiting(old, waiting, new Set([...here.words, ...here.grammar].map((x) => x.code)), BRING_BACK, rand, (s) => codesOf(s, knownNow)).forEach(({ s }, i) => {
      // (read, built, a gap, built from hearing: something to make every other time)
      const x = [() => kit.sentenceMeaning(s), () => order(s, false), () => fillOf(s, "particle") ?? kit.sentenceMeaning(s), () => order(s, true)][i % 4]();
      if (add(x, codesOf(s, knownNow))) meet(codesOf(s, knownNow));
    });
  }
  const marks: Marks = { oldKana, kana, caught, review: out.length, scene: out.length, own: ownAsked };
  if (part === "review") return { exercises: out, items, tested, marks, uses, read };

  // 2. New words, one at a time, each practised before the next comes: shown in a sentence, highlighted there (a
  // replay skips the card), asked two ways, read in another sentence, and the word before it asked again. Every
  // sentence uses only what is known by then.
  const inContext: BuiltSentence[] = [];
  const waysOf = (w: BuiltWord) => [() => hear(w), () => readingOf(w), ...(w.tier === "know" ? [] : [() => wordFor(w)])];
  const meaningIn = (s: BuiltSentence): Exercise => {
    const o = kit.meanings(s, others);
    return { kind: "choice", label: "What does this mean?", prompt: s.ja, promptJa: true, say: s.ja, options: o.options, optionsJa: false, answer: o.answer };
  };
  const from = out.length;
  /** The screens since the student last made an answer (or since the first new word). */
  const sinceMade = () => out.length - out.reduce((at, x, i) => (i >= from && MAKES.has(x.kind) ? i + 1 : at), from);
  const sameThrice = () => out.length > 2 && new Set(out.slice(-3).map(formOf)).size === 1;
  const written = new Set<string>();
  /** One of the new words before the last one written, or else a sentence of what is known by now put in order. */
  const makeOne = (i: number) => {
    for (const b of fresh.slice(0, i)) {
      const x = b.tier === "know" || written.has(b.code) ? null : typeOf(b);
      if (x?.kind !== "type" || justSaid(x.say)) continue;
      written.add(b.code);
      if (show(x, b.code)) return;
    }
    const can = pool.map((p) => p.s).filter((x) => !inContext.includes(x) && x.tiles.length >= BUILD_FROM && readsSentence(x, knownNow) && !justSaid(x.ja) && !justTold(x));
    const s = can.find((x) => fresh.slice(0, i + 1).some((f) => x.words.includes(f.code))) ?? can[0];
    if (!s) return;
    inContext.push(s);
    if (add(order(s, false), codesOf(s, knownNow))) meet(codesOf(s, knownNow));
  };
  fresh.forEach((w, i) => {
    knownNow.add(w.code);
    if (firstTime) show(introOf(w, i), w.code, []);
    // Many new words at once (a long list): words to know only are asked once, and fewer looks back.
    const many = fresh.length > 5;
    // (the word before it, asked again; or one further back, when all there is for that one is the sentence just read)
    let looked = false; // (once for each new word)
    const askBefore = () => {
      if (looked || i === 0 || full || (many && i % 2 === 0)) return;
      looked = true;
      for (const before of fresh.slice(0, i).reverse())
        if (show(vary(wordOfPicture(before) ?? (before.tier === "know" ? meaningOf(before) : wordFor(before)), waysOf(before)), before.code)) break;
    };
    // (not the meaning of the card's own sentence right after the card, which gives it: the word before is asked in
    // between, and with none, the word is asked without a sentence)
    const first = pictureOf(w) ?? meaningOf(w);
    if (onCard(first)) askBefore();
    show(onCard(first) ? kit.meaningAlone(w) : vary(first, waysOf(w)), w.code);
    if (!(many && w.tier === "know")) show(vary(i % 3 === 0 || w.tier === "know" ? hear(w) : i % 3 === 1 ? wordFor(w) : (trueFalseOf(w) ?? hear(w)), waysOf(w)), w.code);
    const readable = pool
      .map((p) => p.s)
      .filter(
        (x) =>
          !inContext.includes(x) &&
          x.words.includes(w.code) &&
          readsSentence(x, knownNow),
      )
      .sort((a, b) => a.tiles.length - b.tiles.length + (rand() - 0.5) * 2);
    // (not the sentence of the question just before, whose English that one shows: another one; with no
    // other, the word before it is asked in between; and when that cannot be, the sentence is left out here)
    let s = many && w.tier === "know" ? undefined : (readable.find((x) => !justTold(x) && !meaningSoon(x.ja)) ?? readable.find((x) => !justTold(x)) ?? readable[0]);
    const between = !!s && justTold(s);
    if (between) {
      askBefore();
      if (justTold(s!)) s = undefined;
    }
    // (every other word's sentence is not only read but built, from its English or from hearing it)
    const longer = i % 2 === 1 && !(many && w.tier === "know") ? readable.find((x) => x.tiles.length >= BUILD_FROM && !justTold(x) && !justSaid(x.ja)) : undefined;
    if (longer) {
      inContext.push(longer);
      if (add(order(longer, i % 4 === 3), codesOf(longer, knownNow))) meet(codesOf(longer, knownNow));
    } else if (s) {
      inContext.push(s);
      const line = s;
      if (add(vary(meaningIn(line), [() => fillOf(line, "particle"), () => order(line, false)]), codesOf(s, knownNow)))
        meet(codesOf(s, knownNow));
    }
    askBefore();
    // Something harder before the next word comes, on the words before it: after the third one, and whenever the student
    // has made nothing for a while.
    if (i < fresh.length - 1 && !full && (i === 2 || sinceMade() >= MADE_WITHIN || sameThrice())) makeOne(i);
    readSome(Math.ceil(toReadNext.length / (fresh.length - i)));
  });
  readSome(toReadNext.length);
  kit.only(null);

  // 3. Grammar introduced in this lesson.
  for (const g of here.grammar.filter((g) => lesson !== 3 && g.lesson === lesson)) {
    if (firstTime) show({ kind: "tip", tip: { pattern: g.label, explanation: g.explain, examples: g.examples.slice(0, 2), ...(g.detail ? { detail: g.detail } : {}) } }, g.code, []);
  }

  // 4. Match: this lesson's new words (or this place's words that need meeting most) with their meanings — pairs
  // and pictures go with single words. (each word and each meaning once: a match finds pairs by them)
  const toMatch = (fresh.length >= 2 ? fresh : here.words.filter((w) => taught.has(w.code)).sort((a, b) => need(b.code) - need(a.code)))
    .filter((w, i, all) => all.findIndex((o) => o.meaning === w.meaning || o.label === w.label) === i)
    .slice(0, 4);
  if (toMatch.length >= 2) {
    const pairOf = (w: BuiltWord) => ({ ja: w.label, en: w.meaning, code: w.code, ...(KANJI.test(w.label) && w.reading !== w.label ? { reading: w.reading } : {}) });
    // Lesson 3 turns it into a memory game (cards face down).
    add(
      lesson === 3 && toMatch.length >= 3
        ? { kind: "memory", pairs: shuffle(toMatch, rand).map((w) => ({ ...pairOf(w), ...(w.picture ? { picture: w.picture } : {}) })) }
        : { kind: "match", pairs: shuffle(toMatch, rand).map((w) => pairOf(w)) },
    );
    meet(toMatch.map((w) => w.code));
  }

  // 5. Sentences: only ones the student can read now, picked one by one for what is still most needed.
  const freshCodes = new Set(fresh.map((w) => w.code));
  const chosen: BuiltSentence[] = [];
  // (a grammar point of this place comes before what is met anyway, until it has been met a few times: few sentences of
  // later places bring it back, and after the last places there are none)
  const ownGrammar = new Set(here.grammar.map((g) => g.code));
  const newPoint = (c: string) => (ownGrammar.has(c) ? 5 * Math.max(0, POINT_MET - (met.get(c) ?? 0)) : 0);
  // (the last lesson of a place of several squares stands on the one that uses the words: long sentences rather than short)
  const long = lesson === 3 && aimOfPractice(practiceOf(here.practice), practiceOf(here.practice)) === "use" ? 0.5 : 0;
  const candidates = pool.map(({ s }) => ({ s, codes: [...new Set(codesOf(s))] }));
  for (let k = 0; k < Math.max(2, SENTENCES[lesson] - inContext.length) && pool.length; k++) {
    let best = -1;
    let bestScore = -Infinity;
    candidates.forEach(({ s, codes }, i) => {
      if (chosen.includes(s) || inContext.includes(s)) return;
      const score =
        codes.reduce((a, c) => a + need(c) * weight(c) + (freshCodes.has(c) ? 10 : 0) + newPoint(c), 0) / Math.sqrt(codes.length || 1) + rand() * 2 + long * s.tiles.length;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best < 0) break;
    const s = pool[best].s;
    chosen.push(s);
    meet(codesOf(s));
  }
  // A different task for each sentence: read it, build it, fill its particle, build it from hearing, find the
  // wrong particle, fill a word.
  // (where a sentence can only be built, from its English and from hearing it by turns)
  const orderVaried = (s: BuiltSentence) => {
    const last = out.at(-1);
    return order(s, last?.kind === "build" && !last.say);
  };
  chosen.forEach((s, i) => {
    const turn = (i + lesson - 1) % 6;
    if (turn === 0) {
      const o = kit.meanings(s, others);
      add({ kind: "choice", label: "What does this mean?", prompt: s.ja, promptJa: true, say: s.ja, options: o.options, optionsJa: false, answer: o.answer }, codesOf(s));
    } else if (turn === 2) add(fillOf(s, "particle") ?? orderVaried(s), codesOf(s));
    else if (turn === 3) add(order(s, true), codesOf(s));
    else if (turn === 4) add(spotOf(s) ?? fillOf(s, "particle") ?? orderVaried(s), codesOf(s));
    else if (turn === 5) add(fillOf(s, "word") ?? spotOf(s) ?? orderVaried(s), codesOf(s));
    else add(orderVaried(s), codesOf(s));
  });
  // Words said from their English alone, from the place's second lesson on: its own that need meeting most, then one or
  // two of the places before.
  if (lesson > 1 && !full) {
    const byNeed = (ws: BuiltWord[]) => ws.filter((w) => taught.has(w.code)).sort((a, b) => share(b.code) - share(a.code));
    const mine = byNeed(here.words);
    const run = recallRun([...mine.slice(0, RECALL_OWN), ...byNeed(reviewable.filter((w) => seqOf(w.code) < place.seq)), ...mine.slice(RECALL_OWN)], known);
    if (run && add(run.x)) meet(run.codes);
  }
  // Say four sentences aloud in a row: the new words' sentences, then the ones just practised.
  const toSay = [...new Set([...inContext, ...chosen])].slice(0, 4);
  if (toSay.length >= 2) add({ kind: "say", unit: "sentence", items: toSay.map((x) => ({ text: x.ja, en: x.en, answers: [x.ja, ...x.accepted] })) });
  // And one picture to match with its sentence, from the sentences the student can read.
  const withPicture = sentenceForPicture(others);
  if (withPicture) {
    const at = Math.max(0, out.length - chosen.length);
    out.splice(at, 0, withPicture.x);
    tested.splice(at, 0, codesOf(withPicture.s));
  }

  marks.scene = out.length;
  // 6. Lesson 3 ends with the place's scene and two questions on it.
  if (lesson === 3 && here.dialogue.length) {
    const lines: Line[] = here.dialogue.map((l) => ({ name: SPEAKER[l.who] ?? l.who, side: l.who === "you" ? "a" : "b", ja: l.ja, en: l.en }));
    // First hear the scene without its text and answer a question on it; then read it.
    const q = here.questions?.length ? here.questions[Math.floor(rand() * here.questions.length)] : null;
    if (q) {
      const all = shuffle([q.right, ...q.wrong], rand);
      add({ kind: "comprehend", lines, question: q.question, options: all, answer: all.indexOf(q.right) }, here.dialogue.flatMap((l) => codesOf(l)));
    }
    add({ kind: "story", lines });
    // Then: what a line means, and how you answer someone (pick your reply from your lines in the scenes so far).
    // Wrong replies come from other scenes: lines from this one could fit too. Only a line that answers the one
    // before it is asked (not one that turns to someone else, or a mistake the scene then corrects), and a wrong
    // reply is never one that answered the same words elsewhere, or the same words said back (こんにちは).
    const replies = here.dialogue.flatMap((l, j) => (j > 0 && answers(here.dialogue, j) ? [{ to: here.dialogue[j - 1], me: l }] : []));
    // The scenes of a town follow one story, and a reply from one can fit a line of another (「外の物を中に運んで
    // おきましょう。」 to 「台風が来たよ。」): lines of places further back come first, then the recent ones, never one that fits
    // almost anything (ありがとうございます。) or shares a word with the line answered. (And the question is what was
    // said in the scene just read, as a line of another story can still be a good answer: 「じゃ、この家に残りますか。」.) Only where too few are left
    // (the first scenes) does any line do.
    const yoursFor = (to: { ja: string; words: string[] }) => {
      const linesOf = (ps: PlaceData[]) =>
        ps.flatMap((p) =>
          p.content.dialogue.filter(
            (l, j, ls) => l.who === "you" && !shownWrong(ls, j) && plain(l.ja) !== plain(to.ja) && !(j > 0 && plain(ls[j - 1].ja) === plain(to.ja)),
          ),
        );
      const apart = (ps: PlaceData[]) => linesOf(ps).filter((l) => !FITS_ANY.test(plain(l.ja)) && !(GREETS.test(to.ja) && GREETS.test(l.ja)) && !l.words.some((c) => to.words.includes(c)));
      const tiers = [apart(input.far ?? []), apart(earlier), linesOf(earlier)].map((ls) => [...new Set(ls.map((l) => l.ja))]);
      return tiers.find((t) => t.length >= 3) ?? tiers[2];
    };
    const asked = shuffle(replies, rand).slice(0, 2);
    for (const l of shuffle(here.dialogue, rand).slice(0, asked.length ? 1 : 2)) {
      const o = options(l.en, here.dialogue.map((x) => x.en));
      add({ kind: "choice", label: l.who === "you" ? "What does your line mean?" : `What does ${SPEAKER[l.who] ?? l.who} say?`, prompt: l.ja, promptJa: true, say: l.ja, voice: voiceOfSpeaker(l.who), options: o.options, optionsJa: false, answer: o.answer }, codesOf(l));
    }
    for (const { to, me } of asked) {
      const o = options(me.ja, yoursFor(to));
      if (o.options.length < 3) continue;
      add({
        kind: "choice",
        label: `${SPEAKER[to.who] ?? to.who} said this in the scene. What did you answer?`,
        prompt: to.ja,
        promptJa: true,
        say: to.ja,
        voice: voiceOfSpeaker(to.who),
        options: o.options,
        optionsJa: true,
        answer: o.answer,
        correct: `${me.ja} — ${me.en}`,
      }, codesOf(me));
    }
    // Play your part: say your lines of the scene aloud, in order.
    const mine = here.dialogue.filter((l, j) => l.who === "you" && !shownWrong(here.dialogue, j));
    if (mine.length) add({ kind: "say", unit: "sentence", items: mine.slice(0, 4).map((l) => ({ text: l.ja, en: l.en, answers: [l.ja] })) });
    for (const l of here.dialogue) meet(codesOf(l));
  }
  for (const code of tested.flat()) uses.add(code); // (what is asked and not counted as met: the picture's sentence)
  return { exercises: out, items, tested, marks, uses, read };
}
