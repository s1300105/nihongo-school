/** Where a review card comes from: the step of the week (or the diary) that made it. */
export type Source = "teacher" | "prep" | "practice" | "lesson" | "diary";

export const SOURCES: Source[] = ["teacher", "prep", "practice", "lesson", "diary"];

export const SOURCE_LABEL: Record<Source, string> = {
  teacher: "Teacher's pick",
  prep: "Prepare",
  practice: "AI practice",
  lesson: "Lesson",
  diary: "Diary",
};

/**
 * A card the teacher picked (or wrote) is the teacher's; otherwise expressions and listening come from
 * a set's preparation, and mistakes from where they were made.
 */
export function sourceOf(kind: string, mistakeSource: string | null | undefined, picked = false): Source {
  if (picked || kind === "note") return "teacher";
  if (kind !== "mistake") return "prep";
  return mistakeSource === "practice" ? "practice" : mistakeSource === "diary" ? "diary" : "lesson";
}
