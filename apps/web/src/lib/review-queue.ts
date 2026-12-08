import { isNewCard } from "@/lib/fsrs";

export const MAX_CARDS_PER_DAY = 20;
export const MAX_NEW_PER_DAY = 10;

type CardLike = { id: string; due_at: string; fsrs: Record<string, unknown> | null; picked_at?: string | null };

/**
 * Today's cards, at most 20, of which at most 10 are new: the teacher's picks first (newest pick first),
 * then the other due cards, oldest first.
 */
export function pickToday<T extends CardLike>(cards: T[], now = new Date(), reviewedToday = 0, newToday = 0): T[] {
  const due = cards
    .filter((c) => new Date(c.due_at) <= now)
    .sort((a, b) => (b.picked_at ?? "").localeCompare(a.picked_at ?? "") || a.due_at.localeCompare(b.due_at));
  const out: T[] = [];
  let newCount = newToday;
  for (const c of due) {
    if (out.length + reviewedToday >= MAX_CARDS_PER_DAY) break;
    if (isNewCard(c.fsrs)) {
      if (newCount >= MAX_NEW_PER_DAY) continue;
      newCount++;
    }
    out.push(c);
  }
  return out;
}

/** Drills are offered on the day after the lesson and the day after that. */
export function drillOpen(availableFrom: string, today: string): boolean {
  const from = new Date(availableFrom + "T00:00:00Z").getTime();
  const t = new Date(today + "T00:00:00Z").getTime();
  return t >= from && t < from + 2 * 86_400_000;
}
