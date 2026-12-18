import type { CharacterId } from "@/lib/mascot";

/**
 * The towns of each region of the journey (docs/世界観.md), in order. A town with a `map` has its 3D map
 * built (tools/world/<map>.json → public/world/<map>/); the others are still to come. `at` is where the town
 * sits on the region's 2D overview (a 1000 × 560 drawing); `places` how many places it holds. Names are working
 * names.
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
  { number: 1, name: "Kappa's Pond", host: "kappa", map: "n5-pond", places: 9, at: [105, 440] },
  { number: 2, name: "Tanuki's Market", host: "tanuki", map: "n5-market", places: 9, at: [245, 330] },
  { number: 3, name: "Inari Shrine Town", host: "kitsune", map: "n5-shrine", places: 9, at: [385, 425] },
  { number: 4, name: "Tea Hill Village", host: "kitsune", map: "n5-tea", places: 9, at: [505, 300] },
  { number: 5, name: "Night Festival", host: "chochin", map: "n5-festival", places: 9, at: [640, 400] },
  { number: 6, name: "The Ferry Landing", host: "kappa", map: "n5-ferry", places: 9, at: [745, 265] },
  { number: 7, name: "Hot Spring Town", host: "tanuki", map: "n5-onsen", places: 9, at: [865, 360] },
  { number: 8, name: "Tengu's Pass", host: "tengu", map: "n5-pass", places: 9, at: [880, 175] },
];

/** The region's last step: the gate and its test, after the last town. */
export const N5_GATE = { name: "Spring Gate", at: [935, 80] as [number, number] };

/**
 * The journey's regions, one per rank, from the spring river up to the summit gate (docs/世界観.md, 2 節): its
 * season, its gate at the end, and where it sits on the journey's 2D overview (a 1000 × 560 drawing). Only N5's
 * towns are built so far.
 */
export type JourneyRegion = { rank: "n5" | "n4" | "n3" | "n2" | "n1"; name: string; season: string; gate: string; at: [number, number] };
export const REGIONS: JourneyRegion[] = [
  { rank: "n5", name: "By the River", season: "Spring", gate: "Spring Gate", at: [130, 455] },
  { rank: "n4", name: "The Summer Coast", season: "Summer", gate: "Summer Gate", at: [390, 400] },
  { rank: "n3", name: "The Old Capital", season: "Autumn", gate: "Autumn Gate", at: [620, 330] },
  { rank: "n2", name: "Snow Country", season: "Winter", gate: "Winter Gate", at: [450, 200] },
  { rank: "n1", name: "Tengu Mountain", season: "New Year", gate: "Summit Gate", at: [720, 140] },
];
/** The end of the journey: the gate home, on the mountain's top. */
export const SUMMIT = { name: "The Gate Home", at: [880, 62] as [number, number] };

/** Where a region stands: its gate passed, the one you are in, or still ahead. */
export type RegionState = "done" | "current" | "locked";
export function regionStates(passed: readonly string[]): RegionState[] {
  const here = REGIONS.findIndex((r) => !passed.includes(r.rank));
  return REGIONS.map((_, i) => (here < 0 || i < here ? "done" : i === here ? "current" : "locked"));
}

export const townOfMap = (map: string) => N5_TOWNS.find((t) => t.map === map);

/** Where a lesson stands for the student: finished, the one to play now, open to play, or not yet reachable. */
export type LessonStatus = "done" | "current" | "open" | "locked";

/** What a place on the town map holds: its three lessons, with how far along they are. soon: no lesson made for it
 * yet (a place you may visit, with nothing to play). `next` is the lesson to start on arriving: its first not done,
 * else its first. */
export type StopLesson = {
  title: string;
  unit: string;
  status: LessonStatus;
  parts: number;
  href: string | null;
  replay: boolean;
};
export type Stop = {
  name?: string; // the place's name when it is not the map's (a syllabus place's scene)
  state: "done" | "current" | "open" | "locked" | "soon";
  lessons: StopLesson[];
  next: string | null;
};

/** A syllabus place with how far the student is: which of its three lessons they have finished. */
export type PlaceProgress = { id: string; seq: number; town: number; number: number; name: string; hasContent: boolean; done: number[] };

/** The place to play next: the first place (in the rank's order) with lessons made and not all three done. */
export const currentPlace = (places: PlaceProgress[]) =>
  [...places].sort((a, b) => a.seq - b.seq).find((p) => p.hasContent && [1, 2, 3].some((n) => !p.done.includes(n))) ?? null;

/** The furthest town reached: the current place's, or once every place is done, the last town (whose way out is the
 * gate). 1 before anything is played. */
export function reachedTown(places: PlaceProgress[]): number {
  const now = currentPlace(places);
  if (now) return now.town;
  const done = places.filter((p) => p.hasContent && [1, 2, 3].every((n) => p.done.includes(n)));
  return done.length ? Math.max(...done.map((p) => p.town)) : 1;
}

/**
 * The stops of a town from its syllabus places (docs/教材の構成.md): three lessons each, played in order. Places
 * before the current one are done (or have nothing made yet), the current one is open, later ones are locked;
 * `openAll` (an admin) opens every place and lesson that has content.
 */
export function placeStops(places: PlaceProgress[], current: PlaceProgress | null, opts: { openAll?: boolean } = {}): Stop[] {
  return [...places]
    .sort((a, b) => a.number - b.number)
    .map((p) => {
      const isDone = [1, 2, 3].every((n) => p.done.includes(n));
      const ahead = !current || p.seq > current.seq;
      const lessons: StopLesson[] = [1, 2, 3].map((n) => {
        const done = p.done.includes(n);
        const firstOpen = [1, 2, 3].find((k) => !p.done.includes(k));
        const status: LessonStatus = !p.hasContent
          ? "locked"
          : done
            ? "done"
            : current?.id === p.id && n === firstOpen
              ? "current"
              : opts.openAll || (current?.id === p.id && n < (firstOpen ?? 4))
                ? "open"
                : "locked";
        return {
          title: `Lesson ${n}`,
          unit: p.name,
          status,
          parts: 0,
          replay: done,
          href: status === "locked" ? null : `/place/${p.id}?lesson=${n}`,
        };
      });
      const state: Stop["state"] = !p.hasContent
        ? "soon"
        : isDone
          ? "done"
          : current?.id === p.id
            ? "current"
            : opts.openAll
              ? "open"
              : ahead
                ? "locked"
                : "open";
      const ready = lessons.filter((x) => x.href);
      const next = (ready.find((x) => x.status !== "done") ?? ready[0])?.href ?? null;
      return { name: p.name, state, lessons, next };
    });
}
