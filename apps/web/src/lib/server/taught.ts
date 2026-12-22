import "server-only";
import type { Session } from "@/lib/auth";
import { allRows } from "./rows";

const RANK_ORDER = ["n5", "n4", "n3", "n2", "n1"];

/** The items of the ranks below one (at N4: every N5 word, grammar point and kana), taken as known for reading the
 * rank's sentences, also for a student who started above N5. */
export async function belowRank(s: Session, rank: string): Promise<Set<string>> {
  const below = RANK_ORDER.slice(0, Math.max(0, RANK_ORDER.indexOf(rank)));
  if (!below.length) return new Set();
  const { data } = await allRows((from, to) => s.supabase.from("syllabus_items").select("code").in("rank", below).order("code").range(from, to));
  return new Set((data ?? []).map((x) => x.code as string));
}

/** Everything taught before a place: the ranks below its own, and the places before it in its rank. */
export async function taughtBefore(s: Session, rank: string, seq: number): Promise<Set<string>> {
  const [below, { data }] = await Promise.all([
    belowRank(s, rank),
    allRows((from, to) => s.supabase.from("syllabus_items").select("code, syllabus_places!inner(seq)").eq("rank", rank).lt("syllabus_places.seq", seq).order("code").range(from, to)),
  ]);
  return new Set([...below, ...(data ?? []).map((x) => x.code as string)]);
}
