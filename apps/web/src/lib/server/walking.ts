import "server-only";
import type { Session } from "@/lib/auth";
import { BUILT_RANKS, type BuiltRank, walkingRank } from "@/lib/journey";
import { must } from "./rows";

/** The region the student walks now (lib/journey.ts walkingRank), of the ranks `made` has something of. */
export async function walkedRank(s: Session, made: readonly { rank: string }[]): Promise<BuiltRank> {
  const { data } = await must(s.supabase.from("students").select("level").eq("id", s.userId).maybeSingle());
  return walkingRank(data?.level ?? "n5", BUILT_RANKS.filter((r) => made.some((x) => x.rank === r)));
}
