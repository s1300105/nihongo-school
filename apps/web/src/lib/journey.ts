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
  { number: 2, name: "Tanuki's Market", host: "tanuki", map: "n5-market", places: 9, at: [245, 330] },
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
  name?: string; // the place's name when it is not the map's (a syllabus place's scene)
  state: "done" | "current" | "open" | "locked" | "soon";
  lessons: StopLesson[];
  talks: StopTalk[];
  next: string | null;
};

/**
 * The places of a town, from the rank's path: three lessons each, from where the towns before it end.
 * `fill` (the trial): a slot with no lesson made yet takes one of the lessons that are, in turn, so every
 * place has three to try; as lessons are made they take their own slots.
 */
export function townStops(units: PathUnit[], town: JourneyTown, opts: { towns?: JourneyTown[]; fill?: boolean } = {}): Stop[] {
  const towns = opts.towns ?? N5_TOWNS;
  const all = units.flatMap((u) => u.items.map((x, k) => ({ u, x, last: k === u.items.length - 1 })));
  const made = all.filter((m) => m.x.set && m.x.status !== "locked");
  const from = towns.filter((t) => t.number < town.number).reduce((n, t) => n + t.places, 0);
  return Array.from({ length: town.places }, (_, i) => {
    const start = (from + i) * LESSONS_PER_PLACE;
    const own = all.slice(start, start + LESSONS_PER_PLACE);
    const mine = Array.from({ length: opts.fill && made.length ? LESSONS_PER_PLACE : own.length }, (_, j) => {
      const real = own[j];
      if (real?.x.set || !opts.fill || !made.length) return real;
      return { ...made[(start + j) % made.length], last: false }; // a stand-in, played again here
    }).filter((m): m is (typeof all)[number] => !!m);
    const lessons: StopLesson[] = mine.map(({ u, x }) => ({
      title: x.set?.title ?? "Coming soon",
      unit: `Unit ${u.position} · ${u.title}`,
      status: x.status,
      parts: x.parts,
      replay: x.status === "done",
      href: x.set && x.status !== "locked" ? `/lesson/${x.set.code}?part=${x.nextPart}` : null,
    }));
    const talks = own
      .filter((m) => m.last && m.u.items.some((x) => x.set)) // (a unit with no lessons made has nothing to talk about yet)
      .map(({ u }) => ({ unitId: u.id, unit: `Unit ${u.position} · ${u.title}`, state: u.talk.state }));
    const playable = mine.filter((m) => m.x.set);
    const state: Stop["state"] = !playable.length
      ? "soon"
      : playable.every((m) => m.x.status === "done") // (lessons not made yet do not count)
        ? "done"
        : playable.some((m) => m.x.status === "current")
          ? "current"
          : playable.some((m) => m.x.status === "open")
            ? "open"
            : "locked";
    const ready = lessons.filter((x) => x.href);
    const next = (ready.find((x) => x.status !== "done") ?? ready[0])?.href ?? null;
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

/** A syllabus place with how far the student is: which of its three lessons they have finished. */
export type PlaceProgress = { id: string; seq: number; town: number; number: number; name: string; hasContent: boolean; done: number[] };

/** The place to play next: the first place (in the rank's order) with lessons made and not all three done. */
export const currentPlace = (places: PlaceProgress[]) =>
  [...places].sort((a, b) => a.seq - b.seq).find((p) => p.hasContent && [1, 2, 3].some((n) => !p.done.includes(n))) ?? null;

/**
 * The stops of a town from its syllabus places (docs/教材の構成.md): three lessons each, played in order. Places
 * before the current one are done (or have nothing made yet), the current one is open, later ones are locked;
 * `openAll` (the trial) opens every place and lesson that has content.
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
      return { name: p.name, state, lessons, talks: [], next };
    });
}
