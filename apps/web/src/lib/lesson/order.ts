/**
 * The lessons of a place, in the order they are played (docs/教材の構成.md). Lessons 1 and 2 bring the new words and
 * lesson 3 ends the place with its scene. A place whose content has enough sentences says how many lessons of practice
 * alone come between them (`practice`, 1 to 7); they are numbered from 4, so lesson 3 stays the one that ends a place
 * (its phone call, the meeting on the road and the gate wait for it) and what students have finished keeps its number.
 */
export const MAX_PRACTICE = 7;
const FIRST = 4;

/** What a lesson of practice trains: reading, hearing, filling gaps, building sentences, saying and writing. */
export type Skill = "read" | "listen" | "fill" | "build" | "say";
const SKILLS: Record<number, Skill[]> = {
  1: ["build"],
  2: ["listen", "build"],
  3: ["read", "listen", "build"],
  4: ["read", "listen", "fill", "build"],
  5: ["read", "listen", "fill", "build", "say"],
  6: ["read", "listen", "fill", "build", "listen", "say"],
  7: ["read", "listen", "fill", "build", "read", "listen", "say"],
};
const SKILL_NAMES: Record<Skill, string> = { read: "Read", listen: "Listen", fill: "Fill the gap", build: "Build sentences", say: "Speak and write" };

/** What a square of a place is for: meeting the words, getting used to them, using them. */
export type Aim = "learn" | "practice" | "use";
/** The lessons that use the words ask for more than the same skill did on the square before. */
const USE_NAMES: Partial<Record<Skill, string>> = { read: "Longer reading", listen: "Longer listening" };

/** The number of practice lessons a place's content asks for (none unless it is 1 to 7). */
export const practiceOf = (practice: unknown): number => (Number.isInteger(practice) && (practice as number) >= 1 && (practice as number) <= MAX_PRACTICE ? (practice as number) : 0);

/** The lesson numbers of a place, in the order they are played: 1, 2, the practice, 3. */
export const lessonOrder = (practice = 0): number[] => [1, 2, ...Array.from({ length: practice }, (_, i) => FIRST + i), 3];

/** How many lessons a square of the map holds. */
const SQUARE = 3;

/** A place's lessons shared out over the squares it takes on the map (the user, 2026-12-23: never ten on one): 3 to 5
 * on each, played one square after the other. Ten are 3, 3 and 4, eight are 3, 3 and 2 (the last square has no new words:
 * the user, 2026-12-27); a place with its own three alone is one square. */
export function squaresOf(practice = 0): number[][] {
  const order = lessonOrder(practice);
  if (order.length === 3 * SQUARE - 1) return [order.slice(0, SQUARE), order.slice(SQUARE, 2 * SQUARE), order.slice(2 * SQUARE)];
  const n = Math.max(1, Math.floor(order.length / SQUARE));
  const least = Math.floor(order.length / n);
  const more = order.length % n; // (the last squares take one more)
  let at = 0;
  return Array.from({ length: n }, (_, i) => order.slice(at, (at += least + (i >= n - more ? 1 : 0))));
}

/** What square `n` (from 1) of a place of `of` is for (the user, 2026-12-23: the basics first, using them last). */
export const aimOf = (n: number, of: number): Aim => (n === 1 ? "learn" : n === of ? "use" : "practice");

/** What the square of practice lesson `index` is for; null where the whole place is one square. */
export function aimOfPractice(index: number, practice: number): Aim | null {
  const squares = squaresOf(practice);
  return squares.length > 1 ? aimOf(squares.findIndex((x) => x.includes(FIRST + index - 1)) + 1, squares.length) : null;
}

/** Which practice lesson this is, from 1 (0: one of the place's own three lessons). */
export const practiceIndex = (lesson: number) => (lesson >= FIRST ? lesson - FIRST + 1 : 0);

export const skillOf = (index: number, practice: number): Skill => SKILLS[practice][index - 1];

/** What a practice lesson is called on the map; null for the place's own three, and for one that brings new words
 * (`fresh`: the numbers of those that do, ./rules.ts). */
export const lessonName = (lesson: number, practice: number, fresh: readonly number[] = []): string | null => {
  const i = practiceIndex(lesson);
  if (!i || i > practice || fresh.includes(lesson)) return null;
  // (the practice of those places is of every kind)
  if (fresh.length) return "Practice";
  const skill = skillOf(i, practice);
  return (aimOfPractice(i, practice) === "use" && USE_NAMES[skill]) || SKILL_NAMES[skill];
};
