import "server-only";
import type { Session } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import { currentPlace, lessonOpen, type PlaceProgress } from "@/lib/journey";
import type { Exercise } from "@/lib/lesson/build";
import { shortFirst, waitingOf } from "@/lib/lesson/mix";
import { lessonOrder, practiceIndex, practiceOf } from "@/lib/lesson/order";
import { explainedAt } from "@/lib/lesson/explain";
import { grammarOf, hiddenFrom } from "@/lib/lesson/grammar";
import { aimsOf, buildPlaceLesson, type PlaceData, standardSeen } from "@/lib/lesson/place";
import { buildPracticeLesson } from "@/lib/lesson/practice";
import { inSetShape, taughtBy } from "@/lib/lesson/rules";
import { buildSetLesson, sentenceOf } from "@/lib/lesson/set";
import type { Memory } from "@/lib/memory";
import { entriesIn } from "@/lib/glossary";
import { glossaryOf, notTaughtYet } from "@/lib/syllabus/gloss";
import { knownFrom } from "@/lib/lesson/script";
import { rankContent, type RankItem, rankItems, type RankPlace, type SyllabusPlace, syllabusPlaces } from "./syllabus";
import { allRows, must } from "./rows";
import { sentenceCounts } from "./sentences";
import { belowRank } from "./taught";
import type { ScriptGateData } from "@/components/play/script";

/** Every syllabus place of a rank (or of several) with the student's finished lessons there (another student's, for
 * an admin). */
export async function loadPlaceProgress(s: Session, rank: string | readonly string[], studentId = s.userId): Promise<PlaceProgress[]> {
  const ranks = typeof rank === "string" ? [rank] : [...rank];
  const [places, { data: runs }] = await Promise.all([
    syllabusPlaces(s),
    // (every run counts, and there can be more than one answer holds: ten lessons a place, and those played again)
    allRows<{ place_id: string; lesson: number }>((from, to) =>
      s.supabase.from("place_runs").select("place_id, lesson").eq("student_id", studentId).not("finished_at", "is", null).order("id").range(from, to),
    ),
  ]);
  return places.filter((p) => ranks.includes(p.rank)).map((p) => ({
    id: p.id,
    rank: p.rank,
    seq: p.seq,
    town: p.town.number,
    number: p.number,
    name: p.name,
    hasContent: p.hasContent,
    practice: p.practice,
    fresh: p.fresh,
    done: [...new Set((runs ?? []).filter((r) => r.place_id === p.id).map((r) => r.lesson))],
  }));
}

/** How many places back a lesson draws review sentences from. */
const LOOK_BACK = 8;
/** And how many places before those (two towns) lend the wrong replies of a scene's questions. */
const OTHER_SCENES = 18;
/** Beyond those, the places of the words and grammar that wait most to be met again: from how many words, and how many places. */
const BACK_WORDS = 8;
const BACK_PLACES = 4;

/** How far a student is, as a lesson is built for them: how often they met each item of the rank, how well they hold it,
 * and how many times they finished each lesson of the place (by its number). */
export type LessonState = {
  seen: ReadonlyMap<string, number>;
  memory: ReadonlyMap<string, Pick<Memory, "due_at" | "last_review_at" | "last_grade">>;
  plays: ReadonlyMap<number, number>;
  missed?: ReadonlySet<string>; // the items they got wrong lately and have not put right
  asked?: ReadonlyMap<string, number>; // how often each sentence was asked of them, by its text
};

type Course = { rank: string; content: readonly RankPlace[]; below: ReadonlySet<string>; items: readonly RankItem[] };
const loadCourse = async (s: Session, rank: string): Promise<Course> => {
  const [content, below, items] = await Promise.all([rankContent(s, rank), belowRank(s, rank), rankItems(s, rank)]);
  return { rank, content, below, items };
};

async function lessonState(s: Session, rank: string, placeId: string, studentId: string): Promise<LessonState> {
  const [{ data: seen }, { data: memory }, { data: runs }, asked] = await Promise.all([
    must(s.supabase.from("item_exposures").select("code, seen").eq("student_id", studentId).eq("rank", rank)),
    must(s.supabase.from("item_memory").select("code, due_at, last_review_at, last_grade, missed_right").eq("student_id", studentId).eq("rank", rank)),
    allRows<{ lesson: number }>((from, to) =>
      s.supabase.from("place_runs").select("lesson").eq("student_id", studentId).eq("place_id", placeId).not("finished_at", "is", null).order("id").range(from, to),
    ),
    sentenceCounts(s, rank, studentId),
  ]);
  const plays = new Map<number, number>();
  for (const r of runs ?? []) plays.set(r.lesson, (plays.get(r.lesson) ?? 0) + 1);
  return { seen: new Map((seen ?? []).map((x) => [x.code, x.seen])), memory: new Map(((memory ?? []) as Memory[]).map((m) => [m.code, m])), plays, asked, missed: new Set(((memory ?? []) as Memory[]).filter((m) => typeof m.missed_right === "number").map((m) => m.code)) };
}

/** One lesson of a place as a student in this state gets it, or null if there is none. The one way a lesson is made: the
 * lesson a student plays and the admins' check of it (server/admin-pages.ts) both come from here. `shared` says which
 * exercises every student gets (lib/lesson/place.ts).
 * `sample`: another run of the dice for the same student (the admins' "another sample"). */
export function lessonFor(course: Course, seq: number, lesson: number, state: LessonState, sample = 0) {
  const here = course.content.find((p) => p.seq === seq);
  if (!here) return null;
  const { content, items } = course;
  const hereContent = here.content;
  const practice = practiceOf(hereContent.practice);
  const index = practiceIndex(lesson);
  if (index > practice) return null;
  const before = new Set([...course.below, ...items.filter((x) => x.seq !== null && x.seq < seq).map((x) => x.code)]);
  const earlier = content.filter((p) => p.seq < seq && p.seq >= seq - LOOK_BACK);
  // The words and grammar met at places before this one that wait most to be met again, and the places that teach them.
  const seqOf = new Map(items.map((i) => [i.code, i.seq]));
  const met = [...state.seen].filter(([code, n]) => n > 0 && /^[VG]/.test(code) && (seqOf.get(code) ?? Infinity) < seq).map(([code]) => code);
  const waiting = shortFirst(waitingOf(met, state.memory, new Date()), state.seen, aimsOf(content));
  const far = [...waiting].filter(([c]) => seqOf.get(c)! < seq - LOOK_BACK).sort((a, b) => b[1] - a[1]);
  const farSeqs = [...new Set(far.slice(0, BACK_WORDS).map(([c]) => seqOf.get(c)!))].slice(0, BACK_PLACES);
  const back = content.filter((p) => farSeqs.includes(p.seq));
  const plays = state.plays.get(lesson) ?? 0;
  // The first time, everyone gets the same lesson but for its review, which alone takes the sample's dice.
  const firstTime = plays === 0;
  const seed = plays + 1 + (firstTime ? 0 : sample);
  const set = inSetShape(course.rank, here.townNumber, hereContent.practice);
  // (what it explains names no word of its own that comes in a later lesson)
  const labels = content.filter((p) => p.seq < seq).flatMap((p) => (p.content.words ?? []).map((w) => w.label));
  const hereExplained = set ? explainedAt(hereContent, lesson, labels) : hereContent;
  const mine: PlaceData = { seq, content: hereExplained };
  const built = set
    ? buildSetLesson({ place: mine, earlier, back, before, seen: state.seen, waiting, asked: state.asked, missed: state.missed, lesson, firstTime, seed, sample })
    : index
    ? buildPracticeLesson({ place: mine, earlier, back, before, seen: state.seen, waiting, index, practice, firstTime, seed, sample })
    : buildPlaceLesson({
        place: mine,
        earlier,
        far: content.filter((p) => p.seq < seq - LOOK_BACK && p.seq >= seq - LOOK_BACK - OTHER_SCENES),
        before,
        seen: new Map(state.seen),
        lesson: lesson as 1 | 2 | 3,
        firstTime,
        seed,
        sample,
        back: { places: back, waiting },
      });
  // Words to tap for an explanation: this place's and the recent places' words.
  // (a word's card leaves off forms whose grammar is not taught by this lesson: 高くないです before G32)
  const grammar = new Set([...before, ...hereContent.grammar.filter((g) => taughtBy(g.lesson, lesson)).map((g) => g.code)]);
  // (nor does it name words taught later on, unless the student has met them: 着る on コート, some places before it)
  const later = notTaughtYet(content, (w, at) => at < seq || (at === seq && taughtBy(w.lesson, lesson)) || !!state.seen.get(w.code));
  const glossary = glossaryOf([...back, ...earlier, mine], course.rank, new Map(state.seen), grammar, later);
  const gate = scriptGate(earlier, mine, lesson, glossary);
  const talks = { call: hereContent.call, meet: hereContent.meet };
  // The grammar of each question's sentence, for those who want to read it; elsewhere a tip in the lesson explains it.
  const fresh = new Set(hereContent.grammar.filter((g) => (firstTime || set) && g.lesson === lesson).map((g) => g.code));
  const unmet = content.flatMap((p) => (p.content.words ?? []).filter((w) => p.seq > seq || (p.seq === seq && !taughtBy(w.lesson, lesson))));
  // (nor do its points have, in their names and examples, a word of this lesson whose card comes after they can first be opened)
  const pointsOf = (own: typeof hereContent, hidden?: ReturnType<typeof hiddenFrom<(typeof hereContent.words)[number]>>) => grammarOf(built.exercises, [...content.filter((p) => p.seq < seq).map((p) => p.content), own], grammar, fresh, unmet, hidden);
  const hidden = set ? hiddenFrom(built.exercises, pointsOf(hereExplained), hereContent.words) : undefined;
  const points = hidden && pointsOf(explainedAt(hereContent, lesson, labels, hidden), hidden);
  const sentences = sentencesOf(built.exercises, content.filter((p) => p.seq <= seq).map((p) => p.content));
  return { plays, points, sentences, glossary: entriesIn([built.exercises, talks, points?.notes], glossary), words: glossary, gate, ...talks, ...built };
}

/** One lesson of a place, built for this student (what they have met so far), or null if it has no content. */
export async function loadPlaceLesson(s: Session, placeId: string, lesson: number) {
  const place = (await syllabusPlaces(s)).find((p) => p.id === placeId);
  if (!place) return null;
  // (the content is the copy the server keeps: it is read, never changed)
  const [course, state] = await Promise.all([loadCourse(s, place.rank), lessonState(s, place.rank, placeId, s.userId)]);
  const built = lessonFor(course, place.seq, lesson, state);
  return built && { place, ...built };
}

/** Whose lessons the admins look at: a student's (each as it opens for them now), or a newcomer's, who comes to the place
 * after playing everything before it (as far as anyone is taken to be: standardSeen): the first time through, which is the same for everyone but for its review
 * (`sample`: another one); or, with `again`, the same newcomer's lessons once each has been finished: played a second
 * time. Neither looks at anyone's record, so both can be seen at any time. */
export type Viewer = { student: string } | { newcomer: true; sample: number; again?: boolean };

/** What an admin asks to see, from an address (?as=): the first time through, or played again. */
export const newcomerOf = (as: string | undefined, sample = 0): Extract<Viewer, { newcomer: true }> | null =>
  as === "new" ? { newcomer: true, sample } : as === "again" ? { newcomer: true, sample, again: true } : null;

/** Every lesson of a place, by its number, for the admins' check. */
export async function loadPlaceLessons(s: Session, place: SyllabusPlace, viewer: Viewer) {
  const course = await loadCourse(s, place.rank);
  const order = lessonOrder(place.practice);
  type Built = NonNullable<ReturnType<typeof lessonFor>>;
  const out = new Map<number, Built>();
  if ("student" in viewer) {
    const state = await lessonState(s, place.rank, place.id, viewer.student);
    for (const lesson of order) {
      const built = lessonFor(course, place.seq, lesson, state);
      if (built) out.set(lesson, built);
    }
    return out;
  }
  const seen = standardSeen(course.content.filter((p) => p.seq < place.seq), place.seq);
  const asked = new Map<string, number>();
  for (const lesson of order) {
    const built = lessonFor(course, place.seq, lesson, { seen, memory: new Map(), plays: new Map(), asked }, viewer.sample);
    if (!built) continue;
    out.set(lesson, built);
    count(seen, built.items);
    count(asked, built.sentences);
  }
  if (!viewer.again) return out;
  const plays = new Map(order.map((lesson) => [lesson, 1]));
  for (const lesson of [...out.keys()]) out.set(lesson, lessonFor(course, place.seq, lesson, { seen, memory: new Map(), plays, asked }, viewer.sample)!);
  return out;
}

/** One lesson as an admin tries it, the first time or again, whatever their own record says (nothing of it is saved). */
export async function loadTrialLesson(s: Session, placeId: string, lesson: number, viewer: Extract<Viewer, { newcomer: true }>) {
  const place = (await syllabusPlaces(s)).find((p) => p.id === placeId);
  const built = place && (await loadPlaceLessons(s, place, viewer)).get(lesson);
  return built ? { place, ...built } : null;
}

/** The course's sentences a lesson asks, as often as it does: those said aloud too. */
export function sentencesOf(exercises: readonly Exercise[], places: readonly { sentences?: readonly { ja: string }[] }[]): string[] {
  const known = new Set(places.flatMap((p) => (p.sentences ?? []).map((s) => s.ja)));
  return exercises.flatMap((x) => (x.kind === "say" ? x.items.map((i) => i.text) : [sentenceOf(x) ?? ""])).filter((ja) => known.has(ja));
}

const count = (seen: Map<string, number>, items: readonly string[]) => {
  for (const code of items) seen.set(code, (seen.get(code) ?? 0) + 1);
};

/** Kappa's Pond: kana not learned yet by this lesson are shown in romaji (null in later towns: every kana is known). */
export function scriptGate(earlier: PlaceData[], here: PlaceData, lesson: number, glossary: { label: string; reading?: string }[]): ScriptGateData | null {
  const kana = here.content.kana;
  if (!kana?.length) return null;
  const known = [...earlier.flatMap((p) => p.content.kana ?? []), ...kana.filter((k) => k.lesson <= lesson)];
  const k = knownFrom(known.map((x) => ({ label: x.label, script: x.script, rule: x.rule })));
  return {
    chars: [...k.chars],
    rules: [...k.rules],
    readings: [...earlier, here].flatMap((p) => Object.entries(p.content.readings ?? {})),
    words: glossary.map((e) => [e.label, e.reading || e.label] as [string, string]),
  };
}

/** Whether the student may play this lesson of a place now: an admin always; a student once it is unlocked (every
 * place before it finished, and the lessons before it in the place). Replays of finished lessons stay open. */
export async function mayPlayPlace(s: Session, placeId: string, lesson: number): Promise<boolean> {
  if (isAdmin(s.roles)) return true;
  const row = (await syllabusPlaces(s)).find((p) => p.id === placeId);
  if (!row) return false;
  const progress = await loadPlaceProgress(s, row.rank);
  const place = progress.find((p) => p.id === placeId);
  if (!place) return false;
  return lessonOpen(place, currentPlace(progress), lesson);
}
