import "server-only";
import type { Session } from "@/lib/auth";
import { FRIENDS, metFriends, type FriendId } from "@/lib/friends";
import { N5_TOWNS } from "@/lib/journey";
import { isAdmin } from "@/lib/roles";
import { listCalls } from "@/lib/server/calls";
import { loadPlaceProgress } from "@/lib/server/places";

/** The friends the student has met and the town of each (an admin: everyone, to check the page). */
export async function loadFriends(s: Session): Promise<Map<FriendId, number>> {
  if (isAdmin(s.roles)) return new Map(FRIENDS.map((f) => [f.id, N5_TOWNS.find((t) => t.host === f.id)?.number ?? 1]));
  const [places, calls, meets] = await Promise.all([loadPlaceProgress(s, "n5"), listCalls(s, "call"), listCalls(s, "meet")]);
  const townOf = new Map(places.map((p) => [p.id, p.town]));
  const talks = [...calls, ...meets].filter((c) => c.done && townOf.has(c.placeId)).map((c) => ({ from: c.from, town: townOf.get(c.placeId)! }));
  const doneTowns = [...new Set(places.filter((p) => p.done.length > 0).map((p) => p.town))];
  return metFriends({ talks, doneTowns });
}
