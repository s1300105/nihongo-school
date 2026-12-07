import { DefaultScheduler, Rating } from "ts-fsrs";

export type Grade = 1 | 2 | 3 | 4; // Again, Hard, Good, Easy
export const GRADE_LABELS: Record<Grade, string> = { 1: "Again", 2: "Hard", 3: "Good", 4: "Easy" };

type StoredCard = Record<string, unknown>;

let schedulerPromise: ReturnType<typeof DefaultScheduler> | null = null;
function scheduler() {
  schedulerPromise ??= DefaultScheduler({ enableFuzz: true, desiredRetention: 0.9 });
  return schedulerPromise;
}

const DATE_KEYS = ["dueAt", "lastReviewAt"] as const;

function revive(stored: StoredCard): StoredCard {
  const card: StoredCard = { ...stored };
  for (const k of DATE_KEYS) {
    if (typeof card[k] === "string") card[k] = new Date(card[k] as string);
  }
  return card;
}

/** Schedules a review. `stored` is cards.fsrs ({} for a card never reviewed). */
export async function review(stored: StoredCard, grade: Grade, now = new Date()) {
  const s = await scheduler();
  const card = stored && Object.keys(stored).length > 0 ? revive(stored) : s.newCard({ now });
  const grades = { 1: Rating.Again, 2: Rating.Hard, 3: Rating.Good, 4: Rating.Easy } as const;
  // The stored card was produced by this scheduler; its runtime shape matches what review() expects.
  const result = s.review({ card: card as never, grade: grades[grade], now });
  const next = JSON.parse(JSON.stringify(result.card)) as StoredCard;
  return {
    fsrs: next,
    dueAt: next.dueAt as string,
    stability: Number(next.stability ?? 0),
    scheduledDays: Number(next.scheduledDays ?? 0),
  };
}

export function isNewCard(stored: StoredCard | null | undefined): boolean {
  return !stored || Object.keys(stored).length === 0 || stored.scheduleStatus === "new";
}
