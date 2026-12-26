import { notFound, redirect } from "next/navigation";
import { ScreenCode } from "@/components/lesson-code";
import { Player } from "@/components/play/player";
import { requireSession } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import { lessonCode, placeCode } from "@/lib/lesson/code";
import { lessonOrder, MAX_PRACTICE, squaresOf } from "@/lib/lesson/order";
import { loadPlaceLesson, loadTrialLesson, mayPlayPlace, newcomerOf } from "@/lib/server/places";
import type { SyllabusPlace } from "@/lib/server/syllabus";
import { finishPlaceLesson, finishTrial } from "./actions";

/** The lesson's short name over it, for an admin. */
const Coded = ({ place: p, lesson, children }: { place: SyllabusPlace; lesson: number; children: React.ReactNode }) => (
  <>
    <ScreenCode code={lessonCode(placeCode(p.rank, p.town.number, p.number), lesson, p.practice)} />
    {children}
  </>
);

/** One lesson of a syllabus place, played full screen (docs/教材の構成.md). */
export default async function PlaceLessonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lesson?: string; as?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  // (1 to 3, and from 4 the lessons of practice alone: lib/lesson/order.ts)
  const lesson = lessonOrder(MAX_PRACTICE).includes(Number(sp.lesson)) ? Number(sp.lesson) : 1;
  const s = await requireSession();
  // An admin's trial (?as=new, ?as=again): the lesson as it is the first time, or played again. Nothing is saved.
  const trial = isAdmin(s.roles) ? newcomerOf(sp.as) : null;
  if (trial) {
    const tried = await loadTrialLesson(s, id, lesson, trial);
    if (!tried?.exercises.length) notFound();
    return (
      <Coded place={tried.place} lesson={lesson}>
        <Player
          exercises={tried.exercises}
          finish={finishTrial}
          exitHref={`/admin/content/${id}${trial.again ? "?as=again" : ""}`}
          title="お試しはここまで（記録していません）"
          glossary={tried.glossary}
          gate={tried.gate}
          grammar={tried.points}
        />
      </Coded>
    );
  }
  // A student plays places in order: a lesson not unlocked yet sends them back to the map.
  const [may, loaded] = await Promise.all([mayPlayPlace(s, id, lesson), loadPlaceLesson(s, id, lesson)]);
  if (!may) redirect("/home");
  if (!loaded || !loaded.exercises.length) notFound();
  const finish = finishPlaceLesson.bind(null, id, lesson, loaded.place.rank, loaded.items, loaded.tested);
  const exit = loaded.place.town.map ? `/home?town=${loaded.place.town.map}` : "/home";
  // The first time a place with a phone call is done, its character calls right away (answer, or later from Practice).
  const ring = lesson === 3 && loaded.plays === 0 && loaded.call ? `/call/${id}?ring=1` : undefined;
  // The last lesson of a place ends it, and one that ends a square of its set says so.
  const ends = squaresOf(loaded.place.practice).some((x) => x.at(-1) === lesson);
  const title = loaded.plays > 0 || !ends ? "Lesson complete!" : lesson === 3 ? "Place complete!" : "Square complete!";
  const player = (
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
  );
  return isAdmin(s.roles) ? <Coded place={loaded.place} lesson={lesson}>{player}</Coded> : player;
}
