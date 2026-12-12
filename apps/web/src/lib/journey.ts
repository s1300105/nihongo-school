import type { CharacterId } from "@/lib/mascot";
import type { LessonStatus, PathUnit } from "@/lib/path";

/**
 * The towns of each region of the journey (docs/旅の構成.md), in order. A town with a `map` has its 3D map
 * built (tools/world/<map>.json → public/world/<map>/); the others are still to come. `at` is where the town
 * sits on the region's 2D overview (a 1000 × 560 drawing); `places` how many places (units) it holds, the
 * rank's units filling the towns in order. Names are working names.
 */
export type JourneyTown = {
  number: number;
  name: string;
  host: CharacterId;
  map?: string;
  places: number;
  at: [number, number];
};

export const N5_TOWNS: JourneyTown[] = [
  { number: 1, name: "Kappa's Pond", host: "kappa", map: "n5-pond", places: 7, at: [105, 440] },
  { number: 2, name: "Tanuki's Market", host: "tanuki", map: "n5-market", places: 7, at: [245, 330] },
  { number: 3, name: "The Ferry Landing", host: "kappa", places: 6, at: [385, 425] },
  { number: 4, name: "Inari Shrine Town", host: "kitsune", places: 6, at: [505, 300] },
  { number: 5, name: "Tea Hill Village", host: "kitsune", places: 6, at: [640, 400] },
  { number: 6, name: "Night Festival", host: "chochin", places: 6, at: [745, 265] },
  { number: 7, name: "Hot Spring Town", host: "tanuki", places: 6, at: [865, 360] },
  { number: 8, name: "Tengu's Pass", host: "tengu", places: 5, at: [880, 175] },
];

/** The region's last step: the gate and its test, after the last town. */
export const N5_GATE = { name: "Spring Gate", at: [935, 80] as [number, number] };

export const townOfMap = (map: string) => N5_TOWNS.find((t) => t.map === map);

/** How many lessons each place holds (for now): the rank's lessons fill the places three by three, in order. */
export const LESSONS_PER_PLACE = 3;

/** What a place on the town map holds: three of the rank's lessons in order, with how far along they are,
 * and the talks of the units whose last lesson is here. soon: no lesson made for it yet (a place you may
 * visit, with nothing to play). `next` is the lesson to start on arriving: its first not done, else its first. */
export type StopLesson = {
  title: string;
  unit: string;
  status: LessonStatus;
  parts: number;
  href: string | null;
  replay: boolean;
};
export type StopTalk = { unitId: string; unit: string; state: "locked" | "ready" | "done" };
export type Stop = {
  state: "done" | "current" | "open" | "locked" | "soon";
  lessons: StopLesson[];
  talks: StopTalk[];
  next: string | null;
};

/** The places of a town, from the rank's path: three lessons each, from where the towns before it end. */
export function townStops(units: PathUnit[], town: JourneyTown, towns = N5_TOWNS): Stop[] {
  const all = units.flatMap((u) => u.items.map((x, k) => ({ u, x, last: k === u.items.length - 1 })));
  const from = towns.filter((t) => t.number < town.number).reduce((n, t) => n + t.places, 0);
  return Array.from({ length: town.places }, (_, i) => {
    const mine = all.slice((from + i) * LESSONS_PER_PLACE, (from + i + 1) * LESSONS_PER_PLACE);
    const lessons: StopLesson[] = mine.map(({ u, x }) => ({
      title: x.set?.title ?? "Coming soon",
      unit: `Unit ${u.position} · ${u.title}`,
      status: x.status,
      parts: x.parts,
      replay: x.status === "done",
      href: x.set && x.status !== "locked" ? `/lesson/${x.set.code}?part=${x.nextPart}` : null,
    }));
    const talks = mine.filter((m) => m.last).map(({ u }) => ({ unitId: u.id, unit: `Unit ${u.position} · ${u.title}`, state: u.talk.state }));
    const made = mine.filter((m) => m.x.set);
    const state: Stop["state"] = !made.length
      ? "soon"
      : made.every((m) => m.x.status === "done") // (lessons not made yet do not count)
        ? "done"
        : made.some((m) => m.x.status === "current")
          ? "current"
          : made.some((m) => m.x.status === "open")
            ? "open"
            : "locked";
    const playable = lessons.filter((x) => x.href);
    const next = (playable.find((x) => x.status !== "done") ?? playable[0])?.href ?? null;
    return { state, lessons, talks, next };
  });
}

/** The town where the rank's path is now: the one holding its current lesson (else the first). */
export function currentTown(units: PathUnit[], towns = N5_TOWNS) {
  const all = units.flatMap((u) => u.items);
  const at = Math.floor(all.findIndex((x) => x.status === "current") / LESSONS_PER_PLACE);
  let from = 0;
  for (const t of towns) {
    if (at >= from && at < from + t.places) return t;
    from += t.places;
  }
  return towns[0];
}
