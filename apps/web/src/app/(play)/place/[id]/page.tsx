import { notFound, redirect } from "next/navigation";
import { Player } from "@/components/play/player";
import { requireSession } from "@/lib/auth";
import { lessonOrder, MAX_PRACTICE } from "@/lib/lesson/order";
import { loadPlaceLesson, mayPlayPlace } from "@/lib/server/places";
import { finishPlaceLesson } from "./actions";

/** One lesson of a syllabus place, played full screen (docs/教材の構成.md). */
export default async function PlaceLessonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lesson?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  // (1 to 3, and from 4 the lessons of practice alone: lib/lesson/order.ts)
  const lesson = lessonOrder(MAX_PRACTICE).includes(Number(sp.lesson)) ? Number(sp.lesson) : 1;
  const s = await requireSession();
  // A student plays places in order: a lesson not unlocked yet sends them back to the map.
  if (!(await mayPlayPlace(s, id, lesson))) redirect("/home");
  const loaded = await loadPlaceLesson(s, id, lesson);
  if (!loaded || !loaded.exercises.length) notFound();
  const finish = finishPlaceLesson.bind(null, id, lesson, loaded.place.rank, loaded.items, loaded.tested);
  const exit = loaded.place.syllabus_towns.map ? `/home?town=${loaded.place.syllabus_towns.map}` : "/home";
  // The first time a place with a phone call is done, its character calls right away (answer, or later from Practice).
  const ring = lesson === 3 && loaded.plays === 0 && loaded.call ? `/call/${id}?ring=1` : undefined;
  return (
    <Player
      exercises={loaded.exercises}
      finish={finish}
      exitHref={exit}
      doneHref={ring}
      title={lesson === 3 && loaded.plays === 0 ? "Place complete!" : "Lesson complete!"}
      glossary={loaded.glossary}
      gate={loaded.gate}
    />
  );
}
