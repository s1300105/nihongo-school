/**
 * A student's path through their rank: units in order, each a few lessons (one set each, played in three short
 * parts) and a talk with the mascot at the end. Lessons go one after another at the student's pace; the talk
 * opens when a unit's lessons are done and does not hold the path up. Pure; the data comes from lib/server/path.
 */
import type { Part } from "@/lib/lesson/build";

export type PathUnitInfo = { id: string; position: number; title: string; goal: string; focus: string[]; lessons: number };
export type PathSet = { id: string; code: string; title: string; material_type: string; unit_id: string | null; unit_lesson: number | null };

/** done: all three parts played. current: the lesson to play next. open: later, but may be played now (the
 * demo opens everything). locked: later, or not made yet. */
export type LessonStatus = "done" | "current" | "open" | "locked";

export type PathLesson = {
  key: string;
  lesson: number; // within the unit, from 1
  number: number; // within the rank, from 1
  set: PathSet | null;
  status: LessonStatus;
  parts: number; // parts done, 0–3
  nextPart: Part; // the part to play next (for a done lesson: a replay of the story)
};

/** The talk at the end of a unit. locked: its lessons are not all done. ready: to have. done: had once. */
export type Talk = { state: "locked" | "ready" | "done" };

export type PathUnit = PathUnitInfo & {
  index: number; // 0-based, for colours
  items: PathLesson[];
  done: number;
  talk: Talk;
  state: "done" | "current" | "ahead";
};

export type Progress = {
  /** Parts finished, by set id. */
  parts: Map<string, Set<number>>;
  /** Units whose talk has been finished. */
  talks: Set<string>;
};

export function buildPath(input: { units: PathUnitInfo[]; sets: PathSet[]; progress: Progress; openAll?: boolean }): PathUnit[] {
  const bySlot = new Map(input.sets.filter((s) => s.unit_id).map((s) => [`${s.unit_id}:${s.unit_lesson}`, s]));
  let number = 0;
  let found = false; // the current lesson has been found
  const units: PathUnit[] = [...input.units]
    .sort((a, b) => a.position - b.position)
    .map((u, index) => {
      const items: PathLesson[] = Array.from({ length: u.lessons }, (_, i) => {
        const set = bySlot.get(`${u.id}:${i + 1}`) ?? null;
        const done = set ? (input.progress.parts.get(set.id) ?? new Set<number>()) : new Set<number>();
        const parts = [1, 2, 3].filter((p) => done.has(p)).length;
        const nextPart = (([1, 2, 3] as const).find((p) => !done.has(p)) ?? 3) as Part;
        let status: LessonStatus;
        if (set && parts === 3) status = "done";
        else if (set && !found) {
          status = "current";
          found = true;
        } else if (set && input.openAll) {
          status = "open";
        } else {
          status = "locked";
          if (!set) found = true; // a lesson not made yet holds the path here
        }
        return { key: `${u.id}:${i + 1}`, lesson: i + 1, number: ++number, set, status, parts, nextPart };
      });
      const done = items.filter((x) => x.status === "done").length;
      const allDone = items.length > 0 && done === items.length;
      const talk: Talk = { state: input.progress.talks.has(u.id) ? "done" : allDone || input.openAll ? "ready" : "locked" };
      return { ...u, index, items, done, talk, state: "ahead" as const };
    });
  const at = units.findIndex((u) => u.items.some((x) => x.status === "current"));
  for (const [i, u] of units.entries()) {
    const finished = u.items.length > 0 && u.done === u.items.length;
    u.state = finished ? "done" : i === at ? "current" : "ahead";
  }
  return units;
}

/** The lesson to play next, with its unit. */
export function nextLesson(units: PathUnit[]) {
  for (const u of units) for (const x of u.items) if (x.status === "current") return { lesson: x, unit: u };
  return null;
}

/** Talks that are open and not had yet, in path order. */
export const talksToHave = (units: PathUnit[]) => units.filter((u) => u.talk.state === "ready");
