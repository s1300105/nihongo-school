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
 * A key for one time a lesson, a review, a call… is played: it goes with every try to save it, so that a try whose answer
 * was lost on the way back is not saved again (the database's save_once).
 */
export function playKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // (not there on a page without https, such as a phone looking at a computer on the same network)
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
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
    key: playKey(), // (a play taken up again goes on with the key it had: lib/lesson/resume.ts)
    request: (save: () => Promise<T>) => (state === "idle" ? run(save) : undefined),
    retry: (save: () => Promise<T>) => (state === "failed" ? run(save) : undefined),
    get state() {
      return state;
    },
  };
}
