/**
 * The tengu's gate (関所, docs/ゲームと学び方.md): the test at the end of a rank's towns. 30 questions in three parts,
 * made by rule from the rank's place content with the same exercise parts as the lessons (lib/lesson/kit.ts):
 *
 *   words (10): a word's meaning, its reading, its picture, the word for a gap
 *   grammar (10): a particle filled in, a sentence built from tiles, the wrong particle found
 *   reading and listening (10): 5 sentences read for their meaning, 5 heard and picked
 *
 * The items come from every town alike, the student's weak ones (low stability, often forgotten) a little more often.
 * Nothing is said aloud by the student and nothing is typed, so a test is not failed for a microphone or a keyboard.
 */
import type { PlaceData } from "./place";
import type { BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { rng, shuffle, type Exercise } from "./build";
import { makeKit, PARTICLES, type Kit } from "./kit";
import { reviewables } from "./review";
import { strengthOf, type Memory } from "@/lib/memory";

export type GatePart = "words" | "grammar" | "reading";
export const GATE_PARTS: Record<GatePart, { count: number; title: string }> = {
  words: { count: 10, title: "Words" },
  grammar: { count: 10, title: "Grammar" },
  reading: { count: 10, title: "Reading & listening" },
};
export const GATE_TOTAL = 30;
export const GATE_PASS = 24;
/** Places in a town (a town's places are seq 1–9, 10–18, …). */
const TOWN_SIZE = 9;

export type GateInput = {
  places: PlaceData[]; // the rank's places that have content
  memory: ReadonlyMap<string, Pick<Memory, "stability" | "last_grade" | "lapses">>;
  seed: number;
};

export type BuiltGate = {
  exercises: Exercise[];
  parts: GatePart[]; // the part each exercise belongs to
  tested: string[][]; // the items each exercise tests
};

/** How much more often an item comes up: weak ones three times as often as strong ones, more if often forgotten. */
export function weightOf(m: Pick<Memory, "stability" | "last_grade" | "lapses"> | undefined) {
  const s = strengthOf(m ?? null);
  return (s === "weak" ? 3 : s === "mid" ? 2 : 1) + Math.min(2, m?.lapses ?? 0);
}

/**
 * n items spread over the towns: the towns taken in turn (from a shuffled order), in each the item with the best
 * weighted random key (Efraimidis–Spirakis), none twice.
 */
export function spread<T>(byTown: Map<number, T[]>, n: number, weight: (x: T) => number, rand: () => number): T[] {
  const keyed = new Map([...byTown].map(([t, xs]) => [t, xs.map((x) => ({ x, k: Math.pow(rand(), 1 / weight(x)) })).sort((a, b) => b.k - a.k)]));
  const towns = shuffle([...keyed.keys()].sort((a, b) => a - b), rand);
  const out: T[] = [];
  for (let round = 0; out.length < n && towns.some((t) => keyed.get(t)!.length); round++)
    for (const t of towns) {
      const next = keyed.get(t)!.shift();
      if (next) out.push(next.x);
      if (out.length >= n) break;
    }
  return out;
}

const townOf = (seq: number) => Math.ceil(seq / TOWN_SIZE);

export function buildGate(input: GateInput): BuiltGate {
  const rand = rng(input.seed * 71 + 5);
  const places = [...input.places].sort((a, b) => a.seq - b.seq);
  const { words, grammar } = reviewables(places);
  const sentences: BuiltSentence[] = [];
  const seenJa = new Set<string>();
  for (const p of places)
    for (const s of p.content.sentences)
      if (!seenJa.has(s.ja)) {
        seenJa.add(s.ja);
        sentences.push(s);
      }
  const kit: Kit = makeKit({
    rand,
    known: [...words.values()],
    wordByCode: words,
    isCore: (k) => k.tier === "use",
    particles: new Set(sentences.flatMap((s) => s.tiles.filter((t) => PARTICLES.has(t)))),
    sentences,
    gated: false,
    koreKnown: sentences.some((s) => s.ja.startsWith("これは")),
  });
  // Where each item is first taught (its town).
  const wordTown = new Map<string, number>();
  const grammarTown = new Map<string, number>();
  const sentenceTown = new Map<BuiltSentence, number>();
  for (const p of places) {
    for (const w of p.content.words) if (!wordTown.has(w.code)) wordTown.set(w.code, townOf(p.seq));
    for (const g of p.content.grammar) if (!grammarTown.has(g.code)) grammarTown.set(g.code, townOf(p.seq));
  }
  for (const s of sentences) sentenceTown.set(s, Math.max(1, ...s.words.map((c) => wordTown.get(c) ?? 1)));
  const group = <T>(xs: T[], town: (x: T) => number) => {
    const m = new Map<number, T[]>();
    for (const x of xs) m.set(town(x), [...(m.get(town(x)) ?? []), x]);
    return m;
  };
  const weight = (code: string) => weightOf(input.memory.get(code));

  const exercises: Exercise[] = [];
  const parts: GatePart[] = [];
  const tested: string[][] = [];
  const add = (part: GatePart, x: Exercise, codes: string[]) => {
    exercises.push(x);
    parts.push(part);
    tested.push(codes);
  };

  // Words: those that stand in a sentence (so each can be asked in one), from every town.
  const askable = [...words.values()].filter((w) => sentences.some((s) => s.words.includes(w.code)));
  const pickedWords = spread(group(askable, (w) => wordTown.get(w.code) ?? 1), GATE_PARTS.words.count + 5, (w) => weight(w.code), rand);
  const forWords = pickedWords.slice(0, GATE_PARTS.words.count);
  const forListening = pickedWords.slice(GATE_PARTS.words.count);
  forWords.forEach((w, i) => {
    const x = [
      () => kit.meaningOf(w),
      () => kit.readingOf(w) ?? kit.wordFor(w),
      () => kit.pictureOf(w) ?? kit.wordOfPicture(w) ?? kit.wordFor(w),
      () => kit.wordFor(w),
    ][i % 4]();
    add("words", x, [w.code]);
  });

  // Grammar: a point in one of its sentences, each sentence once.
  const used = new Set<BuiltSentence>();
  const withSentence = [...grammar.values()].filter((g) => sentences.some((s) => s.grammar.some((alts) => alts.includes(g.code)) && s.tiles.length >= 3));
  const pickedGrammar = spread(group(withSentence, (g) => grammarTown.get(g.code) ?? 1), GATE_PARTS.grammar.count, (g) => weight(g.code), rand);
  pickedGrammar.forEach((g, i) => {
    const options = sentences.filter((s) => !used.has(s) && s.tiles.length >= 3 && s.grammar.some((alts) => alts.includes(g.code)));
    const s = shuffle(options, rand)[0];
    if (!s) return;
    used.add(s);
    const x = [() => kit.fillOf(s, "particle") ?? kit.build(s, false), () => kit.build(s, false), () => kit.spotOf(s) ?? kit.build(s, false)][i % 3]();
    add("grammar", x, [g.code]);
  });

  // Reading: sentences long enough to read, the weaker their words the likelier, from every town.
  const toRead = sentences.filter((s) => !used.has(s) && s.ja.length >= 8 && s.words.length >= 2);
  const sentenceWeight = (s: BuiltSentence) => Math.max(...s.words.map(weight));
  spread(group(toRead, (s) => sentenceTown.get(s) ?? 1), 5, sentenceWeight, rand).forEach((s) => {
    used.add(s);
    add("reading", kit.sentenceMeaning(s), [...s.words]);
  });
  // Listening: a word's sentence heard, picked among the same sentence with other words in its place.
  // (When too few words can stand in its place, the sentence is picked among other sentences of about its length.)
  forListening.forEach((w) => {
    const x = kit.hear(w);
    if (x.kind === "listen") return add("reading", x, [w.code]);
    const s = shuffle(sentences.filter((y) => y.words.includes(w.code)), rand)[0];
    const others = shuffle(sentences.filter((y) => y !== s && Math.abs(y.ja.length - s.ja.length) <= 4), rand).slice(0, 3);
    const options = shuffle([s.ja, ...others.map((y) => y.ja)], rand);
    add("reading", { kind: "listen", say: s.ja, options, answer: options.indexOf(s.ja), meaning: s.en }, [w.code]);
  });

  return { exercises, parts, tested };
}

/** The result by part, from the first answers (true right, false wrong, null not asked). */
export function scoreGate(parts: readonly GatePart[], firsts: readonly (boolean | null)[]) {
  const score: Record<GatePart, number> = { words: 0, grammar: 0, reading: 0 };
  parts.forEach((p, i) => {
    if (firsts[i]) score[p]++;
  });
  return score;
}
