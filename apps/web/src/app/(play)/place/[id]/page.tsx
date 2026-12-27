import { notFound, redirect } from "next/navigation";
import { ScreenCode } from "@/components/lesson-code";
import { Player } from "@/components/play/player";
import { requireSession } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import { lessonOrder, MAX_PRACTICE, squaresOf } from "@/lib/lesson/order";
import { adminCode } from "@/lib/server/admin-code";
import { loadPlaceLesson, loadTrialLesson, mayPlayPlace, newcomerOf } from "@/lib/server/places";
import { finishPlaceLesson, finishTrial } from "./actions";

/** One lesson of a syllabus place, played full screen (docs/教材の構成.md). */
export default async function PlaceLessonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lesson?: string; as?: string; seed?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  // (1 to 3, and from 4 the lessons of practice alone: lib/lesson/order.ts)
  const lesson = lessonOrder(MAX_PRACTICE).includes(Number(sp.lesson)) ? Number(sp.lesson) : 1;
  const s = await requireSession();
  // An admin's trial (?as=new, ?as=again): the lesson as it is the first time, or played again. Nothing is saved.
  // (?seed=: the sample looked at on the page it was opened from, and gone back to)
  const seed = Math.max(1, Math.floor(Number(sp.seed) || 1));
  const trial = isAdmin(s.roles) ? newcomerOf(sp.as, seed - 1) : null;
  if (trial) {
    const tried = await loadTrialLesson(s, id, lesson, trial);
    if (!tried?.exercises.length) notFound();
    return (
      <>
        <ScreenCode code={adminCode(s, tried.place, lesson)} />
        <Player
          exercises={tried.exercises}
          finish={finishTrial}
          exitHref={`/admin/content/${id}?as=${trial.again ? "again" : "new"}${seed > 1 ? `&seed=${seed}` : ""}`}
          title="お試しはここまで（記録していません）"
          glossary={tried.glossary}
          gate={tried.gate}
          grammar={tried.points}
        />
      </>
    );
  }
  // A student plays places in order: a lesson not unlocked yet sends them back to the map.
  const [may, loaded] = await Promise.all([mayPlayPlace(s, id, lesson), loadPlaceLesson(s, id, lesson)]);
  if (!may) redirect("/home");
  if (!loaded || !loaded.exercises.length) notFound();
  const finish = finishPlaceLesson.bind(null, id, lesson, loaded.place.rank, loaded.items, loaded.tested, loaded.sentences);
  const exit = loaded.place.town.map ? `/home?town=${loaded.place.town.map}` : "/home";
  // The first time a place with a phone call is done, its character calls right away (answer, or later from Practice).
  const ring = lesson === 3 && loaded.plays === 0 && loaded.call ? `/call/${id}?ring=1` : undefined;
  // The last lesson of a place ends it, and one that ends another of its squares says so.
  const ends = squaresOf(loaded.place.practice).some((x) => x.at(-1) === lesson);
  const title = loaded.plays > 0 || !ends ? "Lesson complete!" : lesson === 3 ? "Place complete!" : "Square complete!";
  return (
    <>
      <ScreenCode code={adminCode(s, loaded.place, lesson)} />
      <Player
        exercises={loaded.exercises}
        finish={finish}
        exitHref={exit}
        doneHref={ring}
        title={title}
        glossary={loaded.glossary}
        gate={loaded.gate}
        play={`${s.userId}:place:${id}:${lesson}`}
        grammar={loaded.points}
      />
    </>
  );
}
