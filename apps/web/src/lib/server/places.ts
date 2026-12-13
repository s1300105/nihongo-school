import "server-only";
import type { Session } from "@/lib/auth";
import type { PlaceProgress } from "@/lib/journey";
import type { GlossEntry } from "@/lib/glossary";
import { buildPlaceLesson, type PlaceData } from "@/lib/lesson/place";
import type { BuiltPlace } from "@/lib/syllabus/content";

type PlaceRow = { id: string; seq: number; number: number; scene_en: string; rank: string; syllabus_towns: { number: number; map: string | null } };

/** Every syllabus place of a rank with the student's finished lessons there. */
export async function loadPlaceProgress(s: Session, rank: string): Promise<PlaceProgress[]> {
  const [{ data: places }, { data: content }, { data: runs }] = await Promise.all([
    s.supabase.from("syllabus_places").select("id, seq, number, scene_en, rank, syllabus_towns(number, map)").eq("rank", rank).order("seq"),
    s.supabase.from("syllabus_content").select("place_id"),
    s.supabase.from("place_runs").select("place_id, lesson").eq("student_id", s.userId).not("finished_at", "is", null),
  ]);
  const made = new Set((content ?? []).map((c) => c.place_id));
  return ((places ?? []) as unknown as PlaceRow[]).map((p) => ({
    id: p.id,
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
  const [{ data: here }, { data: recent }, { data: before }, { data: seen }, { count }] = await Promise.all([
    s.supabase.from("syllabus_content").select("content").eq("place_id", placeId).maybeSingle(),
    s.supabase
      .from("syllabus_places")
      .select("seq, syllabus_content(content)")
      .eq("rank", place.rank)
      .lt("seq", place.seq)
      .gte("seq", place.seq - LOOK_BACK),
    s.supabase.from("syllabus_items").select("code, syllabus_places!inner(seq)").eq("rank", place.rank).lt("syllabus_places.seq", place.seq).range(0, 4999),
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
    before: new Set((before ?? []).map((b) => b.code)),
    seen: new Map((seen ?? []).map((x) => [x.code, x.seen])),
    lesson,
    firstTime: plays === 0,
    seed: plays + 1,
  });
  // Words to tap for an explanation: this place's and the recent places' words.
  const seenMap = new Map((seen ?? []).map((x) => [x.code, x.seen]));
  const glossary = glossaryOf([...earlier, { seq: place.seq, content: here.content as BuiltPlace }], place.rank, seenMap);
  return { place, plays, glossary, ...built };
}

/** Glossary entries for the words of some places (newest place wins for a word taught twice). */
export function glossaryOf(places: PlaceData[], rank: string, seen: Map<string, number>): GlossEntry[] {
  const out = new Map<string, GlossEntry>();
  for (const p of [...places].sort((a, b) => a.seq - b.seq))
    for (const w of p.content.words ?? [])
      out.set(w.code, {
        code: w.code,
        label: w.label,
        reading: w.reading,
        meaning: w.meaning,
        ...(w.picture ? { picture: w.picture } : {}),
        ...(w.ja ? { example: { ja: w.ja, en: w.en } } : {}),
        level: rank.toUpperCase(),
        ...(seen.get(w.code) ? { seen: seen.get(w.code) } : {}),
        ...noteFields(w),
        ...(w.forms?.length || out.get(w.code)?.forms?.length ? { forms: [...new Set([...(out.get(w.code)?.forms ?? []), ...(w.forms ?? [])])] } : {}),
      });
  return [...out.values()];
}

/** The words a student has met in place lessons, for speed review: from the rank where they have met the most. */
export async function loadMetWords(s: Session): Promise<{ rank: string; words: BuiltPlace["words"] } | null> {
  const [{ data: content }, { data: seen }] = await Promise.all([
    s.supabase.from("syllabus_content").select("content, syllabus_places!inner(rank)"),
    s.supabase.from("item_exposures").select("rank, code").eq("student_id", s.userId).gt("seen", 0).range(0, 9999),
  ]);
  type Row = { content: BuiltPlace; syllabus_places: { rank: string } | { rank: string }[] };
  const met = new Set((seen ?? []).map((x) => `${x.rank}|${x.code}`));
  const byRank = new Map<string, BuiltPlace["words"]>();
  for (const row of (content ?? []) as unknown as Row[]) {
    const rank = (Array.isArray(row.syllabus_places) ? row.syllabus_places[0] : row.syllabus_places)?.rank;
    if (!rank) continue;
    for (const w of row.content.words ?? []) if (met.has(`${rank}|${w.code}`)) byRank.set(rank, [...(byRank.get(rank) ?? []), w]);
  }
  const best = [...byRank.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  return best ? { rank: best[0], words: best[1] } : null;
}

/** The explaining parts of a word for its card. */
export function noteFields(w: BuiltPlace["words"][number]): Partial<GlossEntry> {
  return {
    ...(w.pos ? { pos: w.pos } : {}),
    ...(w.note ? { note: w.note } : {}),
    ...(w.opposite?.length ? { opposite: w.opposite } : {}),
    ...(w.related?.length ? { related: w.related } : {}),
    ...(w.group ? { group: w.group } : {}),
    ...(w.more?.length ? { more: w.more } : {}),
  };
}
