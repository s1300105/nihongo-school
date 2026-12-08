import { BookOpen, Bot, GraduationCap, type LucideIcon, PenLine, Video } from "lucide-react";
import { SOURCE_LABEL, type Source } from "./sources";

/** Same icons as the week's steps on the home page, so a card shows which step it came from. */
export const SOURCE_ICON: Record<Source, LucideIcon> = { teacher: GraduationCap, prep: BookOpen, practice: Bot, lesson: Video, diary: PenLine };
export const SOURCE_TONE: Record<Source, string> = {
  teacher: "bg-brand-soft text-brand-strong ring-brand-muted",
  prep: "bg-sky-50 text-sky-700 ring-sky-200",
  practice: "bg-violet-50 text-violet-700 ring-violet-200",
  lesson: "bg-amber-50 text-amber-800 ring-amber-200",
  diary: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};
export const SOURCE_BAR: Record<Source, string> = { teacher: "bg-brand", prep: "bg-sky-500", practice: "bg-violet-500", lesson: "bg-amber-400", diary: "bg-emerald-500" };

export function SourceChip({ source, detail }: { source: Source; detail?: string }) {
  const Icon = SOURCE_ICON[source];
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${SOURCE_TONE[source]}`}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">
        {SOURCE_LABEL[source]}
        {detail ? ` · ${detail}` : ""}
      </span>
    </span>
  );
}
