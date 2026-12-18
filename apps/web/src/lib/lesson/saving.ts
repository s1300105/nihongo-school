/**
 * The end of a lesson (components/play/player.tsx): what is counted, and saving once.
 *
 * review (2026-12-18): skipping the last question by ear saved over and over (each save re-ran the skip), and a
 * question skipped last was still counted (the save read the skipped set from before the skip).
 */
import { type Exercise, isGraded } from "./build";

/** What is counted: graded questions not skipped. `firsts` follows the exercises (null: not counted). */
export function tally(exercises: readonly Exercise[], first: ReadonlyMap<number, boolean>, skipped: ReadonlySet<number>) {
  const counted = exercises.flatMap((e, i) => (isGraded(e) && !skipped.has(i) ? [i] : []));
  return {
    correct: counted.filter((i) => first.get(i)).length,
    total: Math.max(1, counted.length),
    firsts: exercises.map((e, i) => (isGraded(e) && !skipped.has(i) && first.has(i) ? first.get(i)! : null)),
  };
}

/**
 * Saving once: the first `request` saves and every later one does nothing, while the save waits, after it worked,
 * and after it failed. Only `retry`, after a failure, saves again.
 */
export function onceSaver<T>(failed: (out: T) => boolean) {
  let state: "idle" | "saving" | "saved" | "failed" = "idle";
  const run = async (save: () => Promise<T>) => {
    state = "saving";
    try {
      const out = await save();
      state = failed(out) ? "failed" : "saved";
      return out;
    } catch (e) {
      state = "failed";
      throw e;
    }
  };
  return {
    request: (save: () => Promise<T>) => (state === "idle" ? run(save) : undefined),
    retry: (save: () => Promise<T>) => (state === "failed" ? run(save) : undefined),
    get state() {
      return state;
    },
  };
}
