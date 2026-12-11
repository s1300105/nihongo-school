import { notFound } from "next/navigation";
import { Player } from "@/components/play/player";
import { requireSession } from "@/lib/auth";
import { buildLesson, PARTS, type Part } from "@/lib/lesson/build";
import { loadLessonSource } from "@/lib/server/lesson";
import { finishLesson } from "./actions";

/** One part of a lesson, played full screen. A part played before is asked without introductions. */
export default async function LessonPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ part?: string }> }) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const s = await requireSession();
  const loaded = await loadLessonSource(s, code);
  if (!loaded) notFound();
  const part = (PARTS.includes(Number(sp.part) as Part) ? Number(sp.part) : 1) as Part;
  const { count } = await s.supabase
    .from("lesson_runs")
    .select("id", { count: "exact", head: true })
    .eq("student_id", s.userId)
    .eq("set_id", loaded.set.id)
    .eq("part", part)
    .not("finished_at", "is", null);
  const plays = count ?? 0;
  const exercises = buildLesson(loaded.source, part, { firstTime: plays === 0, seed: plays + 1 });
  const finish = finishLesson.bind(null, loaded.set.id, part);
  return <Player exercises={exercises} finish={finish} exitHref="/home" title={part === 3 && plays === 0 ? "Lesson complete!" : "Part complete!"} />;
}
