import "server-only";
import type { Session } from "@/lib/auth";
import { BUILT_RANKS, currentPlace, walkingRank, type BuiltRank } from "@/lib/journey";
import { buildPlaceLesson, type PlaceData } from "@/lib/lesson/place";
import { type Memory, strengthOf } from "@/lib/memory";
import type { BuiltPlace } from "@/lib/syllabus/content";
import { loadPlaceProgress, scriptGate } from "@/lib/server/places";
import { allRows, must } from "@/lib/server/rows";
import { rankContent, syllabusPlaces } from "@/lib/server/syllabus";
import { taughtBefore } from "@/lib/server/taught";
import { firstSquares, lessonSquares, placeLabel, type Review, type Shown } from "@/lib/admin-review";
import type { Exercise } from "@/lib/lesson/build";
import { fixOf } from "@/lib/lesson/homework";
import { lessonOrder, practiceIndex, practiceOf } from "@/lib/lesson/order";
import { buildPracticeLesson } from "@/lib/lesson/practice";
import { essayPage, translatePage } from "@/lib/lesson/notebook";
import { entriesIn, type GlossEntry } from "@/lib/glossary";
import { glossaryOf } from "@/lib/syllabus/gloss";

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

type Town = { rank: string; number: number; name_en: string; name_ja: string; map: string | null };

/** Everything about one student: their row in the list, their journey, their memory and what they did lately. */
export async function loadStudent(s: Session, id: string) {
  const all = await loadStudents(s);
  const row = all.find((r) => r.id === id);
  if (!row) return null;
  const [progress, { data: towns }, { data: memory }, { data: runs }, { data: reviews }, { data: speeds }, { data: xp }, { data: ach }] = await Promise.all([
    loadPlaceProgress(s, BUILT_RANKS, id),
    s.supabase.from("syllabus_towns").select("rank, number, name_en, name_ja, map").in("rank", [...BUILT_RANKS]).order("number"),
    allRows((from, to) => s.supabase.from("item_memory").select("rank, code, due_at, stability, reps, lapses, last_grade").eq("student_id", id).order("rank").order("code").range(from, to)),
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

  const placeName = new Map(progress.map((p) => [p.id, `${(p.rank ?? "").toUpperCase()} ${placeLabel(p.town, p.number)}`]));
  const practiceAt = new Map(progress.map((p) => [p.id, p.practice]));
  // where the student is: in the region they walk (lib/journey.ts walkingRank), as on their home
  const open = BUILT_RANKS.filter((r) => progress.some((p) => p.rank === r && p.hasContent));
  const walking = walkingRank(row.level ?? "n5", open);
  const here = currentPlace(progress.filter((p) => p.rank === walking));
  const order = (r: string) => BUILT_RANKS.indexOf(r as BuiltRank);
  return {
    row,
    towns: ((towns ?? []) as Town[])
      .sort((a, b) => order(a.rank) - order(b.rank) || a.number - b.number)
      .map((t) => ({ ...t, places: progress.filter((p) => p.rank === t.rank && p.town === t.number) })),
    current: here ? placeName.get(here.id) ?? null : null,
    memory: {
      total: mem.length,
      due: mem.filter((m) => new Date(m.due_at).getTime() <= now).length,
      strength,
      weakest: weakest.map((m) => {
        const l = labelOf.get(`${m.rank}|${m.code}`);
        return { code: m.code, label: l?.label ?? m.code, kind: l?.kind ?? "", meaning: l?.meaning_en ?? "", lapses: m.lapses, stability: m.stability, due_at: m.due_at };
      }),
    },
    runs: (runs ?? []).map((r) => ({
      ...r,
      place: placeName.get(r.place_id as string) ?? "—",
      n: lessonOrder(practiceAt.get(r.place_id as string)).indexOf(r.lesson as number) + 1, // (its place in the order played)
    })),
    reviews: reviews ?? [],
    speeds: speeds ?? [],
    xp: xp ?? [],
    achievements: ach ?? [],
  };
}

type PlaceRow = { id: string; seq: number; number: number; can_do_en: string; rank: string; syllabus_towns: Town };

/** The towns and places of a rank, with what each place's content holds (or that it has none yet). */
export async function loadContentOverview(s: Session, rank: BuiltRank = "n5") {
  const [{ data: towns }, { data: places }, { data: written }, contents, { data: reviews }] = await Promise.all([
    must(s.supabase.from("syllabus_towns").select("rank, number, name_en, name_ja, map").eq("rank", rank).order("number")),
    must(s.supabase.from("syllabus_places").select("id, seq, number, can_do_en, rank, syllabus_towns!inner(rank, number, name_en, name_ja, map)").eq("rank", rank).order("seq")),
    must(s.supabase.from("syllabus_content").select("place_id, updated_at")),
    rankContent(s, rank), // (the copy the server keeps: the places' whole content is some megabytes)
    allRows((from, to) => s.supabase.from("content_reviews").select("place_id, verdict, resolved").order("place_id").order("item").range(from, to)),
  ]);
  const review = new Map<string, { ok: number; open: number; fixed: number }>();
  for (const r of reviews) {
    const c = review.get(r.place_id as string) ?? { ok: 0, open: 0, fixed: 0 };
    if (r.verdict === "ok") c.ok++;
    else if (r.resolved) c.fixed++;
    else c.open++;
    review.set(r.place_id as string, c);
  }
  const updated = new Map((written ?? []).map((c) => [c.place_id as string, c.updated_at as string]));
  const bySeq = new Map(contents.map((c) => [c.seq, c]));
  const rows = ((places ?? []) as unknown as PlaceRow[]).map((p) => {
    const c = bySeq.get(p.seq);
    return {
      id: p.id,
      town: p.syllabus_towns.number,
      number: p.number,
      canDo: p.can_do_en,
      made: !!c,
      practice: practiceOf(c?.content.practice),
      call: !!c?.content.call,
      meet: !!c?.content.meet,
      updated: updated.get(p.id) ?? null,
      review: review.get(p.id) ?? { ok: 0, open: 0, fixed: 0 },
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
  return ((towns ?? []) as Town[]).map((t) => {
    const mine = rows.filter((r) => r.town === t.number);
    const first = firstSquares(mine);
    return { ...t, places: mine.map((p) => ({ ...p, square: first.get(p.number)! })) };
  });
}

/** How many places back a preview draws review sentences from (as the lesson does). */
const LOOK_BACK = 8;

/**
 * One place for review, in the order a student meets it: its lessons as a newcomer gets them (each lesson
 * after the ones before, with this seed: another seed remakes the questions), the phone call, and every page of
 * Kappa's notebook it adds to reviews (homework, translations, essays, each with Kappa's mistakes in). With the
 * admins' reviews of the place.
 */
export async function loadPlaceReview(s: Session, placeId: string, seed: number) {
  const { data: row } = await s.supabase
    .from("syllabus_places")
    .select("id, seq, number, can_do_en, rank, syllabus_towns!inner(number, name_en, name_ja, map)")
    .eq("id", placeId)
    .maybeSingle();
  const place = row as unknown as PlaceRow | null;
  if (!place) return null;
  const [{ data: here }, { data: recent }, beforeCodes, { data: reviews }, all] = await Promise.all([
    s.supabase.from("syllabus_content").select("content, updated_at").eq("place_id", placeId).maybeSingle(),
    s.supabase.from("syllabus_places").select("seq, syllabus_content(content)").eq("rank", place.rank).lt("seq", place.seq).gte("seq", place.seq - LOOK_BACK),
    taughtBefore(s, place.rank, place.seq),
    s.supabase.from("content_reviews").select("item, verdict, issues, comment, resolved, updated_at, shown").eq("place_id", placeId),
    syllabusPlaces(s),
  ]);
  const reviewed: Review[] = (reviews ?? []).map((r) => ({
    item: r.item as string,
    verdict: r.verdict as Review["verdict"],
    issues: (r.issues ?? []) as Review["issues"],
    comment: (r.comment ?? "") as string,
    resolved: !!r.resolved,
    updatedAt: r.updated_at as string,
    shown: (r.shown ?? {}) as Shown,
  }));
  if (!here) return { place, content: null, squares: [], lessons: new Map<number, Exercise[]>(), notebook: [], glossary: [], glossaries: {}, gates: {}, reviews: reviewed };
  type Embedded = { content: BuiltPlace } | { content: BuiltPlace }[] | null;
  const earlier: PlaceData[] = ((recent ?? []) as unknown as { seq: number; syllabus_content: Embedded }[]).flatMap((p) => {
    const c = Array.isArray(p.syllabus_content) ? p.syllabus_content[0] : p.syllabus_content;
    return c?.content ? [{ seq: p.seq, content: c.content }] : [];
  });
  const content = here.content as BuiltPlace;
  const mine: PlaceData = { seq: place.seq, content };
  // Each lesson as it comes after the ones before: what they showed counts as met.
  const seen = new Map<string, number>();
  const lessons = new Map<number, Exercise[]>();
  const glossaries: Record<number, GlossEntry[]> = {};
  const practice = practiceOf(content.practice);
  const town = all.filter((p) => p.rank === place.rank && p.town.number === place.syllabus_towns.number);
  const squares = lessonSquares(firstSquares(town.map((p) => (p.id === placeId ? { ...p, practice } : p))).get(place.number) ?? 1, practice);
  // (a newcomer's words and grammar of earlier places all wait alike)
  const waiting = new Map(earlier.flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => [x.code, 1] as const)));
  // The words to tap, as the student's lesson has them (server/places.ts): no form whose grammar comes later.
  const glossaryAt = (lesson: number) =>
    glossaryOf([...earlier, mine], place.rank, seen, new Set([...beforeCodes, ...content.grammar.filter((g) => g.lesson <= lesson).map((g) => g.code)]));
  for (const lesson of lessonOrder(practice)) {
    const index = practiceIndex(lesson);
    const built = index
      ? buildPracticeLesson({ place: mine, earlier, before: beforeCodes, waiting, index, practice, seed })
      : buildPlaceLesson({ place: mine, earlier, before: beforeCodes, seen: new Map(seen), lesson: lesson as 1 | 2 | 3, firstTime: true, seed, back: { places: [], waiting } });
    lessons.set(lesson, built.exercises);
    glossaries[lesson] = entriesIn(built.exercises, glossaryAt(lesson));
    for (const code of built.items) seen.set(code, (seen.get(code) ?? 0) + 1);
  }
  const glossary = glossaryAt(3);
  const gates = Object.fromEntries(lessonOrder(practice).map((l) => [l, scriptGate(earlier, mine, l, glossary)]));
  // Kappa's pages, each with every mistake in (a steady "random" keeps them all and orders the choices).
  const steady = () => 0.5;
  const notebook = [
    ...(content.homework ?? []).map((h) => ({ key: `homework:${h.ja}`, x: fixOf(h, steady) as Exercise })),
    ...(content.translate ?? []).map((h) => ({ key: `translate:${h.ja}`, x: translatePage(h, steady) as Exercise })),
    ...(content.essay ?? []).map((e) => ({ key: `essay:${e.title}`, x: essayPage(e, steady) as Exercise })),
  ];
  return { place, content, updated: here.updated_at as string, squares, lessons, notebook, glossary, glossaries, gates, reviews: reviewed };
}

/** Every problem the admins have marked, open ones first, with where it is (for the list of problems). */
export async function loadContentIssues(s: Session) {
  const { data } = await allRows((from, to) =>
    s.supabase
      .from("content_reviews")
      .select("place_id, item, verdict, issues, comment, resolved, updated_at, shown, syllabus_places!inner(rank, number, seq, syllabus_towns!inner(number, name_ja))")
      .eq("verdict", "problem")
      .order("updated_at", { ascending: false })
      .order("place_id")
      .order("item")
      .range(from, to),
  );
  type Row = {
    place_id: string;
    item: string;
    issues: string[];
    comment: string;
    resolved: boolean;
    updated_at: string;
    shown: Shown;
    syllabus_places: { rank: string; number: number; seq: number; syllabus_towns: { number: number; name_ja: string } };
  };
  return (data as unknown as Row[])
    .map((r) => ({
      placeId: r.place_id,
      seq: BUILT_RANKS.indexOf(r.syllabus_places.rank as BuiltRank) * 100000 + r.syllabus_places.seq,
      place: `${r.syllabus_places.rank.toUpperCase()} 町${r.syllabus_places.syllabus_towns.number} ${r.syllabus_places.syllabus_towns.name_ja}・${placeLabel(r.syllabus_places.syllabus_towns.number, r.syllabus_places.number)}`,
      review: { item: r.item, verdict: "problem" as const, issues: r.issues as Review["issues"], comment: r.comment, resolved: r.resolved, updatedAt: r.updated_at, shown: r.shown },
    }))
    .sort((a, b) => Number(a.review.resolved) - Number(b.review.resolved) || a.seq - b.seq);
}
