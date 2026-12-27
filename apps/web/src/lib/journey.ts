import type { CharacterId } from "@/lib/mascot";
import { lessonCode, placeCode } from "@/lib/lesson/code";
import { lessonName, lessonOrder, squaresOf } from "@/lib/lesson/order";

/** The regions whose towns are built (3D maps and syllabus places), in the journey's order. */
export const BUILT_RANKS = ["n5", "n4"] as const;
export type BuiltRank = (typeof BUILT_RANKS)[number];
export const isBuiltRank = (r: string): r is BuiltRank => (BUILT_RANKS as readonly string[]).includes(r);

/**
 * The towns of each region of the journey (docs/世界観.md), in order. A town with a `map` has its 3D map
 * built (tools/world/<map>.json → public/world/<map>/); the others are still to come. `at` is where the town
 * sits on the region's 2D overview (a 1000 × 560 drawing); `places` how many places it holds. Names are working
 * names.
 */
export type JourneyTown = {
  rank: BuiltRank;
  number: number;
  name: string;
  host: CharacterId;
  map?: string;
  places: number;
  at: [number, number];
};

export const N5_TOWNS: JourneyTown[] = [
  { rank: "n5", number: 1, name: "Kappa's Pond", host: "kappa", map: "n5-pond", places: 9, at: [105, 440] },
  { rank: "n5", number: 2, name: "Tanuki's Market", host: "tanuki", map: "n5-market", places: 9, at: [245, 330] },
  { rank: "n5", number: 3, name: "Inari Shrine Town", host: "kitsune", map: "n5-shrine", places: 9, at: [385, 425] },
  { rank: "n5", number: 4, name: "Tea Hill Village", host: "kitsune", map: "n5-tea", places: 9, at: [505, 300] },
  { rank: "n5", number: 5, name: "Night Festival", host: "chochin", map: "n5-festival", places: 9, at: [640, 400] },
  { rank: "n5", number: 6, name: "The Ferry Landing", host: "kappa", map: "n5-ferry", places: 9, at: [745, 265] },
  { rank: "n5", number: 7, name: "Hot Spring Town", host: "tanuki", map: "n5-onsen", places: 9, at: [865, 360] },
  { rank: "n5", number: 8, name: "Tengu's Pass", host: "tengu", map: "n5-pass", places: 9, at: [880, 175] },
];

/** N4, the summer coast (docs/世界観.md, 4.5 節): each town's guest is its host. Names as in content/syllabus/n4/places.txt. */
export const N4_TOWNS: JourneyTown[] = [
  { rank: "n4", number: 1, name: "Harbor Town", host: "ittan", map: "n4-harbor", places: 9, at: [110, 300] },
  { rank: "n4", number: 2, name: "Beach Teahouse", host: "karakasa", map: "n4-beach", places: 9, at: [225, 440] },
  { rank: "n4", number: 3, name: "Old Mansion Lane", host: "zashiki", map: "n4-mansion", places: 9, at: [350, 290] },
  { rank: "n4", number: 4, name: "Lighthouse Cape", host: "amabie", map: "n4-cape", places: 9, at: [470, 420] },
  { rank: "n4", number: 5, name: "Island Village", host: "ningyo", map: "n4-island", places: 9, at: [610, 485] },
  { rank: "n4", number: 6, name: "Summer Festival", host: "oni", map: "n4-matsuri", places: 9, at: [665, 300] },
  { rank: "n4", number: 7, name: "Post Town", host: "nekomata", map: "n4-post", places: 9, at: [800, 380] },
  { rank: "n4", number: 8, name: "Dream Pass", host: "baku", map: "n4-dream", places: 9, at: [860, 200] },
];

export const TOWNS: Record<BuiltRank, JourneyTown[]> = { n5: N5_TOWNS, n4: N4_TOWNS };

/** Each region's last step: the gate and its test, after the last town. `built`: its test can be taken
 * (lib/server/gate.ts GATE_RANKS); until then the last town's way out says it is coming. */
export type JourneyGate = { name: string; at: [number, number]; built: boolean };
export const GATES: Record<BuiltRank, JourneyGate> = {
  n5: { name: "Spring Gate", at: [935, 80], built: true },
  n4: { name: "Summer Gate", at: [935, 80], built: true },
};
export const N5_GATE = GATES.n5;

/**
 * The journey's regions, one per rank, from the spring river up to the summit gate (docs/世界観.md, 2 節): its
 * season, its gate at the end, and where it sits on the journey's 2D overview (a 1000 × 560 drawing). N5's and N4's
 * towns are built so far (BUILT_RANKS).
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

/** Where a region stands: its gate passed (or a region below the one walked), the one you are in, or still ahead.
 * The one you are in is the furthest of: the first whose gate is not passed, the region walked (a student placed
 * above N5), and the one after the highest gate passed (a student who started at N4 and passed its gate is on to N3,
 * review of #371). */
export type RegionState = "done" | "current" | "locked";
export function regionStates(passed: readonly string[], walking?: string): RegionState[] {
  const first = REGIONS.findIndex((r) => !passed.includes(r.rank));
  const top = Math.max(-1, ...REGIONS.flatMap((r, i) => (passed.includes(r.rank) ? [i] : [])));
  const here = first < 0 || top + 1 >= REGIONS.length ? -1 : Math.max(first, top + 1, REGIONS.findIndex((r) => r.rank === walking));
  return REGIONS.map((_, i) => (here < 0 || i < here ? "done" : i === here ? "current" : "locked"));
}

/** The town whose 3D map this is, in any built region. */
export const townOfMap = (map: string) => BUILT_RANKS.flatMap((r) => TOWNS[r]).find((t) => t.map === map);

const ORDER = ["n5", "n4", "n3", "n2", "n1"];
/** The places of every rank in the order they are walked: seq starts again in each rank. */
export const byRankAndSeq = (a: { rank: string; seq: number }, b: { rank: string; seq: number }) => ORDER.indexOf(a.rank) - ORDER.indexOf(b.rank) || a.seq - b.seq;
/**
 * The region a student walks: their rank's, once its towns are built and have lessons (`open`: the built ranks with
 * any place made); before that, the last open region below it (a student placed at N3 walks N4's towns, and a
 * student just through the Spring Gate stays on N5's until N4's lessons are in). N5 if nothing is open.
 */
export function walkingRank(level: string, open: readonly string[]): BuiltRank {
  const at = ORDER.indexOf(level);
  const ok = BUILT_RANKS.filter((r) => open.includes(r) && ORDER.indexOf(r) <= at);
  return ok[ok.length - 1] ?? "n5";
}

/** Where a lesson stands for the student: finished, the one to play now, open to play, or not yet reachable. */
export type LessonStatus = "done" | "current" | "open" | "locked";

/** What a square of the town map holds: a place's lessons, or a part of them (a place with many takes a few squares,
 * lib/lesson/order.ts squaresOf), with how far along they are. soon: no lesson made for it yet (a place you may visit,
 * with nothing to play). `next` is the lesson to start on arriving: its first not done, else its first. */
export type StopLesson = {
  n: number; // the lesson's number (not its place in the order: lib/lesson/order.ts)
  title: string;
  code: string | null; // its short name (lib/lesson/code.ts), for an admin
  name: string | null; // what a lesson of practice alone trains
  status: LessonStatus;
  parts: number;
  href: string | null;
  replay: boolean;
};
export type Stop = {
  part?: { n: number; of: number; place: number }; // which of its place's squares this is, for a place that takes a few, and the place's number in the town (from 1)
  state: "done" | "current" | "open" | "locked" | "soon";
  lessons: StopLesson[];
  next: string | null;
};

/** A syllabus place with how far the student is: which of its lessons they have finished. `practice`: how
 * many lessons of practice alone it has besides its three (lib/lesson/order.ts). */
export type PlaceProgress = { id: string; rank?: string; seq: number; town: number; number: number; name: string; hasContent: boolean; practice?: number; fresh?: readonly number[]; done: number[] };

/** Whether a place is finished: its own three lessons are (lesson 3 comes last; practice added to a place finished
 * before is there to play, but takes nothing back). */
const finished = (p: PlaceProgress) => [1, 2, 3].every((n) => p.done.includes(n));

/** The place to play next: the first place (in the rank's order) with lessons made and not all three done. */
export const currentPlace = (places: PlaceProgress[]) =>
  [...places].sort((a, b) => a.seq - b.seq).find((p) => p.hasContent && !finished(p)) ?? null;

/** The furthest town reached: the current place's, or once every place is done, the last town (whose way out is the
 * gate). 1 before anything is played. */
export function reachedTown(places: PlaceProgress[]): number {
  const now = currentPlace(places);
  if (now) return now.town;
  const done = places.filter((p) => p.hasContent && finished(p));
  return done.length ? Math.max(...done.map((p) => p.town)) : 1;
}

/**
 * The stops of a town from its syllabus places (docs/教材の構成.md): three lessons each, and practice where
 * there is some, played in order. A place with practice takes several squares, one after the other, with a few of its
 * lessons on each. Places
 * before the current one are done (or have nothing made yet), the current one is open, later ones are locked;
 * `openAll` (an admin) opens every place and lesson that has content; `codes` (an admin, never a student) gives each
 * lesson its short name.
 */
export function placeStops(places: PlaceProgress[], current: PlaceProgress | null, opts: { openAll?: boolean; codes?: boolean } = {}): Stop[] {
  return [...places]
    .sort((a, b) => a.number - b.number)
    .flatMap((p) => {
      const isDone = finished(p);
      const isCurrent = current?.id === p.id;
      const firstOpen = lessonOrder(p.practice).find((k) => !p.done.includes(k));
      const ahead = !current || p.seq > current.seq;
      const squares = squaresOf(p.practice);
      return squares.map((square, part): Stop => {
        const lessons: StopLesson[] = square.map((n, i) => {
          const done = p.done.includes(n);
          const status: LessonStatus = !p.hasContent
            ? "locked"
            : done
              ? "done"
              : isCurrent && n === firstOpen
                ? "current"
                : opts.openAll || isDone
                  ? "open"
                  : "locked";
          return {
            n,
            title: `Lesson ${i + 1}`,
            code: opts.codes && p.rank ? lessonCode(placeCode(p.rank, p.town, p.number), n, p.practice) : null,
            name: lessonName(n, p.practice ?? 0, p.fresh),
            status,
            parts: 0,
            replay: done,
            href: status === "locked" ? null : `/place/${p.id}?lesson=${n}`,
          };
        });
        const state: Stop["state"] = !p.hasContent
          ? "soon"
          : isDone || (squares.length > 1 && lessons.every((x) => x.status === "done"))
            ? "done"
            : isCurrent && lessons.some((x) => x.status === "current")
              ? "current"
              : opts.openAll
                ? "open"
                : ahead || isCurrent
                  ? "locked"
                  : "open";
        const ready = lessons.filter((x) => x.href);
        const next = (ready.find((x) => x.status !== "done") ?? ready[0])?.href ?? null;
        return { ...(squares.length > 1 ? { part: { n: part + 1, of: squares.length, place: p.number } } : {}), state, lessons, next };
      });
    });
}
/** Whether a lesson of a place may be played: done before, or the next one to do. */
export const lessonOpen = (place: PlaceProgress, current: PlaceProgress | null, lesson: number) =>
  placeStops([place], current).some((stop) => stop.lessons.some((x) => x.n === lesson && x.status !== "locked"));

