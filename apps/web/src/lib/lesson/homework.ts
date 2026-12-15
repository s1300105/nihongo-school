/**
 * Kappa's homework (docs/ゲームと学び方.md): sentences Kappa hands in, sure each is perfect, each with one mistake
 * a learner really makes. They are written by hand in the place files ("homework", checked by
 * lib/syllabus/content.ts), with another wrong way to correct it and why the right answer is right. The student picks
 * the right sentence among three: the right one, the other wrong correction, and Kappa's own. For items the student
 * knows well, the student first marks the sentence right or wrong (Kappa now and then hands in the right one).
 *
 * Only sentences the student can read are given (every word met, and some known form of every grammar point), the
 * ones about the student's weak items first.
 */
import type { BuiltHomework } from "@/lib/syllabus/content";
import { shuffle, type Exercise } from "./build";
import type { PlaceData } from "./place";

export type FixExercise = Extract<Exercise, { kind: "fix" }>;
type Made = { x: FixExercise; codes: string[] };

/** The homework sentences the student can read, from the earliest place on, each once. */
export function readableHomework(places: readonly PlaceData[], met: ReadonlySet<string>): BuiltHomework[] {
  const seen = new Set<string>();
  const out: BuiltHomework[] = [];
  for (const p of [...places].sort((a, b) => a.seq - b.seq))
    for (const h of p.content.homework ?? []) {
      if (seen.has(h.ja)) continue;
      if (h.words.every((c) => met.has(c)) && h.grammar.every((alts) => alts.some((c) => met.has(c)))) {
        seen.add(h.ja);
        out.push(h);
      }
    }
  return out;
}

/** How often Kappa hands in the right sentence, when the student marks it right or wrong first. */
export const HANDED_RIGHT = 0.4;

/**
 * One homework sentence as an exercise: the three sentences to pick from, shuffled. With `grade`, the student marks
 * the handed-in sentence first; Kappa hands in the right one now and then.
 */
export function fixOf(h: BuiltHomework, rand: () => number, grade = false): FixExercise {
  const options = shuffle([{ piece: h.fix }, { piece: h.alt }, { piece: h.parts[h.wrong].text, asIs: true }], rand);
  return {
    kind: "fix",
    parts: h.parts,
    wrong: h.wrong,
    fix: h.fix,
    options,
    answer: options.findIndex((o) => !o.asIs && o.piece === h.fix),
    ...(grade ? { grade: { handedRight: rand() < HANDED_RIGHT } } : {}),
    right: h.ja,
    en: h.en,
    say: h.ja,
    why: h.why,
  };
}

export type HomeworkInput = {
  items: BuiltHomework[]; // the homework sentences the student can read
  weak: Map<string, number>; // items and how weak each is (higher: weaker)
  strong?: ReadonlySet<string>; // items the student knows well: a sentence whose mistake is about these is marked right or wrong first
  rand: () => number;
  count?: number;
};

/**
 * The homework: up to `count` (3) sentences, mostly the ones whose mistake is about the weakest items (an item the
 * sentence only uses counts a little), with some luck; never the same correction twice. A sentence whose mistake is
 * only about items the student knows well is marked right or wrong first.
 */
export function makeHomework(input: HomeworkInput): Made[] {
  const { rand, weak } = input;
  const count = input.count ?? 3;
  const score = (h: BuiltHomework) =>
    h.codes.reduce((a, c) => a + (weak.get(c) ?? 0), 0) * 3 + [...h.words, ...h.grammar.flat()].reduce((a, c) => a + (weak.get(c) ?? 0), 0);
  const ranked = shuffle(input.items, rand)
    .map((h) => ({ h, w: (score(h) + 1) * (0.5 + rand()) })) // (a little luck, so the same weak items do not always bring the same sentences)
    .sort((a, b) => b.w - a.w);
  const out: Made[] = [];
  const fixes = new Set<string>();
  for (const { h } of ranked) {
    if (out.length >= count) break;
    const key = `${h.parts[h.wrong].text}→${h.fix}`;
    if (fixes.has(key)) continue;
    fixes.add(key);
    out.push({ x: fixOf(h, rand, !!input.strong && h.codes.length > 0 && h.codes.every((c) => input.strong!.has(c))), codes: h.codes });
  }
  return out;
}
