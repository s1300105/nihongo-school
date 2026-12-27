import { type BuiltRank, N4_TOWNS, N5_TOWNS } from "@/lib/journey";
import type { GuestId } from "@/lib/mascot";
import type { TaleId } from "@/lib/yokai-tales";

/** The friends of the journey, in the friends' book (docs/ゲームと学び方.md, 仲間帳): the regular five now, the town
 * guests from N4 on (docs/世界観.md). What each is like comes from docs/世界観.md: `short`, one line for the first talk
 * with it (妖怪の紹介); `about`, in the friends' book. */
export type FriendId = "kappa" | "tanuki" | "kitsune" | "chochin" | "tengu";
export type Friend = { id: FriendId; name: string; ja: string; role: string; short: string; about: string; home: string };

export const FRIENDS: readonly Friend[] = [
  { id: "kappa", name: "Kappa", ja: "かっぱ", role: "Your partner", home: "Kappa's Pond", short: "A young river yokai and your partner, who loves cucumbers.", about: "A young kappa and a student. Bright and curious, he dreams of the human world, and he loves cucumbers." },
  { id: "kitsune", name: "Kitsune", ja: "きつね", role: "Teacher", home: "Inari Shrine Town", short: "A clever white fox, who teaches Japanese.", about: "The Japanese teacher at Kappa's Pond. Knows a lot, is a little proud of it, and always has a scroll." },
  { id: "tanuki", name: "Tanuki", ja: "たぬき", role: "Shopkeeper", home: "Tanuki's Market", short: "A shape-changer with a round belly, who keeps a shop.", about: "Keeps a shop in the market town. Loves a good deal and changing shape, but the tail often shows." },
  { id: "chochin", name: "Chochin", ja: "ちょうちん", role: "Streak lantern", home: "Night Festival", short: "A paper lantern come to life, who loves festivals.", about: "A paper lantern from the night festival. Loud and cheerful, loves nights and festivals, and hates rain and wind." },
  { id: "tengu", name: "Tengu", ja: "てんぐ", role: "Gatekeeper", home: "Tengu's Pass", short: "The long-nosed master, who lives up on the mountain.", about: "The master of the mountain. Strict but kind, he keeps the gate at the top of the pass." },
];

/**
 * The town guests of N4, the summer coast (docs/世界観.md, 4.5 節): one in each town, its main character, who joins
 * the friends' book once the student has talked with it or finished a place in its town (metGuests). Until then it
 * waits as a shadow with only where it is; `color` is the guest's colour, taken from its town (a shadow's tint).
 */
export type Guest = { id: GuestId; name: string; ja: string; role: string; short: string; about: string; town: number; home: string; color: string };
export const N4_GUESTS: readonly Guest[] = [
  { id: "ittan", name: "Ittan-momen", ja: "いったんもめん", role: "Delivery", short: "A flying strip of white cotton, who carries parcels.", about: "Carries parcels all over the harbor. Works hard, can never say no, and sometimes hurries too much.", town: 1, home: "Harbor Town", color: "#d6ccb2" },
  { id: "karakasa", name: "Kasa-obake", ja: "からかさおばけ", role: "Teahouse parasol", short: "An old paper umbrella come to life, who loves a good rumor.", about: "The sunshade of the beach teahouse. Loves a good rumor, and makes it a little bigger every time.", town: 2, home: "Beach Teahouse", color: "#e0525a" },
  { id: "zashiki", name: "Zashiki-warashi", ja: "ざしきわらし", role: "Old mansion child", short: "A quiet, shy child, who lives in the old mansion.", about: "A quiet, shy child who has lived in the old mansion for a very long time, and thinks everything over.", town: 3, home: "Old Mansion Lane", color: "#c8423e" },
  { id: "amabie", name: "Amabie", ja: "アマビエ", role: "Lighthouse keeper", short: "A long-haired yokai from the sea, who keeps the lighthouse.", about: "Keeps the lighthouse on the cape. Serious, a bit of a worrier, and not very good at making plans.", town: 4, home: "Lighthouse Cape", color: "#4fa58a" },
  { id: "ningyo", name: "Ningyo", ja: "にんぎょ", role: "Island mermaid", short: "A cheerful mermaid, who is curious about life on land.", about: "Lives in the sea by the island's harbor. Cheerful, and curious about everything on land.", town: 5, home: "Island Village", color: "#f0973a" },
  { id: "oni", name: "Oni", ja: "おに", role: "Festival drummer", short: "A strong young yokai with small horns, who plays the festival drum.", about: "A young oni with small horns, chosen to play the festival drum. Very strong, and very nervous on a stage.", town: 6, home: "Summer Festival", color: "#e2573a" },
  { id: "nekomata", name: "Nekomata", ja: "ねこまた", role: "Innkeeper", short: "A very old cat with two tails, who runs the inn.", about: "Runs the inn of the post town. Polite and reliable, and now and then in a bit of a fluster.", town: 7, home: "Post Town", color: "#f2c25a" },
  { id: "baku", name: "Baku", ja: "ばく", role: "Dream eater", short: "A yokai who eats bad dreams, and is always hungry.", about: "Lives by the teahouse on the pass. Easygoing, always hungry, and full of travellers' dreams.", town: 8, home: "Dream Pass", color: "#3d4f86" },
];

/**
 * Who the student has met, and in which town (its number): the kappa from the start; the others once they have
 * talked with the student (a phone call or a meeting on the road, taken) or the student has finished a place in a
 * town they keep (docs/世界観.md, 主の町). Each is met in the first town where one of those happened.
 */
export function metFriends(p: {
  talks: { from: string; town: number }[];
  doneTowns: number[];
}): Map<FriendId, number> {
  const met = new Map<FriendId, number>([["kappa", 1]]);
  const meet = (id: string, town: number) => {
    if (!FRIENDS.some((f) => f.id === id)) return;
    const was = met.get(id as FriendId);
    if (was === undefined || town < was) met.set(id as FriendId, town);
  };
  for (const t of p.talks) meet(t.from, t.town);
  for (const n of p.doneTowns) {
    const host = N5_TOWNS.find((t) => t.number === n)?.host;
    if (host) meet(host, n);
  }
  return met;
}

/** The N4 guests the student has met, and in which N4 town: once they have talked (a call or a meeting on the road)
 * or the student has finished a place in the guest's town. */
export function metGuests(p: { talks: { from: string; town: number }[]; doneTowns: number[] }): Map<string, number> {
  const met = new Map<string, number>();
  const meet = (id: string, town: number) => {
    if (!N4_GUESTS.some((g) => g.id === id)) return;
    const was = met.get(id);
    if (was === undefined || town < was) met.set(id, town);
  };
  for (const t of p.talks) meet(t.from, t.town);
  for (const n of p.doneTowns) {
    const host = N4_TOWNS.find((t) => t.number === n)?.host;
    if (host) meet(host, n);
  }
  return met;
}

/** Everyone the student has heard of, by the furthest town reached in each region (0: not in that region yet): the
 * lessons of those towns may use their names. The friends' book tells their tale even before they are met. Town 1's
 * lessons already speak of the tanuki, the kitsune and the tengu. */
export function heardOf(reached: Record<BuiltRank, number>): Set<TaleId> {
  const out = new Set<TaleId>();
  if (reached.n5 > 0) for (const id of ["kappa", "tanuki", "kitsune", "tengu"] as const) out.add(id);
  for (const t of N5_TOWNS) if (t.number <= reached.n5) out.add(t.host as FriendId);
  // (a student may begin at N4: the regular friends are in its lessons too)
  if (reached.n4 > 0) for (const f of FRIENDS) out.add(f.id);
  for (const g of N4_GUESTS) if (g.town <= reached.n4) out.add(g.id);
  return out;
}

/** The name, reading and role of any friend or guest. */
export const whoIs = (id: TaleId): Friend | Guest => (FRIENDS.find((f) => f.id === id) ?? N4_GUESTS.find((g) => g.id === id))!;
