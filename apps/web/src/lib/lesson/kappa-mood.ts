/**
 * How Kappa takes having his notebook corrected (docs/ゲームと学び方.md): sure of himself at first, then rattled, then
 * careful, then eager to learn, and overjoyed on the last page. The mood depends only on how many mistakes the student
 * has put right so far, never on the page at hand, so it gives nothing away about whether that page has a mistake.
 */
import { HOMEWORK_REACTIONS, type HomeworkReaction, type KappaAction } from "@/lib/mascot";

export type Mood = "sure" | "rattled" | "careful" | "learning";
export type Pose = { action: KappaAction; once?: boolean; then?: KappaAction };

/** Kappa's mood after `fixed` corrections, in a notebook of `pages` pages: a short one goes through the moods sooner. */
export function moodOf(fixed: number, pages: number): Mood {
  const careful = Math.min(3, Math.max(2, Math.ceil(pages * 0.4)));
  const learning = Math.max(careful + 1, Math.ceil(pages * 0.6));
  if (fixed <= 0) return "sure";
  if (fixed < careful) return "rattled";
  return fixed < learning ? "careful" : "learning";
}

/** A reaction plays once and leads into the wait it was made to join. */
const react = (action: HomeworkReaction): Pose => ({ action, once: true, then: HOMEWORK_REACTIONS[action] });
type Two = readonly [Pose, Pose];
/**
 * The moves of each mood: `wait` while the student checks the page, `caught` when a mistake is pointed out and is yet
 * to be corrected, `fixed` when it has been put right. Each has two, taken in turn page by page, so the same mood does
 * not look the same twice running. They are paired so that no reaction follows itself, on a page or from one page to
 * the next (the test goes through every way), as the character does not start over a move it has just played.
 */
export const POSES: Record<Mood, { wait: Two; caught: Two; fixed: Two }> = {
  sure: {
    wait: [{ action: "proud" }, { action: "showoff" }],
    caught: [react("paperpanic"), react("doubletake")],
    fixed: [react("doubletake"), react("paperpanic")],
  },
  rattled: {
    wait: [{ action: "nervous" }, { action: "peekaboo" }],
    caught: [react("puzzled"), { action: "surprise", once: true, then: "nervous" }],
    fixed: [react("doubletake"), react("paperpanic")],
  },
  careful: {
    wait: [{ action: "careful" }, { action: "inspect" }],
    caught: [react("puzzled"), { action: "think" }],
    fixed: [react("aha"), react("rewrite")],
  },
  learning: {
    wait: [{ action: "careful" }, { action: "hopeful" }],
    caught: [react("puzzled"), { action: "nod", once: true, then: "hopeful" }],
    fixed: [react("aha"), react("rewrite")],
  },
};

/** The last page is done: however it went, Kappa ends happy. */
export const FINALE: { right: Two; wrong: Pose } = {
  right: [react("hanamaru"), react("medal")],
  wrong: { action: "nod", once: true, then: "joy" },
};

/** Kappa's moves on one page: chosen before it is shown, and the same until it is done. */
export const posesOf = ({ mood, turn }: Progress) => {
  const n = turn % 2;
  return { wait: POSES[mood].wait[n], caught: POSES[mood].caught[n], fixed: POSES[mood].fixed[n], finale: FINALE.right[n] };
};

/** What Kappa says as he waits; when he is sure of himself, each kind of page has its own lines. */
export const WAITING: Record<Exclude<Mood, "sure">, readonly string[]> = {
  rattled: ["This one is perfect… I think.", "No mistakes this time… right?"],
  careful: ["I read this one twice.", "I checked every word this time."],
  learning: ["Please check it, teacher!", "I want to learn. Please look!"],
};
export const CAUGHT: Record<Mood, string> = {
  sure: "Eh?! There's a mistake?",
  rattled: "Eh?! Another one?",
  careful: "Hmm… I missed something?",
  learning: "Oh! Please teach me.",
};
export const FIXED: Record<Mood, readonly string[]> = {
  sure: ["Eh?! You're right… Thank you, teacher!", "Oh no, you found it! I'll remember that."],
  rattled: ["Not again! Thank you, teacher.", "Oh no… You're right again!"],
  careful: ["I see! So that's why.", "Ah, now I get it. Thanks!"],
  learning: ["I'll write it again, the right way!", "I learned a lot! Thank you, teacher!"],
};
export const LAST = { right: "My notebook is perfect now! Thank you, teacher!", wrong: "Hmm… so that's how it goes. Thank you, teacher!" } as const;

export const lineOf = (lines: readonly string[], n: number) => lines[n % lines.length];

/** What a page needs to know of the notebook so far: the mood Kappa hands it in with, whose turn of the moves it is, and
 * whether it is the last. */
export type Progress = { mood: Mood; turn: number; last: boolean };
export const START: Progress = { mood: "sure", turn: 0, last: false };
