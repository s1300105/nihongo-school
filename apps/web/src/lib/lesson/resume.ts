/**
 * Going on with a lesson or a review that was cut off (signed out, reloaded, the app closed): where the student was is
 * kept in the browser, one play at a time, and taken up again only by the same student on the same questions
 * (components/play/player.tsx). Asked for in docs/依頼/app/2026-12-25_reviewからapp_途中の回答とやり直しの案内.md.
 */
import type { Exercise } from "./build";

/** Where a play was: its place in the queue, what was answered first, and the key it is saved with (so that a play whose
 * save did arrive is not saved twice). */
export type Halfway = {
  queue: number[];
  pos: number;
  first: [number, boolean][];
  given: [number, number | string[]][];
  skipped: number[];
  mended: number[];
  seconds: number;
  key: string;
  sent?: boolean; // its result was sent to be saved, and the page never heard back
};
type Kept = Halfway & { play: string; questions: string; at: number };

export const RESUME_KEY = "nihongo:halfway";
/** After a day, a lesson starts over. */
const KEPT_FOR = 24 * 60 * 60 * 1000;

/** A short print of the questions: the same only when every one of them is the same, in the same order. */
export function printOf(exercises: readonly Exercise[]): string {
  const text = JSON.stringify(exercises);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return `${exercises.length}:${text.length}:${h.toString(36)}`;
}

/** What to keep for a play (`play`: the student and the lesson, as the page names it). */
export const keep = (play: string, questions: string, where: Halfway, now: number): string =>
  JSON.stringify({ ...where, play, questions, at: now } satisfies Kept);

/** What was kept for this play: where to go on, or how many answers are gone when its questions are no longer the same (with its key, to ask
 * whether it was saved after all, and what its result then shows). Null when there is nothing of this play. */
export function takeUp(raw: string | null, play: string, questions: string, now: number): { from: Halfway } | ({ lost: number } & Pick<Halfway, "key" | "first" | "seconds">) | null {
  if (!raw) return null;
  let k: Partial<Kept>;
  try {
    k = JSON.parse(raw) as Partial<Kept>;
  } catch {
    return null;
  }
  if (!k || k.play !== play || typeof k.at !== "number" || now - k.at > KEPT_FOR || !Array.isArray(k.first) || !k.first.length) return null;
  const whole =
    k.questions === questions && [k.queue, k.given, k.skipped, k.mended].every(Array.isArray) && typeof k.key === "string" && typeof k.pos === "number" && k.pos < k.queue!.length;
  return whole ? { from: k as Kept } : { lost: k.first.length, key: typeof k.key === "string" ? k.key : "", first: k.first, seconds: Number(k.seconds) || 0 };
}
