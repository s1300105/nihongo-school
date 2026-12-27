/**
 * Memory of syllabus items (words, grammar points, kana): when each is due again and how well it is held
 * (docs/ゲームと学び方.md, 練習). Pure: the server (lib/server/memory.ts) reads and writes the rows.
 *
 * Each lesson or review gives every item it tested one grade, from the first answers to the questions that tested
 * it: all right → Good, some right → Hard, none right → Again. One grade a session: reviewing the same item many
 * times at the same moment would bend its intervals.
 */
import { DefaultScheduler, Rating } from "ts-fsrs";

export type MemoryGrade = 1 | 2 | 3; // Again, Hard, Good

/** A stored memory row, as the server reads it. */
export type Memory = {
  code: string;
  fsrs: Record<string, unknown>;
  due_at: string;
  stability: number;
  reps: number;
  lapses: number;
  last_grade: number | null;
  last_review_at: string | null;
} & Missed;

/** The mark of an item answered wrong (docs/ゲームと学び方.md): how many days in a row it was answered right since
 * (null: not marked), and the student's day of the mistake or of the last right answer that counted. */
export type Missed = { missed_right?: number | null; missed_on?: string | null };
/** On how many different days in a row a missed item is answered right before its mark goes. */
export const MISSED_DAYS = 2;

/** What a review asks from (its scheduler's own state, most of a row's weight, is only read to grade it). */
export type Held = Pick<Memory, "code" | "due_at" | "stability" | "lapses" | "last_grade"> & Partial<Pick<Memory, "reps" | "last_review_at">> & Missed;

/** The most items one session may write, and the shortest wait before an item is due again (days). */
export const MEMORY_MAX_ITEMS = 200;
export const MIN_DAYS = 1;

/** One grade per item: Good if every first answer that tested it was right, Again if none was, else Hard. `used`: of
 * the items of each question, those it only uses besides what it asks about. They count only for an item that no
 * answered question asked about, and only when right: a wrong answer says nothing about them. */
export function gradesFrom(tested: readonly (readonly string[])[], firsts: readonly (boolean | null | undefined)[], used: readonly (readonly string[])[] = []): Map<string, MemoryGrade> {
  const answered = (i: number) => firsts[i] !== null && firsts[i] !== undefined;
  const asked = new Set(tested.flatMap((codes, i) => (answered(i) ? codes.filter((c) => !used[i]?.includes(c)) : [])));
  const tally = new Map<string, { right: number; wrong: number }>();
  tested.forEach((codes, i) => {
    const r = firsts[i];
    if (r === null || r === undefined) return;
    for (const c of new Set(codes)) {
      if (used[i]?.includes(c) && (!r || asked.has(c))) continue;
      const t = tally.get(c) ?? { right: 0, wrong: 0 };
      if (r) t.right++;
      else t.wrong++;
      tally.set(c, t);
    }
  });
  const out = new Map<string, MemoryGrade>();
  for (const [c, t] of tally) out.set(c, t.wrong === 0 ? 3 : t.right === 0 ? 1 : 2);
  return out;
}

/**
 * The items a session's wrong answers are mistakes in. `about`: what each question says its mistake would be in (the
 * pages of Kappa's notebook). Without it, a question about one item is a mistake in that item; one about several (a
 * sentence) only in those of them that no other question of the session got right.
 */
export function missedFrom(tested: readonly (readonly string[])[], firsts: readonly (boolean | null | undefined)[], about?: readonly (readonly string[])[]): Set<string> {
  const out = new Set<string>();
  const right = new Set(tested.flatMap((codes, i) => (firsts[i] ? codes : [])));
  tested.forEach((codes, i) => {
    if (firsts[i] !== false) return;
    for (const c of about ? (about[i] ?? []) : codes) if (about || codes.length === 1 || !right.has(c)) out.add(c);
  });
  return out;
}

/** The mark after a session on the student's day `today` (YYYY-MM-DD) that tested the item. A right answer counts once a
 * day, and not on the day of the mistake. */
export function markAfter(before: Missed | undefined, missed: boolean, allRight: boolean, today: string): Required<Missed> {
  if (missed) return { missed_right: 0, missed_on: today };
  const now = { missed_right: before?.missed_right ?? null, missed_on: before?.missed_on ?? null };
  if (now.missed_right === null || !allRight || (now.missed_on !== null && now.missed_on >= today)) return now;
  return now.missed_right + 1 >= MISSED_DAYS ? { missed_right: null, missed_on: null } : { missed_right: now.missed_right + 1, missed_on: today };
}

let schedulerPromise: ReturnType<typeof DefaultScheduler> | null = null;
/** Day-based: no short learning steps (the student comes back tomorrow at the earliest), 90% retention, fuzz. */
function scheduler() {
  // enableShortTerm is an option of the scheduler's learning-steps part; the typed options do not list it.
  schedulerPromise ??= DefaultScheduler({ enableFuzz: true, desiredRetention: 0.9, enableShortTerm: false } as never);
  return schedulerPromise;
}

function revive(stored: Record<string, unknown>) {
  const card: Record<string, unknown> = { ...stored };
  for (const k of ["dueAt", "lastReviewAt"]) if (typeof card[k] === "string") card[k] = new Date(card[k] as string);
  return card;
}

/** The next state of an item after one grade. Never due sooner than a day later, even after Again. */
export async function scheduleMemory(stored: Record<string, unknown> | null | undefined, grade: MemoryGrade, now = new Date()) {
  const s = await scheduler();
  const card = stored && Object.keys(stored).length ? revive(stored) : s.newCard({ now });
  const grades = { 1: Rating.Again, 2: Rating.Hard, 3: Rating.Good } as const;
  const next = JSON.parse(JSON.stringify(s.review({ card: card as never, grade: grades[grade], now }).card)) as Record<string, unknown>;
  const earliest = new Date(now.getTime() + MIN_DAYS * 86_400_000);
  if (new Date(next.dueAt as string) < earliest) next.dueAt = earliest.toISOString();
  return {
    fsrs: next,
    due_at: next.dueAt as string,
    stability: Number(next.stability ?? 0),
    reps: Number(next.reps ?? 0),
    lapses: Number(next.lapses ?? 0),
    last_grade: grade,
    last_review_at: now.toISOString(),
  };
}

export type Strength = "weak" | "mid" | "strong";

/** How well an item is held: weak (not yet scheduled, under 2 days' stability, or just forgotten), mid (2–10 days),
 * strong (10 days or more). */
export function strengthOf(m: Pick<Memory, "stability" | "last_grade"> | null | undefined): Strength {
  if (!m || m.last_grade === 1 || m.stability < 2) return "weak";
  return m.stability < 10 ? "mid" : "strong";
}
