import "server-only";
import type { Session } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import { currentPlace, placeStops, type PlaceProgress } from "@/lib/journey";
import { waitingOf } from "@/lib/lesson/mix";
import { practiceIndex, practiceOf } from "@/lib/lesson/order";
import { buildPlaceLesson, type PlaceData } from "@/lib/lesson/place";
import { buildPracticeLesson } from "@/lib/lesson/practice";
import type { Memory } from "@/lib/memory";
import type { BuiltPlace, BuiltSentence } from "@/lib/syllabus/content";
import { pickRank, readableSentences } from "@/lib/lesson/review";
import { entriesIn } from "@/lib/glossary";
import { glossaryOf } from "@/lib/syllabus/gloss";
import { knownFrom } from "@/lib/lesson/script";
import { allContent, rankItems, syllabusPlaces } from "./syllabus";
import { allRows } from "./rows";
import { belowRank, taughtBefore } from "./taught";
import type { ScriptGateData } from "@/components/play/script";

type PlaceRow = { id: string; seq: number; number: number; scene_en: string; rank: string; syllabus_towns: { number: number; map: string | null } };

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
    done: [...new Set((runs ?? []).filter((r) => r.place_id === p.id).map((r) => r.lesson))],
  }));
}

/** How many places back a lesson draws review sentences from. */
const LOOK_BACK = 8;
/** Beyond those, the places of the words that wait most to be met again: from how many words, and how many places. */
const BACK_WORDS = 8;
const BACK_PLACES = 4;

// (an embedded one-to-one row comes as an object, or as a list of one)
type Embedded = { content: BuiltPlace } | { content: BuiltPlace }[] | null;
const placeData = (rows: unknown): PlaceData[] =>
  ((rows ?? []) as { seq: number; syllabus_content: Embedded }[]).flatMap((p) => {
    const c = Array.isArray(p.syllabus_content) ? p.syllabus_content[0] : p.syllabus_content;
    return c?.content ? [{ seq: p.seq, content: c.content }] : [];
  });

/** One lesson of a place, built for this student (what they have met so far), or null if it has no content. */
export async function loadPlaceLesson(s: Session, placeId: string, lesson: number) {
  const { data: row } = await s.supabase
    .from("syllabus_places")
    .select("id, seq, number, scene_en, rank, syllabus_towns(number, map)")
    .eq("id", placeId)
    .maybeSingle();
  const place = row as unknown as PlaceRow | null;
  if (!place) return null;
  const [{ data: here }, { data: recent }, before, { data: seen }, { count }, { data: memory }, items] = await Promise.all([
    s.supabase.from("syllabus_content").select("content").eq("place_id", placeId).maybeSingle(),
    s.supabase
      .from("syllabus_places")
      .select("seq, syllabus_content(content)")
      .eq("rank", place.rank)
      .lt("seq", place.seq)
      .gte("seq", place.seq - LOOK_BACK),
    taughtBefore(s, place.rank, place.seq),
    s.supabase.from("item_exposures").select("code, seen").eq("student_id", s.userId).eq("rank", place.rank),
    s.supabase
      .from("place_runs")
      .select("id", { count: "exact", head: true })
      .eq("student_id", s.userId)
      .eq("place_id", placeId)
      .eq("lesson", lesson)
      .not("finished_at", "is", null),
    s.supabase.from("item_memory").select("code, due_at, last_review_at, last_grade").eq("student_id", s.userId).eq("rank", place.rank),
    rankItems(s, place.rank),
  ]);
  if (!here) return null;
  const hereContent = here.content as BuiltPlace;
  const practice = practiceOf(hereContent.practice);
  const index = practiceIndex(lesson);
  if (index > practice) return null;
  const earlier = placeData(recent);
  // The words met at places before this one that wait most to be met again, and the places that teach them.
  const seqOf = new Map(items.map((i) => [i.code, i.seq]));
  const met = (seen ?? []).filter((x) => x.seen > 0 && x.code.startsWith("V") && (seqOf.get(x.code) ?? Infinity) < place.seq).map((x) => x.code as string);
  const waiting = waitingOf(met, new Map(((memory ?? []) as Memory[]).map((m) => [m.code, m])), new Date());
  const far = [...waiting].filter(([c]) => seqOf.get(c)! < place.seq - LOOK_BACK).sort((a, b) => b[1] - a[1]);
  const farSeqs = [...new Set(far.slice(0, BACK_WORDS).map(([c]) => seqOf.get(c)!))].slice(0, BACK_PLACES);
  const back = farSeqs.length
    ? placeData((await s.supabase.from("syllabus_places").select("seq, syllabus_content(content)").eq("rank", place.rank).in("seq", farSeqs)).data)
    : [];
  const plays = count ?? 0;
  const mine: PlaceData = { seq: place.seq, content: hereContent };
  const built = index
    ? buildPracticeLesson({ place: mine, earlier: [...back, ...earlier], before, waiting, index, practice, seed: plays + 1 })
    : buildPlaceLesson({
        place: mine,
        earlier,
        before,
        seen: new Map((seen ?? []).map((x) => [x.code, x.seen])),
        lesson: lesson as 1 | 2 | 3,
        firstTime: plays === 0,
        seed: plays + 1,
        back: { places: back, waiting },
      });
  // Words to tap for an explanation: this place's and the recent places' words.
  const seenMap = new Map((seen ?? []).map((x) => [x.code, x.seen]));
  // (a word's card leaves off forms whose grammar is not taught by this lesson: 高くないです before G32)
  const grammar = new Set([...before, ...hereContent.grammar.filter((g) => g.lesson <= lesson).map((g) => g.code)]);
  const glossary = glossaryOf([...back, ...earlier, mine], place.rank, seenMap, grammar);
  const gate = scriptGate(earlier, mine, lesson, glossary);
  const talks = { call: hereContent.call, meet: hereContent.meet };
  return { place, plays, glossary: entriesIn([built.exercises, talks], glossary), gate, ...talks, ...built };
}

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

/** The words a student has met in place lessons, for speed review: from the rank with the most of them due (pickRank),
 * with the sentences they can read (to ask the words in). */
export async function loadMetWords(s: Session): Promise<{ rank: string; words: BuiltPlace["words"]; sentences: BuiltSentence[] } | null> {
  const [content, { data: seen }, { data: memory }] = await Promise.all([
    allContent(s),
    allRows((from, to) => s.supabase.from("item_exposures").select("rank, code").eq("student_id", s.userId).gt("seen", 0).order("rank").order("code").range(from, to)),
    allRows((from, to) => s.supabase.from("item_memory").select("rank, code, due_at").eq("student_id", s.userId).order("rank").order("code").range(from, to)),
  ]);
  const met = new Set((seen ?? []).map((x) => `${x.rank}|${x.code}`));
  const byRank = new Map<string, BuiltPlace["words"]>();
  const placesOf = new Map<string, PlaceData[]>();
  for (const p of content) {
    placesOf.set(p.rank, [...(placesOf.get(p.rank) ?? []), p]);
    for (const w of p.content.words ?? []) if (met.has(`${p.rank}|${w.code}`)) byRank.set(p.rank, [...(byRank.get(p.rank) ?? []), w]);
  }
  const due = new Map((memory ?? []).map((m) => [`${m.rank}|${m.code}`, m as { due_at: string }]));
  const rank = pickRank([...byRank].map(([r, words]) => ({ rank: r, codes: words.map((w) => w.code) })), due, new Date());
  if (!rank) return null;
  const readable = new Set([...(seen ?? []).filter((x) => x.rank === rank).map((x) => x.code as string), ...(await belowRank(s, rank))]);
  return { rank, words: byRank.get(rank)!, sentences: readableSentences(placesOf.get(rank) ?? [], readable) };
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
  const stops = placeStops(progress.filter((p) => p.town === place.town), currentPlace(progress));
  const stop = stops[[...progress.filter((p) => p.town === place.town)].sort((a, b) => a.number - b.number).findIndex((p) => p.id === placeId)];
  const status = stop?.lessons.find((l) => l.n === lesson)?.status;
  return !!status && status !== "locked";
}
