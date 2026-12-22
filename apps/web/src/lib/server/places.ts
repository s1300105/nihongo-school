import "server-only";
import type { Session } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import { currentPlace, placeStops, type PlaceProgress } from "@/lib/journey";
import { buildPlaceLesson, type PlaceData } from "@/lib/lesson/place";
import type { BuiltPlace, BuiltSentence } from "@/lib/syllabus/content";
import { pickRank, readableSentences } from "@/lib/lesson/review";
import { glossaryOf } from "@/lib/syllabus/gloss";
import { knownFrom } from "@/lib/lesson/script";
import { allRows } from "./rows";
import { belowRank, taughtBefore } from "./taught";
import type { ScriptGateData } from "@/components/play/script";

type PlaceRow = { id: string; seq: number; number: number; scene_en: string; rank: string; syllabus_towns: { number: number; map: string | null } };

/** Every syllabus place of a rank (or of several) with the student's finished lessons there (another student's, for
 * an admin). */
export async function loadPlaceProgress(s: Session, rank: string | readonly string[], studentId = s.userId): Promise<PlaceProgress[]> {
  const ranks = typeof rank === "string" ? [rank] : [...rank];
  const [{ data: places }, { data: content }, { data: runs }] = await Promise.all([
    s.supabase.from("syllabus_places").select("id, seq, number, scene_en, rank, syllabus_towns(number, map)").in("rank", ranks).order("seq"),
    s.supabase.from("syllabus_content").select("place_id"),
    s.supabase.from("place_runs").select("place_id, lesson").eq("student_id", studentId).not("finished_at", "is", null),
  ]);
  const made = new Set((content ?? []).map((c) => c.place_id));
  return ((places ?? []) as unknown as PlaceRow[]).map((p) => ({
    id: p.id,
    rank: p.rank,
    seq: p.seq,
    town: p.syllabus_towns.number,
    number: p.number,
    name: p.scene_en,
    hasContent: made.has(p.id),
    done: [...new Set((runs ?? []).filter((r) => r.place_id === p.id).map((r) => r.lesson as number))],
  }));
}

/** How many places back a lesson draws review sentences from. */
const LOOK_BACK = 8;

/** One lesson of a place, built for this student (what they have met so far), or null if it has no content. */
export async function loadPlaceLesson(s: Session, placeId: string, lesson: 1 | 2 | 3) {
  const { data: row } = await s.supabase
    .from("syllabus_places")
    .select("id, seq, number, scene_en, rank, syllabus_towns(number, map)")
    .eq("id", placeId)
    .maybeSingle();
  const place = row as unknown as PlaceRow | null;
  if (!place) return null;
  const [{ data: here }, { data: recent }, before, { data: seen }, { count }] = await Promise.all([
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
  ]);
  if (!here) return null;
  // (an embedded one-to-one row comes as an object, or as a list of one)
  type Embedded = { content: BuiltPlace } | { content: BuiltPlace }[] | null;
  const earlier: PlaceData[] = ((recent ?? []) as unknown as { seq: number; syllabus_content: Embedded }[]).flatMap((p) => {
    const c = Array.isArray(p.syllabus_content) ? p.syllabus_content[0] : p.syllabus_content;
    return c?.content ? [{ seq: p.seq, content: c.content }] : [];
  });
  const plays = count ?? 0;
  const built = buildPlaceLesson({
    place: { seq: place.seq, content: here.content as BuiltPlace },
    earlier,
    before,
    seen: new Map((seen ?? []).map((x) => [x.code, x.seen])),
    lesson,
    firstTime: plays === 0,
    seed: plays + 1,
  });
  // Words to tap for an explanation: this place's and the recent places' words.
  const seenMap = new Map((seen ?? []).map((x) => [x.code, x.seen]));
  const hereContent = here.content as BuiltPlace;
  // (a word's card leaves off forms whose grammar is not taught by this lesson: 高くないです before G32)
  const grammar = new Set([...before, ...hereContent.grammar.filter((g) => lesson === 3 || g.lesson <= lesson).map((g) => g.code)]);
  const glossary = glossaryOf([...earlier, { seq: place.seq, content: hereContent }], place.rank, seenMap, grammar);
  const gate = scriptGate(earlier, { seq: place.seq, content: hereContent }, lesson, glossary);
  return { place, plays, glossary, gate, call: hereContent.call, meet: hereContent.meet, ...built };
}

/** Kappa's Pond: kana not learned yet by this lesson are shown in romaji (null in later towns: every kana is known). */
export function scriptGate(earlier: PlaceData[], here: PlaceData, lesson: 1 | 2 | 3, glossary: { label: string; reading?: string }[]): ScriptGateData | null {
  const kana = here.content.kana;
  if (!kana?.length) return null;
  const known = [...earlier.flatMap((p) => p.content.kana ?? []), ...kana.filter((k) => lesson === 3 || k.lesson <= lesson)];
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
  const [{ data: content }, { data: seen }, { data: memory }] = await Promise.all([
    s.supabase.from("syllabus_content").select("content, syllabus_places!inner(rank, seq)"),
    allRows((from, to) => s.supabase.from("item_exposures").select("rank, code").eq("student_id", s.userId).gt("seen", 0).order("rank").order("code").range(from, to)),
    allRows((from, to) => s.supabase.from("item_memory").select("rank, code, due_at").eq("student_id", s.userId).order("rank").order("code").range(from, to)),
  ]);
  type Row = { content: BuiltPlace; syllabus_places: { rank: string; seq: number } | { rank: string; seq: number }[] };
  const met = new Set((seen ?? []).map((x) => `${x.rank}|${x.code}`));
  const byRank = new Map<string, BuiltPlace["words"]>();
  const placesOf = new Map<string, PlaceData[]>();
  for (const row of (content ?? []) as unknown as Row[]) {
    const pl = Array.isArray(row.syllabus_places) ? row.syllabus_places[0] : row.syllabus_places;
    if (!pl?.rank) continue;
    placesOf.set(pl.rank, [...(placesOf.get(pl.rank) ?? []), { seq: pl.seq, content: row.content }]);
    for (const w of row.content.words ?? []) if (met.has(`${pl.rank}|${w.code}`)) byRank.set(pl.rank, [...(byRank.get(pl.rank) ?? []), w]);
  }
  const due = new Map((memory ?? []).map((m) => [`${m.rank}|${m.code}`, m as { due_at: string }]));
  const rank = pickRank([...byRank].map(([r, words]) => ({ rank: r, codes: words.map((w) => w.code) })), due, new Date());
  if (!rank) return null;
  const readable = new Set([...(seen ?? []).filter((x) => x.rank === rank).map((x) => x.code as string), ...(await belowRank(s, rank))]);
  return { rank, words: byRank.get(rank)!, sentences: readableSentences(placesOf.get(rank) ?? [], readable) };
}

/** Whether the student may play this lesson of a place now: an admin always; a student once it is unlocked (every
 * place before it finished, and the lessons before it in the place). Replays of finished lessons stay open. */
export async function mayPlayPlace(s: Session, placeId: string, lesson: 1 | 2 | 3): Promise<boolean> {
  if (isAdmin(s.roles)) return true;
  const { data: row } = await s.supabase.from("syllabus_places").select("rank").eq("id", placeId).maybeSingle();
  if (!row) return false;
  const progress = await loadPlaceProgress(s, row.rank as string);
  const place = progress.find((p) => p.id === placeId);
  if (!place) return false;
  const stops = placeStops(progress.filter((p) => p.town === place.town), currentPlace(progress));
  const stop = stops[[...progress.filter((p) => p.town === place.town)].sort((a, b) => a.number - b.number).findIndex((p) => p.id === placeId)];
  return !!stop && stop.lessons[lesson - 1]?.status !== "locked";
}
