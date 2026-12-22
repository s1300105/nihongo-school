import "server-only";
import type { Session } from "@/lib/auth";
import { rankItems } from "./syllabus";

const RANK_ORDER = ["n5", "n4", "n3", "n2", "n1"];

/** The items of the ranks below one (at N4: every N5 word, grammar point and kana), taken as known for reading the
 * rank's sentences, also for a student who started above N5. */
export async function belowRank(s: Session, rank: string): Promise<Set<string>> {
  const below = RANK_ORDER.slice(0, Math.max(0, RANK_ORDER.indexOf(rank)));
  return new Set((await Promise.all(below.map((r) => rankItems(s, r)))).flatMap((items) => items.map((x) => x.code)));
}

/** Everything taught before a place: the ranks below its own, and the places before it in its rank. */
export async function taughtBefore(s: Session, rank: string, seq: number): Promise<Set<string>> {
  const [below, items] = await Promise.all([belowRank(s, rank), rankItems(s, rank)]);
  return new Set([...below, ...items.filter((x) => x.seq !== null && x.seq < seq).map((x) => x.code)]);
}
