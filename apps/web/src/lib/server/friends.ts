import "server-only";
import type { Session } from "@/lib/auth";
import { FRIENDS, introduced, metFriends, metGuests, N4_GUESTS, type FriendId } from "@/lib/friends";
import { BUILT_RANKS, N5_TOWNS, reachedTown, walkingRank } from "@/lib/journey";
import { isAdmin } from "@/lib/roles";
import { listCalls } from "@/lib/server/calls";
import { loadPlaceProgress } from "@/lib/server/places";
import type { PlaceProgress } from "@/lib/journey";
import { TALES, type TaleId } from "@/lib/yokai-tales";

/** The friends (N5) and the guests (N4) the student has met, and the town of each in its region; and everyone
 * introduced so far, met or not (an admin: everyone, to check the page). */
export async function loadFriends(s: Session): Promise<{ friends: Map<FriendId, number>; guests: Map<string, number>; heard: Set<TaleId> }> {
  if (isAdmin(s.roles)) {
    return {
      friends: new Map(FRIENDS.map((f) => [f.id, N5_TOWNS.find((t) => t.host === f.id)?.number ?? 1])),
      guests: new Map(N4_GUESTS.map((g) => [g.id, g.town])),
      heard: new Set(Object.keys(TALES) as TaleId[]),
    };
  }
  const [places, calls, meets, { data: student }] = await Promise.all([loadPlaceProgress(s, ["n5", "n4"]), listCalls(s, "call"), listCalls(s, "meet"), s.supabase.from("students").select("level").eq("id", s.userId).single()]);
  const of = (rank: string) => {
    const here = places.filter((p: PlaceProgress) => p.rank === rank);
    const townOf = new Map(here.map((p) => [p.id, p.town]));
    const talks = [...calls, ...meets].filter((c) => c.done && townOf.has(c.placeId)).map((c) => ({ from: c.from, town: townOf.get(c.placeId)! }));
    const doneTowns = [...new Set(here.filter((p) => p.done.length > 0).map((p) => p.town))];
    return { talks, doneTowns };
  };
  const open = BUILT_RANKS.filter((r) => places.some((p) => p.rank === r && p.hasContent));
  const reached = (r: string) => reachedTown(places.filter((p) => p.rank === r));
  const heard = introduced({ n5: reached("n5"), n4: walkingRank(student?.level ?? "n5", open) === "n4" ? reached("n4") : 0 });
  return { friends: metFriends(of("n5")), guests: metGuests(of("n4")), heard };
}
