import { N4_TOWNS, N5_TOWNS } from "@/lib/journey";

/** The friends of the journey, in the friends' book (docs/ゲームと学び方.md, 仲間帳): the regular five now, the town
 * guests from N4 on (docs/世界観.md). What each is like comes from docs/世界観.md. */
export type FriendId = "kappa" | "tanuki" | "kitsune" | "chochin" | "tengu";
export type Friend = { id: FriendId; name: string; ja: string; role: string; about: string; home: string };

export const FRIENDS: readonly Friend[] = [
  { id: "kappa", name: "Kappa", ja: "かっぱ", role: "Your partner", home: "Kappa's Pond", about: "A young kappa and a student. Bright and curious, he dreams of the human world, and he loves cucumbers." },
  { id: "kitsune", name: "Kitsune", ja: "きつね", role: "Teacher · league guide", home: "Inari Shrine Town", about: "The Japanese teacher at Kappa's Pond. Knows a lot, is a little proud of it, and always has a scroll." },
  { id: "tanuki", name: "Tanuki", ja: "たぬき", role: "Shopkeeper", home: "Tanuki's Market", about: "Keeps a shop in the market town. Loves a good deal and changing shape, but the tail often shows." },
  { id: "chochin", name: "Chochin", ja: "ちょうちん", role: "Streak lantern", home: "Night Festival", about: "A paper lantern from the night festival. Loud and cheerful, loves nights and festivals, and hates rain and wind." },
  { id: "tengu", name: "Tengu", ja: "てんぐ", role: "Gatekeeper", home: "Tengu's Pass", about: "The master of the mountain. Strict but kind, he keeps the gate at the top of the pass." },
];

/**
 * The town guests of N4, the summer coast (docs/世界観.md, 4.5 節): one in each town, its main character, who joins
 * the friends' book once the student has talked with it or finished a place in its town (metGuests). Until then it
 * waits as a shadow with only where it is; `color` is the guest's colour, taken from its town (a shadow's tint).
 */
export type Guest = { id: string; name: string; ja: string; role: string; town: number; home: string; color: string };
export const N4_GUESTS: readonly Guest[] = [
  { id: "ittan", name: "Ittan-momen", ja: "いったんもめん", role: "Delivery", town: 1, home: "Harbor Town", color: "#d6ccb2" },
  { id: "karakasa", name: "Kasa-obake", ja: "からかさおばけ", role: "Teahouse parasol", town: 2, home: "Beach Teahouse", color: "#e0525a" },
  { id: "zashiki", name: "Zashiki-warashi", ja: "ざしきわらし", role: "Old mansion child", town: 3, home: "Old Mansion Lane", color: "#c8423e" },
  { id: "amabie", name: "Amabie", ja: "アマビエ", role: "Lighthouse keeper", town: 4, home: "Lighthouse Cape", color: "#4fa58a" },
  { id: "ningyo", name: "Ningyo", ja: "にんぎょ", role: "Island mermaid", town: 5, home: "Island Village", color: "#f0973a" },
  { id: "oni", name: "Oni", ja: "おに", role: "Festival drummer", town: 6, home: "Summer Festival", color: "#e2573a" },
  { id: "nekomata", name: "Nekomata", ja: "ねこまた", role: "Innkeeper", town: 7, home: "Post Town", color: "#f2c25a" },
  { id: "baku", name: "Baku", ja: "ばく", role: "Dream eater", town: 8, home: "Dream Pass", color: "#3d4f86" },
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
