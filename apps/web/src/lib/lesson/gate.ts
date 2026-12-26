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
import { buildIsRight, rng, shuffle, type Exercise } from "./build";
import { makeKit, PARTICLES, unlike, type Kit } from "./kit";
import { plain } from "./tiles";
import { reviewables } from "./review";
import { strengthOf, type Memory } from "@/lib/memory";
import { GATE_LINES } from "@/lib/speech";

export type GatePart = "words" | "grammar" | "reading";
export const GATE_PARTS: Record<GatePart, { count: number; title: string }> = {
  words: { count: 10, title: "Words" },
  grammar: { count: 10, title: "Grammar" },
  reading: { count: 10, title: "Reading & listening" },
};
/**
 * The still behind the tengu at each rank's gate (top-aligned, object-cover): N5's spring gate on Tengu's Pass, N4's
 * summer gate on the dream pass (tools/world/summer_gate.py).
 */
export const GATE_BACKGROUND = { n5: "/scenes/pass-gate.jpg", n4: "/world/summer-gate.jpg" } as const;

export const GATE_TOTAL = 30;
export const GATE_PASS = 24;
/** Places in a town (a town's places are seq 1–9, 10–18, …). */
const TOWN_SIZE = 9;

export type GateInput = {
  rank?: keyof typeof GATE_LINES; // whose gate (the tengu's words between the parts); N5 if left out
  places: PlaceData[]; // the rank's places that have content
  memory: ReadonlyMap<string, Pick<Memory, "stability" | "last_grade" | "lapses">>;
  seed: number;
};

export type BuiltGate = {
  exercises: Exercise[]; // the 30 questions, and before the second and third parts a word from the tengu
  parts: (GatePart | null)[]; // the part each exercise belongs to (null: the tengu's word)
  tested: string[][]; // the items each exercise tests
  answers: { q: string; a: string }[]; // each exercise's question and right answer, shown at the end
  keys: GateKey[]; // each exercise's right answer as scored (kept on the server)
};

/** What the tengu says between the parts at a rank's gate (lib/speech.ts GATE_LINES, recorded with the rest). */
export const gateBetween = (rank: keyof typeof GATE_LINES = "n5"): Record<Exclude<GatePart, "words">, readonly [string, string]> => ({
  grammar: GATE_LINES[rank].grammar[0],
  reading: GATE_LINES[rank].reading[0],
});
export const GATE_BETWEEN = gateBetween("n5");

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
    strict: true,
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
  const parts: (GatePart | null)[] = [];
  const tested: string[][] = [];
  const add = (part: GatePart, x: Exercise, codes: string[]) => {
    exercises.push(x);
    parts.push(part);
    tested.push(codes);
    taken.add(plain(sentenceOf(x)));
  };
  // A sentence is asked once in a test: a later question on it would be answered from the one before.
  const taken = new Set<string>();
  const free = (s: Pick<BuiltSentence, "ja">) => !taken.has(plain(s.ja));
  kit.only(free);
  const betweenLines = gateBetween(input.rank);
  const between = (part: Exclude<GatePart, "words">) => {
    const [ja, en] = betweenLines[part];
    exercises.push({ kind: "story", lines: [{ name: "Tengu", side: "a", ja, en }] });
    parts.push(null);
    tested.push([]);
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

  // Grammar: a point in one of its sentences (one whose sentences are all taken gives way to the next).
  between("grammar");
  const withSentence = [...grammar.values()].filter((g) => sentences.some((s) => s.grammar.some((alts) => alts.includes(g.code)) && s.tiles.length >= 3));
  const pickedGrammar = spread(group(withSentence, (g) => grammarTown.get(g.code) ?? 1), GATE_PARTS.grammar.count * 2, (g) => weight(g.code), rand);
  let asked = 0;
  for (const g of pickedGrammar) {
    if (asked >= GATE_PARTS.grammar.count) break;
    const options = sentences.filter((s) => free(s) && s.tiles.length >= 3 && s.grammar.some((alts) => alts.includes(g.code)));
    const s = shuffle(options, rand)[0];
    if (!s) continue;
    const x = [() => kit.fillOf(s, "particle") ?? kit.build(s, false), () => kit.build(s, false), () => kit.spotOf(s) ?? kit.build(s, false)][asked++ % 3]();
    add("grammar", x, [g.code]);
  }

  between("reading");
  // Reading: sentences long enough to read, the weaker their words the likelier, from every town.
  // Only the rank's own words are graded (at N4's gate a sentence's N5 words are not N4's to remember).
  const ownWords = (s: BuiltSentence) => s.words.filter((c) => words.has(c));
  const toRead = sentences.filter((s) => free(s) && s.ja.length >= 8 && s.words.length >= 2 && ownWords(s).length > 0);
  const sentenceWeight = (s: BuiltSentence) => Math.max(...ownWords(s).map(weight));
  spread(group(toRead, (s) => sentenceTown.get(s) ?? 1), 5, sentenceWeight, rand).forEach((s) => {
    add("reading", kit.sentenceMeaning(s), ownWords(s));
  });
  // Listening: a word's sentence heard, picked among the same sentence with other words in its place.
  // The other sentences must all be in the content: another word put in the word's place can make a sentence no
  // one says, given away without listening (木に魚がいます, review of #147). Else the sentence is picked among other
  // sentences of about its length.
  const inContent = new Set(sentences.map((y) => y.ja));
  forListening.forEach((w) => {
    const x = kit.hear(w);
    if (x.kind === "listen" && x.options.every((o) => inContent.has(o))) return add("reading", x, [w.code]);
    const withWord = sentences.filter((y) => y.words.includes(w.code));
    const left = withWord.filter(free);
    const s = shuffle(left.length ? left : withWord, rand)[0];
    const others = kit.nearest(sentences.filter((y) => y !== s && unlike(s.ja)(y.ja) && Math.abs(y.ja.length - s.ja.length) <= 4), kit.sentenceNear(s)).slice(0, 3);
    const options = shuffle([s.ja, ...others.map((y) => y.ja)], rand);
    add("reading", { kind: "listen", say: s.ja, options, answer: options.indexOf(s.ja), meaning: s.en }, [w.code]);
  });

  return { exercises, parts, tested, answers: exercises.map(answerOf), keys: exercises.map(keyOf) };
}

/** The sentence a question asks about (its word alone, when it has none). */
export function sentenceOf(x: Exercise): string {
  if (x.kind === "build") return x.answer;
  if (x.kind === "choice") return x.sayAfter ?? x.say ?? x.prompt;
  return "say" in x && x.say ? x.say : "";
}

/**
 * What a question of the test takes as its right answer, kept on the server (never sent to the browser) and the
 * first answers scored against it (gradeGate): the option picked, or for a sentence built, the tiles in order.
 * Null for what is not a question (the tengu's lines).
 */
export type GateKey = { pick: number } | { accepted: string[] } | null;
export type GateGiven = number | string[] | null;
export function keyOf(x: Exercise): GateKey {
  switch (x.kind) {
    case "choice":
    case "fill":
    case "listen":
    case "picture":
      return { pick: x.answer };
    case "spot":
      return { pick: x.wrong };
    case "build":
      return { accepted: x.accepted };
    default:
      return null;
  }
}

/** The first answer to each question, right or not, from what the student gave (no answer, or a skip: wrong). */
export function gradeGate(keys: readonly GateKey[], given: readonly GateGiven[]): (boolean | null)[] {
  return keys.map((k, i) => {
    if (!k) return null;
    const g = given[i];
    if ("pick" in k) return typeof g === "number" && g === k.pick;
    return Array.isArray(g) && g.length > 0 && g.length <= 40 && g.every((t) => typeof t === "string") && buildIsRight(g, k.accepted);
  });
}

/** A question and its right answer, in a line each (for the list of what was missed). */
export function answerOf(x: Exercise): { q: string; a: string } {
  switch (x.kind) {
    case "choice":
      return { q: x.prompt || x.label, a: x.correct ?? x.options[x.answer] };
    case "fill":
      return { q: `${x.before}＿${x.after} (${x.en})`, a: x.say };
    case "build":
      return { q: x.en, a: x.answer };
    case "spot":
      return { q: x.parts.map((p) => p.text).join(""), a: `${x.right} (${x.en})` };
    case "listen":
      return { q: "What did you hear?", a: `${x.say} (${x.meaning})` };
    case "picture":
      return { q: x.prompt, a: x.meanings[x.answer] };
    default:
      return { q: "", a: "" };
  }
}

/** The result by part, from the first answers (true right, false wrong, null not asked). */
export function scoreGate(parts: readonly (GatePart | null)[], firsts: readonly (boolean | null)[]) {
  const score: Record<GatePart, number> = { words: 0, grammar: 0, reading: 0 };
  parts.forEach((p, i) => {
    if (p && firsts[i]) score[p]++;
  });
  return score;
}
