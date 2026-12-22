import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { FriendsBook } from "@/components/friends-book";
import { requireSession } from "@/lib/auth";
import { FRIENDS, N4_GUESTS } from "@/lib/friends";
import { N4_TOWNS, N5_TOWNS } from "@/lib/journey";
import { loadFriends } from "@/lib/server/friends";

/** The friends' book (docs/ゲームと学び方.md, 仲間帳): the friends met on the journey, and where each was met. */
export default async function Friends({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const fromHome = (await searchParams).from === "home";
  const s = await requireSession();
  const { friends: met, guests: metG, heard } = await loadFriends(s);
  const guests = N4_GUESTS.map((g) => {
    const town = metG.get(g.id);
    return { ...g, met: town !== undefined ? N4_TOWNS.find((t) => t.number === town)?.name ?? null : null, heard: heard.has(g.id), where: `${g.home} (N4, town ${g.town})` };
  });
  const friends = FRIENDS.map((f) => {
    const town = met.get(f.id);
    const home = N5_TOWNS.find((t) => t.host === f.id);
    return { ...f, met: town !== undefined ? N5_TOWNS.find((t) => t.number === town)?.name ?? null : null, heard: heard.has(f.id), where: home ? `${home.name} (town ${home.number})` : f.home };
  });
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <Link href={fromHome ? "/home" : "/profile"} aria-label={fromHome ? "Back to the map" : "Back to the profile"} className="rounded-2xl border-2 border-stone-200 p-2 text-stone-500 hover:bg-stone-50">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <div>
          <h1 className="text-2xl font-black">Friends</h1>
          <p className="font-bold text-stone-400">
            {friends.filter((f) => f.met).length + guests.filter((g) => g.met).length} of {friends.length + N4_GUESTS.length} met on your journey
          </p>
        </div>
      </div>
      <FriendsBook friends={friends} guests={guests} />
    </div>
  );
}
