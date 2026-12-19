import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { FriendsBook } from "@/components/friends-book";
import { requireSession } from "@/lib/auth";
import { FRIENDS, N4_GUESTS } from "@/lib/friends";
import { N5_TOWNS } from "@/lib/journey";
import { loadFriends } from "@/lib/server/friends";

/** The friends' book (docs/ゲームと学び方.md, 仲間帳): the friends met on the journey, and where each was met. */
export default async function Friends() {
  const s = await requireSession();
  const met = await loadFriends(s);
  const friends = FRIENDS.map((f) => {
    const town = met.get(f.id);
    const home = N5_TOWNS.find((t) => t.host === f.id);
    return { ...f, met: town !== undefined ? N5_TOWNS.find((t) => t.number === town)?.name ?? null : null, hint: home ? `Town ${home.number}` : "" };
  });
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/profile" aria-label="Back to the profile" className="rounded-2xl border-2 border-stone-200 p-2 text-stone-500 hover:bg-stone-50">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <div>
          <h1 className="text-2xl font-black">Friends</h1>
          <p className="font-bold text-stone-400">
            {friends.filter((f) => f.met).length} of {friends.length + N4_GUESTS.length} met on your journey
          </p>
        </div>
      </div>
      <FriendsBook friends={friends} guests={N4_GUESTS} />
    </div>
  );
}
