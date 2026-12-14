import "server-only";
import type { Session } from "@/lib/auth";
import { currentPlace } from "@/lib/journey";
import { buildPlaceLesson, type PlaceData } from "@/lib/lesson/place";
import { type Memory, strengthOf } from "@/lib/memory";
import type { BuiltPlace } from "@/lib/syllabus/content";
import { loadPlaceProgress } from "@/lib/server/places";

/**
 * What the admin pages read. An admin reads other students' rows with their own client: the policies let an
 * admin read them (migration 20261217000001), and the admin functions check the role themselves.
 */

/** One row of the student list (admin_students()). */
export type AdminStudent = {
  id: string;
  name: string | null;
  email: string | null;
  level: string | null;
  status: string | null;
  is_admin: boolean;
  joined: string;
  last_active: string | null;
  xp_total: number;
  xp_week: number;
  streak: number;
  lessons_done: number;
  places_done: number;
  items_met: number;
  items_due: number;
};

export async function loadStudents(s: Session): Promise<AdminStudent[]> {
  const { data, error } = await s.supabase.rpc("admin_students");
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminStudent[];
}

type Town = { number: number; name_en: string; name_ja: string; map: string | null };

/** Everything about one student: their row in the list, their journey, their memory and what they did lately. */
export async function loadStudent(s: Session, id: string) {
  const all = await loadStudents(s);
  const row = all.find((r) => r.id === id);
  if (!row) return null;
  const [progress, { data: towns }, { data: memory }, { data: runs }, { data: reviews }, { data: speeds }, { data: xp }, { data: ach }] = await Promise.all([
    loadPlaceProgress(s, "n5", id),
    s.supabase.from("syllabus_towns").select("number, name_en, name_ja, map").eq("rank", "n5").order("number"),
    s.supabase.from("item_memory").select("rank, code, due_at, stability, reps, lapses, last_grade").eq("student_id", id).range(0, 4999),
    s.supabase.from("place_runs").select("place_id, lesson, started_at, finished_at, correct, total, xp").eq("student_id", id).order("started_at", { ascending: false }).limit(15),
    s.supabase.from("memory_reviews").select("correct, total, homework_total, homework_fixed, xp, created_at").eq("student_id", id).order("created_at", { ascending: false }).limit(5),
    s.supabase.from("speed_rounds").select("kind, correct, total, xp, created_at").eq("student_id", id).order("created_at", { ascending: false }).limit(5),
    s.supabase.from("xp_events").select("amount, kind, created_at").eq("student_id", id).order("created_at", { ascending: false }).limit(10),
    s.supabase.from("student_achievements").select("key, level").eq("student_id", id),
  ]);

  // Memory: how many items are weak, middling and strong, how many are due, and the weakest ones (with their labels).
  const mem = (memory ?? []) as (Pick<Memory, "stability" | "last_grade"> & { rank: string; code: string; due_at: string; reps: number; lapses: number })[];
  const now = Date.now();
  const strength = { weak: 0, mid: 0, strong: 0 };
  for (const m of mem) strength[strengthOf(m)]++;
  const weakest = [...mem].sort((a, b) => b.lapses - a.lapses || a.stability - b.stability).slice(0, 12);
  const { data: labels } = weakest.length
    ? await s.supabase.from("syllabus_items").select("rank, code, kind, label, meaning_en").in("code", weakest.map((m) => m.code))
    : { data: [] };
  const labelOf = new Map((labels ?? []).map((l) => [`${l.rank}|${l.code}`, l]));

  const placeName = new Map(progress.map((p) => [p.id, `町${p.town}・${p.number} ${p.name}`]));
  const now5 = currentPlace(progress);
  return {
    row,
    towns: ((towns ?? []) as Town[]).map((t) => ({ ...t, places: progress.filter((p) => p.town === t.number) })),
    current: now5 ? placeName.get(now5.id) ?? null : null,
    memory: {
      total: mem.length,
      due: mem.filter((m) => new Date(m.due_at).getTime() <= now).length,
      strength,
      weakest: weakest.map((m) => {
        const l = labelOf.get(`${m.rank}|${m.code}`);
        return { code: m.code, label: l?.label ?? m.code, kind: l?.kind ?? "", meaning: l?.meaning_en ?? "", lapses: m.lapses, stability: m.stability, due_at: m.due_at };
      }),
    },
    runs: (runs ?? []).map((r) => ({ ...r, place: placeName.get(r.place_id as string) ?? "—" })),
    reviews: reviews ?? [],
    speeds: speeds ?? [],
    xp: xp ?? [],
    achievements: ach ?? [],
  };
}

type PlaceRow = { id: string; seq: number; number: number; scene_en: string; scene_ja: string; can_do_en: string; rank: string; syllabus_towns: Town };

/** The towns and places of N5, with what each place's content holds (or that it has none yet). */
export async function loadContentOverview(s: Session) {
  const [{ data: towns }, { data: places }, { data: content }] = await Promise.all([
    s.supabase.from("syllabus_towns").select("number, name_en, name_ja, map").eq("rank", "n5").order("number"),
    s.supabase.from("syllabus_places").select("id, seq, number, scene_en, scene_ja, can_do_en, rank, syllabus_towns!inner(number, name_en, name_ja, map)").eq("rank", "n5").order("seq"),
    s.supabase.from("syllabus_content").select("place_id, content, updated_at"),
  ]);
  const byPlace = new Map((content ?? []).map((c) => [c.place_id as string, c as { content: BuiltPlace; updated_at: string }]));
  const rows = ((places ?? []) as unknown as PlaceRow[]).map((p) => {
    const c = byPlace.get(p.id);
    return {
      id: p.id,
      town: p.syllabus_towns.number,
      number: p.number,
      name: p.scene_en,
      nameJa: p.scene_ja,
      canDo: p.can_do_en,
      made: !!c,
      updated: c?.updated_at ?? null,
      counts: c
        ? {
            words: c.content.words.length,
            grammar: c.content.grammar.length,
            sentences: c.content.sentences.length,
            dialogue: c.content.dialogue.length,
            kana: c.content.kana?.length ?? 0,
            pictures: c.content.words.filter((w) => w.picture).length,
          }
        : null,
    };
  });
  return ((towns ?? []) as Town[]).map((t) => ({ ...t, places: rows.filter((r) => r.town === t.number) }));
}

/** How many places back a preview draws review sentences from (as the lesson does). */
const LOOK_BACK = 8;

/**
 * One place's content, and one of its lessons built as a student meeting it for the first time would get it
 * (with this seed: another seed remakes the questions).
 */
export async function loadPlacePreview(s: Session, placeId: string, lesson: 1 | 2 | 3, seed: number) {
  const { data: row } = await s.supabase
    .from("syllabus_places")
    .select("id, seq, number, scene_en, scene_ja, can_do_en, rank, syllabus_towns!inner(number, name_en, name_ja, map)")
    .eq("id", placeId)
    .maybeSingle();
  const place = row as unknown as PlaceRow | null;
  if (!place) return null;
  const [{ data: here }, { data: recent }, { data: before }] = await Promise.all([
    s.supabase.from("syllabus_content").select("content, updated_at").eq("place_id", placeId).maybeSingle(),
    s.supabase.from("syllabus_places").select("seq, syllabus_content(content)").eq("rank", place.rank).lt("seq", place.seq).gte("seq", place.seq - LOOK_BACK),
    s.supabase.from("syllabus_items").select("code, syllabus_places!inner(seq)").eq("rank", place.rank).lt("syllabus_places.seq", place.seq).range(0, 4999),
  ]);
  if (!here) return { place, content: null, exercises: [] };
  type Embedded = { content: BuiltPlace } | { content: BuiltPlace }[] | null;
  const earlier: PlaceData[] = ((recent ?? []) as unknown as { seq: number; syllabus_content: Embedded }[]).flatMap((p) => {
    const c = Array.isArray(p.syllabus_content) ? p.syllabus_content[0] : p.syllabus_content;
    return c?.content ? [{ seq: p.seq, content: c.content }] : [];
  });
  const content = here.content as BuiltPlace;
  const { exercises } = buildPlaceLesson({
    place: { seq: place.seq, content },
    earlier,
    before: new Set((before ?? []).map((b) => b.code as string)),
    seen: new Map(),
    lesson,
    firstTime: true,
    seed,
  });
  return { place, content, updated: here.updated_at as string, exercises };
}
