/**
 * A student's path through their rank: units in order, each a few lessons, one set per lesson.
 * Pure; the data comes from lib/server/path.
 */

export const STEP_KEYS = ["prep", "practice", "lesson", "review"] as const;
export type StepKey = (typeof STEP_KEYS)[number];
export const STEP_LABEL: Record<StepKey, string> = { prep: "Prepare", practice: "Practise", lesson: "Lesson", review: "Review" };

export type PathUnitInfo = { id: string; position: number; title: string; goal: string; focus: string[]; lessons: number };
export type PathSet = { id: string; code: string; title: string; material_type: string; unit_id: string | null; unit_lesson: number | null };

/**
 * done: all four steps. current: this week's set. open: an earlier set with steps left (catch up).
 * before: an earlier set from before the student reached the rank, not started (optional).
 * soon: scheduled for a coming week. locked: not made or not scheduled yet.
 */
export type LessonStatus = "done" | "current" | "open" | "before" | "soon" | "locked";

export type PathLesson = {
  key: string;
  lesson: number; // within the unit, from 1
  number: number; // within the rank, from 1
  set: PathSet | null;
  week: string | null; // Monday of the week it is (or was) scheduled
  status: LessonStatus;
  steps: Record<StepKey, boolean>;
  doneCount: number;
};

export type PathUnit = PathUnitInfo & {
  index: number; // 0-based, for colours
  items: PathLesson[];
  done: number;
  state: "done" | "current" | "behind" | "ahead"; // behind: before the current unit, with lessons left
  extra?: boolean; // weekly sets that are not in any unit
};

export type Progress = {
  prepDone: Set<string>;
  practiced: Set<string>;
  attended: Set<string>;
  cards: Map<string, { total: number; reviewed: number }>;
};

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function stepsOf(set: PathSet | null, p: Progress) {
  const id = set?.id ?? "";
  const c = p.cards.get(id);
  const steps: Record<StepKey, boolean> = {
    prep: !!set && p.prepDone.has(id),
    practice: !!set && p.practiced.has(id),
    lesson: !!set && p.attended.has(id),
    review: !!c && c.total > 0 && c.reviewed >= c.total,
  };
  return { steps, doneCount: STEP_KEYS.filter((k) => steps[k]).length };
}

function statusOf(set: PathSet | null, week: string | null, doneCount: number, currentWeek: string, joinedWeek: string): LessonStatus {
  if (!set) return "locked";
  if (week === currentWeek) return "current";
  if (doneCount === 4) return "done";
  if (!week) return "locked";
  if (week > currentWeek) return "soon";
  return week < joinedWeek && doneCount === 0 ? "before" : "open";
}

export function buildPath(input: {
  units: PathUnitInfo[];
  sets: PathSet[]; // published sets of the rank
  weekOf: Map<string, string>; // set id -> week it is scheduled
  currentWeek: string;
  joinedWeek: string; // the week the student reached this rank
  progress: Progress;
}): PathUnit[] {
  const bySlot = new Map(input.sets.filter((s) => s.unit_id).map((s) => [`${s.unit_id}:${s.unit_lesson}`, s]));
  const lesson = (set: PathSet | null, key: string, n: number, number: number): PathLesson => {
    const week = set ? (input.weekOf.get(set.id) ?? null) : null;
    const { steps, doneCount } = stepsOf(set, input.progress);
    return { key, lesson: n, number, set, week, steps, doneCount, status: statusOf(set, week, doneCount, input.currentWeek, input.joinedWeek) };
  };

  let number = 0;
  const units: PathUnit[] = [...input.units]
    .sort((a, b) => a.position - b.position)
    .map((u, index) => {
      const items = Array.from({ length: u.lessons }, (_, i) => lesson(bySlot.get(`${u.id}:${i + 1}`) ?? null, `${u.id}:${i + 1}`, i + 1, ++number));
      return { ...u, index, items, done: items.filter((x) => x.status === "done").length, state: "ahead" as const };
    });

  // Weekly sets outside every unit, from the student's time at this rank, so this week's set is never missing.
  const extras = input.sets
    .filter((s) => !s.unit_id && input.weekOf.has(s.id) && input.weekOf.get(s.id)! >= input.joinedWeek)
    .sort((a, b) => input.weekOf.get(a.id)!.localeCompare(input.weekOf.get(b.id)!));
  if (extras.length) {
    const items = extras.map((s, i) => lesson(s, s.id, i + 1, ++number));
    units.push({
      id: "extra",
      position: units.length + 1,
      title: "More sets",
      goal: "Weekly sets outside the main path.",
      focus: [],
      lessons: items.length,
      index: units.length,
      items,
      done: items.filter((x) => x.status === "done").length,
      state: "ahead",
      extra: true,
    });
  }

  // The current unit holds this week's lesson; without one, it is the first unit not finished.
  const withCurrent = units.findIndex((u) => u.items.some((x) => x.status === "current"));
  const firstOpen = units.findIndex((u) => u.done < u.items.length);
  const at = withCurrent >= 0 ? withCurrent : firstOpen;
  for (const [i, u] of units.entries()) {
    u.state = u.items.length > 0 && u.done === u.items.length ? "done" : i === at ? "current" : i < at ? "behind" : "ahead";
  }
  return units;
}

/** This week's lesson, if there is one. */
export const currentLesson = (units: PathUnit[]) => units.flatMap((u) => u.items).find((x) => x.status === "current") ?? null;

/** The first step of a lesson that is not done yet, if any. */
export function nextMissing(x: PathLesson): StepKey | null {
  return STEP_KEYS.find((k) => !x.steps[k]) ?? null;
}
