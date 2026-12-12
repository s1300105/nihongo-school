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

/** What a place on the town map holds: a unit of the rank, with its lessons and talk, and how far along it is.
 * soon: no unit there yet, or its lessons are not made yet (a place you may visit, with nothing to play). */
export type StopLesson = { title: string; status: LessonStatus; parts: number; href: string | null; replay: boolean };
export type Stop = {
  state: "done" | "current" | "open" | "locked" | "soon";
  unit?: { id: string; position: number; title: string; goal: string; lessons: StopLesson[]; talk: "locked" | "ready" | "done" };
};

/** The places of a town, from the rank's path: its units in order, from where the towns before it end. */
export function townStops(units: PathUnit[], town: JourneyTown, towns = N5_TOWNS): Stop[] {
  const from = towns.filter((t) => t.number < town.number).reduce((n, t) => n + t.places, 0);
  return Array.from({ length: town.places }, (_, i) => {
    const u = units[from + i];
    if (!u) return { state: "soon" as const };
    const made = u.items.some((x) => x.set);
    const state =
      u.state === "done"
        ? "done"
        : u.state === "current"
          ? "current"
          : !made
            ? "soon" // its lessons are not made yet: you can go and look, nothing to play
            : u.items.some((x) => x.status === "open")
              ? "open"
              : "locked";
    return {
      state,
      unit: {
        id: u.id,
        position: u.position,
        title: u.title,
        goal: u.goal,
        talk: u.talk.state,
        lessons: u.items.map((x) => ({
          title: x.set?.title ?? "Coming soon",
          status: x.status,
          parts: x.parts,
          replay: x.status === "done",
          href: x.set && x.status !== "locked" ? `/lesson/${x.set.code}?part=${x.nextPart}` : null,
        })),
      },
    };
  });
}

/** The town where the rank's path is now: the one holding its current unit (else the first). */
export function currentTown(units: PathUnit[], towns = N5_TOWNS) {
  const at = units.findIndex((u) => u.state === "current");
  let from = 0;
  for (const t of towns) {
    if (at >= from && at < from + t.places) return t;
    from += t.places;
  }
  return towns[0];
}
