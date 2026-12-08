/** Where a review card comes from: the step of the week (or the diary) that made it. */
export type Source = "prep" | "practice" | "lesson" | "diary";

export const SOURCES: Source[] = ["prep", "practice", "lesson", "diary"];

export const SOURCE_LABEL: Record<Source, string> = {
  prep: "Prepare",
  practice: "AI practice",
  lesson: "Lesson",
  diary: "Diary",
};

/** Expressions and listening come from a set's preparation; mistakes from where they were made. */
export function sourceOf(kind: string, mistakeSource: string | null | undefined): Source {
  if (kind !== "mistake") return "prep";
  return mistakeSource === "practice" ? "practice" : mistakeSource === "diary" ? "diary" : "lesson";
}
