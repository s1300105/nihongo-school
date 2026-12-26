/**
 * What Kappa's notebook asks about (docs/ゲームと学び方.md, decided by the user on 2026-12-26): twelve items from three
 * boxes, so that how much is old and how much is new does not drift from one review to the next.
 *
 *   missed  answered wrong, and not yet right on two different days since (lib/memory.ts markAfter): longest waiting first
 *   recent  learned in the last RECENT_PLACES places the student finished (and the one they are in), another place each
 *   past    learned before those, another town each: the towns take turns from one review to the next
 *
 * In a place or a town, what has been due longest comes first, then what was not met for longest. An item marked as missed is in that box only.
 * Pure.
 */
import type { Held } from "@/lib/memory";

/** How many of the notebook's pages each box gives. (Too few missed: the rest come from `past`, then `recent`.) */
export const BOX = { missed: 4, recent: 4, past: 4 } as const;
/** How many of the places finished last count as learned lately (a town has nine). */
export const RECENT_PLACES = 5;

export type ItemPlace = { seq: number; town: number };
/** `recent` and `past`: a list of items for each place and each town, in the order their turns come. */
export type Boxes = { missed: string[]; recent: string[][]; past: string[][] };

export type BoxInput = {
  codes: readonly string[]; // the items met that can be asked
  at: ReadonlyMap<string, ItemPlace>; // where each is taught
  memory: ReadonlyMap<string, Pick<Held, "due_at" | "last_review_at" | "missed_right" | "missed_on">>;
  due: ReadonlySet<string>;
  first?: ReadonlySet<string>; // missed at the tengu's gate: before the other mistakes
  finished?: ReadonlySet<number>; // the places finished (seq); without it, every place with something met
  turn: number; // how many reviews came before
};

export function makeBoxes({ codes, at, memory, due, first, finished, turn }: BoxInput): Boxes {
  // (met but not in memory yet: due since ever)
  const dueAt = new Map(codes.map((c) => [c, new Date(memory.get(c)?.due_at ?? 0).getTime()]));
  // (what is not due yet: the longest not met first. Asked early, its due date hardly moves, and it would come every day)
  const metAt = (c: string) => new Date(memory.get(c)?.last_review_at ?? 0).getTime();
  const byDue = (a: string, b: string) =>
    Number(due.has(b)) - Number(due.has(a)) || (due.has(a) ? dueAt.get(a)! - dueAt.get(b)! : metAt(a) - metAt(b)) || a.localeCompare(b);
  const isMissed = (c: string) => first?.has(c) || typeof memory.get(c)?.missed_right === "number";
  const since = (c: string) => memory.get(c)?.missed_on ?? "";
  const missed = codes.filter(isMissed).sort((a, b) => Number(first?.has(b) ?? 0) - Number(first?.has(a) ?? 0) || since(a).localeCompare(since(b)) || byDue(a, b));

  const byPlace = new Map<number, string[]>();
  for (const c of codes.filter((c) => at.has(c) && !isMissed(c)).sort(byDue)) {
    const { seq } = at.get(c)!;
    byPlace.set(seq, [...(byPlace.get(seq) ?? []), c]);
  }
  const done = [...(finished ?? new Set(codes.flatMap((c) => at.get(c)?.seq ?? [])))].sort((a, b) => b - a);
  // The first place that counts as lately: with no more places than that finished, all of them do.
  const from = done.length > RECENT_PLACES ? done[RECENT_PLACES - 1] : -Infinity;
  const seqs = [...byPlace.keys()].sort((a, b) => a - b);
  const recent = turned(seqs.filter((s) => s >= from), turn * BOX.recent).map((s) => byPlace.get(s)!);

  const towns = new Map<number, string[][]>();
  for (const s of seqs.filter((s) => s < from)) {
    const items = byPlace.get(s)!;
    const { town } = at.get(items[0])!;
    towns.set(town, [...(towns.get(town) ?? []), items]);
  }
  // (a town asked twice in one review: another of its places the second time, while something there is due)
  const past = turned([...towns.keys()].sort((a, b) => a - b), turn * BOX.past).map((t) => {
    const waiting = towns.get(t)!.map((items) => items.filter((c) => due.has(c))).filter((items) => items.length);
    const rest = towns.get(t)!.flatMap((items) => items.filter((c) => !due.has(c)));
    return [...byTurns(waiting.sort((a, b) => byDue(a[0], b[0]))), ...rest.sort(byDue)];
  });
  return { missed, recent, past };
}

const turned = <T>(xs: T[], by: number): T[] => (xs.length ? [...xs.slice(by % xs.length), ...xs.slice(0, by % xs.length)] : xs);

/** The first of every list, then the second of every list… */
const byTurns = (lists: readonly string[][]): string[] =>
  Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => (i < l.length ? [l[i]] : []))).flat();
