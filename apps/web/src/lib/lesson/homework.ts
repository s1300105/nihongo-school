/**
 * Kappa's homework (docs/ゲームと学び方.md): sentences Kappa hands in, sure each is perfect, each with one mistake
 * a learner really makes. They are written by hand in the place files ("homework", checked by
 * lib/syllabus/content.ts), with another wrong way to correct it and why the right answer is right. The student picks
 * the right sentence among three: the right one, the other wrong correction, and Kappa's own. For items the student
 * knows well, the student first marks the sentence right or wrong (Kappa now and then hands in the right one).
 */
import type { BuiltHomework } from "@/lib/syllabus/content";
import { shuffle, type Exercise } from "./build";

export type FixExercise = Extract<Exercise, { kind: "fix" }>;

/** How often Kappa hands in the right sentence, when the student marks it right or wrong first. */
export const HANDED_RIGHT = 0.4;

/**
 * One homework sentence as an exercise: the three sentences to pick from, shuffled. With `grade`, the student marks
 * the handed-in sentence first; Kappa hands in the right one now and then (never with `whole`).
 */
export function fixOf(h: BuiltHomework, rand: () => number, grade = false, whole = false): FixExercise {
  const options = shuffle([{ piece: h.fix }, { piece: h.alt }, { piece: h.parts[h.wrong].text, asIs: true }], rand);
  return {
    kind: "fix",
    parts: h.parts,
    wrong: h.wrong,
    fix: h.fix,
    options,
    answer: options.findIndex((o) => !o.asIs && o.piece === h.fix),
    ...(grade ? { grade: { handedRight: rand() < HANDED_RIGHT && !whole } } : {}),
    right: h.ja,
    en: h.en,
    say: h.ja,
    why: h.why,
  };
}
