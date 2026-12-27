/**
 * A lesson of practice alone (docs/教材の構成.md, 3): nothing new, one skill, the place's own words in as many different
 * sentences as its content has, with a few sentences for words of earlier places mixed in. The sentences are picked one
 * by one for the words asked least so far; every practice lesson of the place is picked in turn from the first, so a
 * later one takes the sentences the ones before it did not use. Where the place takes several squares, the first ones take
 * its short sentences and the last its long ones, asked as wholes. The first time through, only the sentences for
 * earlier places' words are the student's own; the rest is the same for everyone. Pure and seeded.
 */
import type { BuiltPlace, BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { isGraded, rng, shuffle, type Exercise } from "./build";
import { makeKit, PARTICLES, type Kit } from "./kit";
import { pickWaiting } from "./mix";
import { aimOfPractice, skillOf, type Aim, type Skill } from "./order";
import { type BuiltLesson, cardOf, gonePast, type PlaceData } from "./place";
import { practised, readsSentence } from "./readable";
import { recallRun } from "./recall";
import { taughtBy } from "./rules";

/** Questions on this place's words, and on words of earlier places, in one lesson. */
export const OWN = 16;
export const MIXED = 4;
/** Runs of sentences said aloud in the last lesson of practice (each counts as one of the questions). */
const SAY_RUNS = 3;
const SAY_EACH = 3;
/** The sentence each square of a place looks for, from the place's shortest (0) to its longest (1), and how much that
 * weighs against how often its words were asked (1: as much as one question). */
const LENGTH: Record<Aim, number> = { learn: 0.2, practice: 0.4, use: 1 };
const LENGTH_WEIGHT = 4;

export type PracticeInput = {
  place: PlaceData;
  earlier: PlaceData[]; // recent places before this one: their words may come back, and stand among the choices
  back?: PlaceData[]; // further places of the words that wait most
  before: Set<string>; // every syllabus code taught before this place
  seen: ReadonlyMap<string, number>; // meetings so far, by syllabus code
  waiting: ReadonlyMap<string, number>; // how much each met item waits to be met again (lib/lesson/mix.ts)
  index: number; // which practice lesson of the place, from 1
  practice: number; // how many the place has
  firstTime: boolean;
  seed: number;
  upTo?: number; // only what the place has taught by the end of this lesson, by its number (else all of it)
  asked?: ReadonlyMap<string, number>; // how often each sentence was asked of the student, by its text (else unknown)
  missed?: ReadonlySet<string>; // the items the student got wrong lately and has not put right yet
  sample?: number; // another run of the dice for the student's own questions, the first time (lib/lesson/place.ts)
};

type Ask = { s: BuiltSentence; code: string };

/** The place's sentences for practice lesson `index`: those that bring the words asked least, no sentence twice in a
 * lesson and none again while others with the word are unused. */
export const pickOwn = (content: BuiltPlace, sentences: readonly BuiltSentence[], index: number, practice: number, seed: number): Ask[] =>
  ownLessons(content, sentences, index, practice, seed)[index - 1];

/** Where each sentence stands among the others by its length in tiles, 0 the shortest to 1 the longest. */
function lengthRanks(sentences: readonly BuiltSentence[]): Map<BuiltSentence, number> {
  const lengths = sentences.map((s) => s.tiles.length);
  return new Map(
    sentences.map((s, i) => {
      const shorter = lengths.filter((n) => n < lengths[i]).length;
      const same = lengths.filter((n) => n === lengths[i]).length;
      return [s, (shorter + (same - 1) / 2) / Math.max(1, lengths.length - 1)];
    }),
  );
}

/** The same for every practice lesson up to `index`. */
export function ownLessons(content: BuiltPlace, sentences: readonly BuiltSentence[], index: number, practice: number, seed: number): Ask[][] {
  const rand = rng(seed * 7919 + content.seq);
  const share = new Map(content.words.map((w) => [w.code, w.tier === "know" ? 0.5 : 1]));
  const asked = new Map<string, number>();
  const used = new Map<string, number>();
  const long = lengthRanks(sentences);
  const lessons: Ask[][] = [];
  for (let k = 1; k <= index; k++) {
    const lesson: Ask[] = [];
    const aim = aimOfPractice(k, practice);
    lessons.push(lesson);
    while (lesson.length < OWN) {
      let best: Ask | null = null;
      let top = -Infinity;
      for (const s of sentences) {
        if (lesson.some((l) => l.s.ja === s.ja)) continue;
        const codes = [...new Set(s.words)].filter((c) => share.has(c));
        if (!codes.length) continue;
        // (how far behind each word is: how often it was asked, for what it should be)
        const behind = (c: string) => (asked.get(c) ?? 0) / share.get(c)!;
        const code = codes.reduce((a, b) => (behind(b) < behind(a) ? b : a));
        const score = -behind(code) + 0.4 * (codes.length - 1) - 1.5 * (used.get(s.ja) ?? 0) + rand() * 0.5 - (aim ? LENGTH_WEIGHT * Math.abs(long.get(s)! - LENGTH[aim]) : 0);
        if (score > top) {
          top = score;
          best = { s, code };
        }
      }
      if (!best) break;
      lesson.push(best);
      used.set(best.s.ja, (used.get(best.s.ja) ?? 0) + 1);
      for (const c of new Set(best.s.words)) if (share.has(c)) asked.set(c, (asked.get(c) ?? 0) + 1);
    }
  }
  return lessons;
}

/** Questions of a lesson answered by writing one of the place's words into its sentence. */
const WRITTEN: Partial<Record<Skill, number>> = { listen: 5, fill: 3, say: 8 };

/** Which of a lesson's questions have a word written, and which word: always the one written least so far, so that
 * every word to use is written through the lessons of the place. By the place in `lessons` of the last one. */
function toWrite(lessons: Ask[][], practice: number, can: (s: BuiltSentence, code: string) => boolean): Map<Ask, string> {
  const written = new Map<string, number>();
  let plan = new Map<Ask, string>();
  lessons.forEach((asks, k) => {
    plan = new Map();
    const options = asks.flatMap((ask, at) => [...new Set(ask.s.words)].filter((c) => can(ask.s, c)).map((code) => ({ ask, at, code })));
    const skill = skillOf(k + 1, practice);
    const apart = skill === "say" ? 1 : 2; // (nor two questions in a row, but where writing is the point)
    for (let n = WRITTEN[skill] ?? 0; n > 0; n--) {
      const free = options.filter((o) => ![...plan].some(([a, c]) => c === o.code || Math.abs(asks.indexOf(a) - o.at) < apart));
      if (!free.length) break;
      // (of those written as little, the one with the fewest sentences left goes first)
      const chances = (code: string) => free.filter((o) => o.code === code).length;
      const next = free.reduce((a, b) => ((written.get(b.code) ?? 0) - (written.get(a.code) ?? 0) || chances(b.code) - chances(a.code)) < 0 ? b : a);
      plan.set(next.ask, next.code);
      written.set(next.code, (written.get(next.code) ?? 0) + 1);
    }
  });
  return plan;
}

/** The ways each skill asks a sentence (and a word in it), taken in turn; one that cannot be made from the sentence
 * gives way to the next. `whole`: answering takes the whole sentence, not the one word. */
type Way = { whole: boolean; make: (kit: Kit, s: BuiltSentence, w: BuiltWord) => Exercise | null };
const meaning: Way = { whole: true, make: (kit, s) => kit.sentenceMeaning(s, true) };
const say: Way = { whole: true, make: (kit, s) => kit.build(s, false) };
const heard: Way = { whole: true, make: (kit, s) => kit.build(s, true) };
const word: Way = { whole: false, make: (kit, _s, w) => kit.wordFor(w) };
const reading: Way = { whole: false, make: (kit, _s, w) => kit.readingOf(w) };
const express: Way = { whole: true, make: (kit, _s, w) => kit.sentenceFor(w) };
const hear: Way = { whole: true, make: (kit, _s, w) => kit.hear(w) };
const heardMeaning: Way = { whole: true, make: (kit, s) => kit.heardMeaning(s) };
const particle: Way = { whole: true, make: (kit, s) => kit.fillOf(s, "particle") };
const gap: Way = { whole: true, make: (kit, s) => kit.fillOf(s, "word") };
const spot: Way = { whole: true, make: (kit, s) => kit.spotOf(s) };
// (words to know only are never asked to be written)
const write: Way = { whole: false, make: (kit, _s, w) => (w.tier === "know" ? null : kit.typeOf(w)) };
const dictation: Way = { whole: false, make: (kit, _s, w) => (w.tier === "know" ? null : kit.listenTypeOf(w)) };
const truth: Way = { whole: false, make: (kit, _s, w) => kit.trueFalseOf(w) };
const WAYS: Record<Skill, Way[]> = {
  read: [meaning, express, reading, meaning, word, truth],
  listen: [hear, heard],
  fill: [particle, word, spot, gap],
  build: [say, express, say, heard],
  say: [say],
};
/** On the square that uses the words, whole sentences only: nothing asks one word alone. */
const USE_WAYS: Partial<Record<Skill, Way[]>> = {
  read: [meaning, express, spot, meaning, say],
  listen: [heardMeaning, heard],
};

/** How a question looks to the student: its kind, and for a choice what it asks. */
const shape = (x: Exercise) => (x.kind === "choice" ? `choice ${x.label}` : x.kind === "build" ? `build ${!!x.say}` : x.kind);

export function buildPracticeLesson(input: PracticeInput): BuiltLesson {
  const lesson = input.firstTime ? firstLesson(input) : build(input);
  const cards = passedBy(input, lesson);
  return {
    exercises: [...cards.exercises, ...lesson.exercises],
    tested: [...cards.tested, ...lesson.tested],
    shared: [...cards.exercises.map(() => false), ...lesson.shared],
    items: [...cards.items, ...lesson.items],
  };
}

/** The words of this place and those before that the student went past without meeting (moved there since). */
export const unmetIn = ({ back, earlier, place, seen, upTo }: PracticeInput) => gonePast([...(back ?? []), ...earlier, place], seen, (p, w) => p !== place || !upTo || w.lesson < upTo);
export const usedIn = (lesson: Pick<BuiltLesson, "items" | "tested">) => new Set([...lesson.items, ...lesson.tested.flat()]);

/** What is asked of such a word after its card. */
type AskWord = (parts: ReturnType<typeof partsOf>, w: BuiltWord, known: ReadonlySet<string>) => { x: Exercise; items: readonly string[]; tests: readonly string[] }[];
const pictureOrMeaning: AskWord = ({ kit }, w) => [{ x: kit.pictureOf(w) ?? kit.meaningAlone(w), items: [w.code], tests: [w.code] }];

/** Such words that the lesson uses, before it: each shown, then asked. The lesson itself stays as it is. */
export function passedBy(input: PracticeInput, lesson: BuiltLesson, askWord: AskWord = pictureOrMeaning): Omit<BuiltLesson, "shared"> {
  const unmet = unmetIn(input);
  const used = usedIn(lesson);
  const out: Omit<BuiltLesson, "shared"> = { exercises: [], items: [], tested: [] };
  const coming = unmet.filter((w) => used.has(w.code));
  if (!coming.length) return out;
  const parts = partsOf(input, rng((input.seed + 2000) * 101 + input.place.seq * 13 + input.index));
  const { kit, taught } = parts;
  const known = new Set([...taught].filter((c) => !unmet.some((w) => w.code === c)));
  kit.only((s) => readsSentence(s, known), known);
  coming.forEach((w, i) => {
    known.add(w.code);
    const card = cardOf(kit, w, i).x;
    kit.shown(card);
    out.exercises.push(card);
    out.tested.push([]);
    out.items.push(w.code);
    for (const m of askWord(parts, w, known)) {
      kit.shown(m.x);
      out.exercises.push(m.x);
      out.tested.push([...m.tests]);
      out.items.push(...m.items);
    }
  });
  return out;
}

/** The first time: everyone's lesson, with the student's own questions among it. */
function firstLesson(input: PracticeInput): BuiltLesson {
  const all = build({ ...input, back: undefined, waiting: new Map() });
  const mine = mixedIn(input, all);
  const out: BuiltLesson = { exercises: [], items: [...mine.flatMap((m) => m.codes), ...all.items], tested: [], shared: [] };
  all.exercises.forEach((x, i) => {
    for (const m of mine.filter((m) => m.at === i)) {
      out.exercises.push(m.x);
      out.tested.push(m.tests);
      out.shared.push(false);
    }
    out.exercises.push(x);
    out.tested.push(all.tested[i]);
    out.shared.push(true);
  });
  return out;
}

/** What a lesson's questions are made from: the sentences and words of its places, as known by then. */
export function partsOf({ place, earlier, back, before, upTo }: PracticeInput, rand: () => number) {
  const here = place.content;
  const all = [...(back ?? []), ...earlier, place];
  const own = new Set([...here.words, ...here.grammar].map((x) => x.code));
  const taught = new Set([...before, ...[...here.words, ...here.grammar].filter((x) => !upTo || taughtBy(x.lesson, upTo)).map((x) => x.code)]);
  const words = new Map(all.flatMap((p) => p.content.words).map((w) => [w.code, w] as const));
  const readable = (p: PlaceData) => p.content.sentences.filter((s) => readsSentence(s, taught));
  const mine = readable(place);
  const old = all.slice(0, -1).flatMap(readable);
  const sentences = [...mine, ...old];
  const kit = makeKit({
    rand,
    known: [...words.values()].filter((w) => taught.has(w.code)),
    wordByCode: words,
    isCore: (w) => w.tier === "use" || own.has(w.code),
    particles: new Set(sentences.flatMap((s) => s.tiles.filter((t) => PARTICLES.has(t)))),
    sentences,
    gated: false,
    koreKnown: sentences.some((s) => s.ja.startsWith("これは")),
  });
  return { here, own, taught, words, mine, old, kit, codesOf: (s: BuiltSentence) => [...new Set(practised(s, taught))] };
}

const waysOf = (index: number, practice: number): Way[] => {
  const skill = skillOf(index, practice);
  return (aimOfPractice(index, practice) === "use" && USE_WAYS[skill]) || WAYS[skill];
};

/** A question on a sentence: its turn's way, or the next that can be made and does not ask as the questions beside it do.
 * `twice` is a shape the two questions before have both had: a third in a row is asked another way, a sentence heard
 * or one to say from its meaning, even where the square's ways have no other (3-3's tiles, five in a row). */
function askIn(kit: Kit, ways: Way[], turn: number, s: BuiltSentence, w: BuiltWord, beside: (Exercise | undefined)[], twice?: string): { x: Exercise; whole: boolean } {
  const made = (list: Way[]) =>
    list.flatMap((way) => {
      const x = way.make(kit, s, w);
      return x && !("options" in x && x.options.length < 2) ? [{ x, whole: way.whole }] : [];
    });
  const first = made([...ways.map((_, k) => ways[(turn + k) % ways.length]), say]);
  const shapes = beside.flatMap((x) => (x ? [shape(x)] : []));
  const pick = first.find((m) => !shapes.includes(shape(m.x))) ?? first[0];
  if (!twice || shape(pick.x) !== twice) return pick;
  // (made only when needed, so that no other lesson changes)
  return made([heard, express, meaning]).find((m) => shape(m.x) !== twice) ?? pick;
}

/** The student's own questions of a first lesson, on the words of earlier places that wait most: each with where it
 * comes among everyone's (before the question of that number), spread evenly. */
function mixedIn(input: PracticeInput, all: BuiltLesson): { at: number; x: Exercise; codes: string[]; tests: string[] }[] {
  const { place, waiting, index, seed, sample = 0 } = input;
  const rand = rng((seed + sample + 1000) * 101 + place.seq * 13 + index);
  const everyones = all.exercises;
  const { own, words, old, kit, codesOf } = partsOf(input, rand);
  // (no sentence with a word never met, but those the lesson uses anyway, which are shown first)
  const used = usedIn(all);
  const unmet = new Set(unmetIn(input).map((w) => w.code).filter((c) => !used.has(c)));
  const picked = pickWaiting(old.filter((s) => !s.words.some((c) => unmet.has(c))), new Map([...waiting].filter(([c]) => words.has(c))), own, MIXED, rand);
  const step = Math.max(1, Math.floor(everyones.length / (picked.length + 1)));
  return picked.map(({ s, code }, i) => {
    const at = Math.min((i + 1) * step, everyones.length - 1);
    kit.focus(s.ja);
    const { x, whole } = askIn(kit, waysOf(index, input.practice), i, s, words.get(code)!, [everyones[at - 1], everyones[at]]);
    kit.shown(x);
    return { at, x, codes: codesOf(s), tests: isGraded(x) ? (whole ? codesOf(s) : [code]) : [] };
  });
}

/** The lesson as one, with the words that wait in it. */
function build(input: PracticeInput): BuiltLesson {
  const { place, waiting, index, seed } = input;
  const rand = rng(seed * 101 + place.seq * 13 + index);
  const { here, own, taught, words, mine, old, kit, codesOf } = partsOf(input, rand);
  const skill = skillOf(index, input.practice);

  const lessons = ownLessons(here, mine, index, input.practice, seed);
  const plan = toWrite(lessons, input.practice, (s, c) => {
    const w = words.get(c);
    if (!w || !own.has(c) || w.tier === "know") return false;
    kit.focus(s.ja);
    const x = kit.typeOf(w);
    return x?.kind === "type" && x.say === s.ja;
  });
  // (what is said aloud comes from the last sentences: those with a word to write go first)
  const asks = lessons[index - 1];
  if (skill === "say") asks.sort((a, b) => Number(plan.has(b)) - Number(plan.has(a)));
  // The words of earlier places come between this place's, evenly.
  const back = pickWaiting(old, new Map([...waiting].filter(([c]) => words.has(c))), own, MIXED, rand);
  const step = Math.max(1, Math.floor(asks.length / (back.length + 1)));
  back.forEach((b, i) => asks.splice((i + 1) * step + i, 0, b));

  const exercises: Exercise[] = [];
  const items: string[] = [];
  const tested: string[][] = [];
  const add = (x: Exercise, met: string[], tests: string[]) => {
    exercises.push(x);
    kit.shown(x);
    items.push(...met);
    tested.push(isGraded(x) && x.kind !== "say" && x.kind !== "recall" ? tests : []);
  };

  // The lesson that speaks opens with words said from their English alone, before any sentence shows them.
  if (skill === "say") {
    const run = recallRun(shuffle(here.words, rand), [...words.values()].filter((w) => taught.has(w.code)));
    if (run) add(run.x, run.codes, []);
  }

  // Said aloud: the sentences of the last questions, a few in a row.
  const aloud = skill === "say" && asks.length > SAY_RUNS * SAY_EACH ? asks.splice(-SAY_RUNS * SAY_EACH) : [];
  const runEvery = Math.ceil(asks.length / SAY_RUNS);
  const ways = waysOf(index, input.practice);
  asks.forEach((ask, i) => {
    const { s } = ask;
    const code = plan.get(ask) ?? ask.code;
    const w = words.get(code)!;
    kit.focus(s.ja);
    const written = plan.has(ask) ? (skill === "listen" || i % 2 === 1 ? dictation : write).make(kit, s, w) : null;
    const [a, b] = [exercises.at(-2), exercises.at(-1)];
    const twice = a && b && shape(a) === shape(b) ? shape(b) : undefined;
    const pick = written ? { x: written, whole: false } : askIn(kit, ways, i, s, w, [b], twice);
    add(pick.x, codesOf(s), pick.whole ? codesOf(s) : [code]);
    if (aloud.length && ((i + 1) % runEvery === 0 || i === asks.length - 1)) {
      const run = aloud.splice(0, SAY_EACH);
      add({ kind: "say", unit: "sentence", items: run.map(({ s: x }) => ({ text: x.ja, en: x.en, answers: [x.ja, ...x.accepted] })) }, run.flatMap((r) => codesOf(r.s)), []);
    }
  });
  kit.focus(null);
  return { exercises, items, tested, shared: exercises.map(() => false) };
}
