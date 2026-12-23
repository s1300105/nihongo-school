import { notFound, redirect } from "next/navigation";
import { Player } from "@/components/play/player";
import { requireSession } from "@/lib/auth";
import { lessonOrder, MAX_PRACTICE, squaresOf } from "@/lib/lesson/order";
import { loadPlaceLesson, mayPlayPlace } from "@/lib/server/places";
import { finishPlaceLesson } from "./actions";

/** One lesson of a syllabus place, played full screen (docs/教材の構成.md). */
export default async function PlaceLessonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lesson?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  // (1 to 3, and from 4 the lessons of practice alone: lib/lesson/order.ts)
  const lesson = lessonOrder(MAX_PRACTICE).includes(Number(sp.lesson)) ? Number(sp.lesson) : 1;
  const s = await requireSession();
  // A student plays places in order: a lesson not unlocked yet sends them back to the map.
  const [may, loaded] = await Promise.all([mayPlayPlace(s, id, lesson), loadPlaceLesson(s, id, lesson)]);
  if (!may) redirect("/home");
  if (!loaded || !loaded.exercises.length) notFound();
  const finish = finishPlaceLesson.bind(null, id, lesson, loaded.place.rank, loaded.items, loaded.tested);
  const exit = loaded.place.town.map ? `/home?town=${loaded.place.town.map}` : "/home";
  // The first time a place with a phone call is done, its character calls right away (answer, or later from Practice).
  const ring = lesson === 3 && loaded.plays === 0 && loaded.call ? `/call/${id}?ring=1` : undefined;
  // The last lesson of a place ends it, and one that ends a square of its set says how far along the set is.
  const squares = squaresOf(loaded.place.practice);
  const square = squares.findIndex((x) => x.at(-1) === lesson);
  const title = loaded.plays > 0 || square < 0 ? "Lesson complete!" : lesson === 3 ? "Place complete!" : `Square ${square + 1} of ${squares.length} complete!`;
  return (
    <Player
      exercises={loaded.exercises}
      finish={finish}
      exitHref={exit}
      doneHref={ring}
      title={title}
      glossary={loaded.glossary}
      gate={loaded.gate}
    />
  );
}
