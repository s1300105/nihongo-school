/**
 * A lesson of practice alone (docs/教材の構成.md, 3): nothing new, one skill, the place's own words in as many different
 * sentences as its content has, with a few sentences for words of earlier places mixed in. The sentences are picked one
 * by one for the words asked least so far; every practice lesson of the place is picked in turn from the first, so a
 * later one takes the sentences the ones before it did not use. Pure and seeded.
 */
import type { BuiltPlace, BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { isGraded, rng, type Exercise } from "./build";
import { makeKit, PARTICLES, type Kit } from "./kit";
import { pickWaiting } from "./mix";
import { skillOf, type Skill } from "./order";
import type { PlaceData } from "./place";
import { readsSentence } from "./readable";

/** Questions on this place's words, and on words of earlier places, in one lesson. */
export const OWN = 16;
export const MIXED = 4;
/** Runs of sentences said aloud in the last lesson of practice (each counts as one of the questions). */
const SAY_RUNS = 3;
const SAY_EACH = 3;

export type PracticeInput = {
  place: PlaceData;
  earlier: PlaceData[]; // places before this one whose words may come back
  before: Set<string>; // every syllabus code taught before this place
  waiting: ReadonlyMap<string, number>; // how much each met item waits to be met again (lib/lesson/mix.ts)
  index: number; // which practice lesson of the place, from 1
  practice: number; // how many the place has
  seed: number;
};

type Ask = { s: BuiltSentence; code: string };

/** The place's sentences for practice lesson `index`: those that bring the words asked least, no sentence twice in a
 * lesson and none again while others with the word are unused. */
export function pickOwn(content: BuiltPlace, sentences: readonly BuiltSentence[], index: number, seed: number): Ask[] {
  const rand = rng(seed * 7919 + content.seq);
  const share = new Map(content.words.map((w) => [w.code, w.tier === "know" ? 0.5 : 1]));
  const asked = new Map<string, number>();
  const used = new Map<string, number>();
  let lesson: Ask[] = [];
  for (let k = 1; k <= index; k++) {
    lesson = [];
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
        const score = -behind(code) + 0.4 * (codes.length - 1) - 1.5 * (used.get(s.ja) ?? 0) + rand() * 0.5;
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
  return lesson;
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
const particle: Way = { whole: true, make: (kit, s) => kit.fillOf(s, "particle") };
const gap: Way = { whole: true, make: (kit, s) => kit.fillOf(s, "word") };
const spot: Way = { whole: true, make: (kit, s) => kit.spotOf(s) };
// (words to know only are never asked to be written)
const write: Way = { whole: false, make: (kit, _s, w) => (w.tier === "know" ? null : kit.typeOf(w)) };
const dictation: Way = { whole: false, make: (kit, _s, w) => (w.tier === "know" ? null : kit.listenTypeOf(w)) };
const truth: Way = { whole: false, make: (kit, _s, w) => kit.trueFalseOf(w) };
const WAYS: Record<Skill, Way[]> = {
  read: [meaning, express, reading, meaning, word, truth],
  listen: [hear, heard, dictation, heard],
  fill: [particle, word, spot, gap],
  build: [say, express, say, heard],
  say: [write, dictation, say],
};

/** How a question looks to the student: its kind, and for a choice what it asks. */
const shape = (x: Exercise) => (x.kind === "choice" ? `choice ${x.label}` : x.kind === "build" ? `build ${!!x.say}` : x.kind);

export function buildPracticeLesson(input: PracticeInput): { exercises: Exercise[]; items: string[]; tested: string[][] } {
  const { place, earlier, before, waiting, index, seed } = input;
  const rand = rng(seed * 101 + place.seq * 13 + index);
  const here = place.content;
  const all = [...earlier, place];
  const own = new Set([...here.words, ...here.grammar].map((x) => x.code));
  const taught = new Set([...before, ...own]);
  const words = new Map(all.flatMap((p) => p.content.words).map((w) => [w.code, w] as const));
  const readable = (p: PlaceData) => p.content.sentences.filter((s) => readsSentence(s, taught));
  const mine = readable(place);
  const old = earlier.flatMap(readable);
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
  const skill = skillOf(index, input.practice);

  const asks = pickOwn(here, mine, index, seed);
  // The words of earlier places come between this place's, evenly.
  const back = pickWaiting(old, new Map([...waiting].filter(([c]) => words.has(c))), own, MIXED, rand);
  const step = Math.max(1, Math.floor(asks.length / (back.length + 1)));
  back.forEach((b, i) => asks.splice((i + 1) * step + i, 0, b));

  const exercises: Exercise[] = [];
  const items: string[] = [];
  const tested: string[][] = [];
  const codesOf = (s: BuiltSentence) => [...new Set([...s.words, ...s.grammar.map((alts) => alts.find((c) => taught.has(c)) ?? alts[0])])];
  const add = (x: Exercise, met: string[], tests: string[]) => {
    exercises.push(x);
    kit.shown(x);
    items.push(...met);
    tested.push(isGraded(x) && x.kind !== "say" ? tests : []);
  };

  // Said aloud: the sentences of the last questions, a few in a row.
  const aloud = skill === "say" && asks.length > SAY_RUNS * SAY_EACH ? asks.splice(-SAY_RUNS * SAY_EACH) : [];
  const runEvery = Math.ceil(asks.length / SAY_RUNS);
  const ways = WAYS[skill];
  asks.forEach(({ s, code }, i) => {
    const w = words.get(code)!;
    kit.focus(s.ja);
    // (its turn's way, or the next that can be made and does not ask as the last question did)
    const last = exercises.at(-1);
    const made = [...ways.map((_, k) => ways[(i + k) % ways.length]), say].flatMap((way) => {
      const x = way.make(kit, s, w);
      return x && !("options" in x && x.options.length < 2) ? [{ x, whole: way.whole }] : [];
    });
    const pick = made.find((m) => shape(m.x) !== (last && shape(last))) ?? made[0];
    add(pick.x, codesOf(s), pick.whole ? codesOf(s) : [code]);
    if (aloud.length && ((i + 1) % runEvery === 0 || i === asks.length - 1)) {
      const run = aloud.splice(0, SAY_EACH);
      add({ kind: "say", unit: "sentence", items: run.map(({ s: x }) => ({ text: x.ja, en: x.en, answers: [x.ja, ...x.accepted] })) }, run.flatMap((r) => codesOf(r.s)), []);
    }
  });
  kit.focus(null);
  return { exercises, items, tested };
}
