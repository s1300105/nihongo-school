/**
 * A student's path through their rank: units in order, each a few lessons (one set each) and a Live with a
 * teacher at the end. Lessons go one after another at the student's pace; a Live does not hold the path up,
 * but with two Lives still to do the next lesson waits. Pure; the data comes from lib/server/path.
 */

export const STEP_KEYS = ["prep", "practice", "review"] as const;
export type StepKey = (typeof STEP_KEYS)[number];
export const STEP_LABEL: Record<StepKey, string> = { prep: "Prepare", practice: "Practise", review: "Review" };

/** How many Lives may be left to do before the path waits. */
export const MAX_LIVES_TO_DO = 2;

export type PathUnitInfo = { id: string; position: number; title: string; goal: string; focus: string[]; lessons: number };
export type PathSet = { id: string; code: string; title: string; material_type: string; unit_id: string | null; unit_lesson: number | null };

/**
 * done: prepared, practised and reviewed. current: the lesson to do next. open: a later lesson already
 * started. waiting: the next lesson, held until a Live is done. locked: later, or not made yet.
 */
export type LessonStatus = "done" | "current" | "open" | "waiting" | "locked";

export type PathLesson = {
  key: string;
  lesson: number; // within the unit, from 1
  number: number; // within the rank, from 1
  set: PathSet | null;
  status: LessonStatus;
  steps: Record<StepKey, boolean>;
  doneCount: number;
};

/** A Live the student booked or attended. */
export type LiveBooking = {
  lessonId: string;
  unitId: string;
  startsAt: string;
  status: string;
  teacher: string | null;
  meetingUrl: string | null;
  attended: boolean;
};

/** locked: the unit's lessons are not all done. ready: to book. booked: a time is booked. done: attended. */
export type Live = { state: "locked" | "ready" | "booked" | "done"; booking: LiveBooking | null };

export type PathUnit = PathUnitInfo & {
  index: number; // 0-based, for colours
  items: PathLesson[];
  done: number;
  live: Live;
  state: "done" | "current" | "behind" | "ahead"; // behind: before the current unit, with its Live to do
};

export type Progress = {
  prepDone: Set<string>;
  practiced: Set<string>;
  cards: Map<string, { total: number; reviewed: number }>;
  lives: LiveBooking[];
};

function stepsOf(set: PathSet | null, p: Progress) {
  const id = set?.id ?? "";
  const c = p.cards.get(id);
  const steps: Record<StepKey, boolean> = {
    prep: !!set && p.prepDone.has(id),
    practice: !!set && p.practiced.has(id),
    review: !!c && c.total > 0 && c.reviewed >= c.total,
  };
  return { steps, doneCount: STEP_KEYS.filter((k) => steps[k]).length };
}

function liveOf(unitId: string, allDone: boolean, lives: LiveBooking[]): Live {
  const mine = lives.filter((l) => l.unitId === unitId);
  const attended = mine.find((l) => l.attended);
  if (attended) return { state: "done", booking: attended };
  const booked = mine.filter((l) => l.status !== "cancelled").sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0];
  if (booked) return { state: "booked", booking: booked };
  return { state: allDone ? "ready" : "locked", booking: null };
}

export function buildPath(input: { units: PathUnitInfo[]; sets: PathSet[]; progress: Progress }): PathUnit[] {
  const bySlot = new Map(input.sets.filter((s) => s.unit_id).map((s) => [`${s.unit_id}:${s.unit_lesson}`, s]));
  let number = 0;
  let toDo = 0; // Lives before this point still to do
  let next = false; // the next lesson has been found
  const units: PathUnit[] = [...input.units]
    .sort((a, b) => a.position - b.position)
    .map((u, index) => {
      const items: PathLesson[] = Array.from({ length: u.lessons }, (_, i) => {
        const set = bySlot.get(`${u.id}:${i + 1}`) ?? null;
        const { steps, doneCount } = stepsOf(set, input.progress);
        let status: LessonStatus;
        if (set && doneCount === STEP_KEYS.length) status = "done";
        else if (!set || next) status = set && doneCount > 0 && toDo < MAX_LIVES_TO_DO ? "open" : "locked";
        else {
          status = toDo >= MAX_LIVES_TO_DO ? "waiting" : "current";
          next = true;
        }
        return { key: `${u.id}:${i + 1}`, lesson: i + 1, number: ++number, set, status, steps, doneCount };
      });
      const done = items.filter((x) => x.status === "done").length;
      const live = liveOf(u.id, items.length > 0 && done === items.length, input.progress.lives);
      if (live.state === "ready" || live.state === "booked") toDo++;
      return { ...u, index, items, done, live, state: "ahead" as const };
    });

  // The current unit holds the next lesson; when every lesson is done, it is the first with its Live to do.
  const withNext = units.findIndex((u) => u.items.some((x) => x.status === "current" || x.status === "waiting"));
  const at = withNext >= 0 ? withNext : units.findIndex((u) => u.live.state !== "done");
  for (const [i, u] of units.entries()) {
    const finished = u.items.length > 0 && u.done === u.items.length && u.live.state === "done";
    u.state = finished ? "done" : i === at ? "current" : i < at ? "behind" : "ahead";
  }
  return units;
}

/** The lesson to do next (or the one waiting for a Live), with its unit. */
export function nextLesson(units: PathUnit[]) {
  for (const u of units) for (const x of u.items) if (x.status === "current" || x.status === "waiting") return { lesson: x, unit: u };
  return null;
}

/** Lives to do (ready to book or booked), in path order. */
export const livesToDo = (units: PathUnit[]) => units.filter((u) => u.live.state === "ready" || u.live.state === "booked");

/** The first step of a lesson that is not done yet, if any. */
export function nextMissing(x: PathLesson): StepKey | null {
  return STEP_KEYS.find((k) => !x.steps[k]) ?? null;
}
