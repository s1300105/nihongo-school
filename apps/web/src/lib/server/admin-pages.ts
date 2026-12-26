import "server-only";
import type { Session } from "@/lib/auth";
import { BUILT_RANKS, currentPlace, walkingRank, type BuiltRank } from "@/lib/journey";
import { type Memory, strengthOf } from "@/lib/memory";
import { loadPlaceLessons, loadPlaceProgress, type Viewer } from "@/lib/server/places";
import { allRows, must } from "@/lib/server/rows";
import { rankContent, syllabusPlaces } from "@/lib/server/syllabus";
import { placeEntries, searchEntries, type SearchEntry } from "@/lib/admin-search";
import { ARRIVALS } from "@/lib/speech";
import { firstSquares, lessonOfItem, lessonSquares, type Review, type Shown } from "@/lib/admin-review";
import type { Exercise } from "@/lib/lesson/build";
import { type Code, lessonCode, lessonOfCode, placeCode } from "@/lib/lesson/code";
import { entriesIn } from "@/lib/glossary";
import { fixOf } from "@/lib/lesson/homework";
import { lessonOrder, practiceOf } from "@/lib/lesson/order";
import { essayPage, translatePage } from "@/lib/lesson/notebook";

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

  const placeName = new Map(progress.map((p) => [p.id, placeCode(p.rank ?? "", p.town, p.number)]));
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
      code: placeName.has(r.place_id as string) ? lessonCode(placeName.get(r.place_id as string)!, r.lesson as number, practiceAt.get(r.place_id as string)) : "—",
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
      seq: p.seq,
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

/** The page of a code typed into the search (lib/lesson/code.ts): its town in the list, its place, or that
 * lesson of it. Null where there is no such town, place or lesson. */
export async function pageOfCode(s: Session, code: Code): Promise<string | null> {
  const town = (await syllabusPlaces(s)).filter((p) => p.rank === code.rank && p.town.number === code.town);
  if (!town.length) return null;
  if (!code.place) return `/admin/content?rank=${code.rank}&town=${code.town}`;
  const place = town.find((p) => p.number === code.place);
  if (!place || (code.n && !lessonOfCode(code.n, place.practice))) return null;
  return `/admin/content/${place.id}${code.n ? `?n=${code.n}` : ""}`;
}

/** Where the content holds every word looked for (lib/admin-search.ts), in the order students meet it: by place, and the
 * welcome of a town before its places. */
export async function searchContent(s: Session, terms: readonly string[]) {
  type Found = { key: string; placeId: string | null; rank: string; town: number; townJa: string; number: number; canDo: string; square: number; practice: number; entries: SearchEntry[] };
  const ranks = await Promise.all(BUILT_RANKS.map(async (rank) => ({ rank, towns: await loadContentOverview(s, rank), contents: await rankContent(s, rank) })));
  const out: Found[] = [];
  for (const { rank, towns, contents } of ranks) {
    const bySeq = new Map(contents.map((c) => [c.seq, c.content]));
    for (const t of towns) {
      const at = { rank, town: t.number, townJa: t.name_ja };
      const welcome = searchEntries((ARRIVALS[rank][t.number]?.lines ?? []).map(([ja, en]) => ({ kind: "あいさつ", ja, en })), terms);
      if (welcome.length) out.push({ ...at, key: `${rank} ${t.number}`, placeId: null, number: 0, canDo: "", square: 0, practice: 0, entries: welcome });
      for (const p of t.places) {
        const content = bySeq.get(p.seq);
        const entries = searchEntries([{ kind: "できること", ja: "", en: p.canDo }, ...(content ? placeEntries(content) : [])], terms);
        if (entries.length) out.push({ ...at, key: p.id, placeId: p.id, number: p.number, canDo: p.canDo, square: p.square, practice: p.practice, entries });
      }
    }
  }
  return out;
}

/**
 * One place for review, in the order a student meets it: its lessons as `viewer` gets them (server/places.ts, the very
 * lessons that are played), the phone call, and every page of Kappa's notebook it adds to reviews (homework,
 * translations, essays, each with Kappa's mistakes in). With the admins' reviews of the place.
 */
export async function loadPlaceReview(s: Session, placeId: string, viewer: Viewer) {
  const all = await syllabusPlaces(s);
  const at = all.find((p) => p.id === placeId);
  if (!at) return null;
  const [{ data: row }, { data: reviews }, content, lessons] = await Promise.all([
    must(
      s.supabase
        .from("syllabus_places")
        .select("id, seq, number, can_do_en, rank, syllabus_towns!inner(number, name_en, name_ja, map)")
        .eq("id", placeId)
        .maybeSingle(),
    ),
    must(s.supabase.from("content_reviews").select("item, verdict, issues, comment, resolved, updated_at, shown").eq("place_id", placeId)),
    rankContent(s, at.rank).then((ps) => ps.find((p) => p.seq === at.seq)?.content ?? null),
    loadPlaceLessons(s, at, viewer),
  ]);
  const place = row as unknown as PlaceRow | null;
  if (!place) return null;
  const reviewed: Review[] = (reviews ?? []).map((r) => ({
    item: r.item as string,
    verdict: r.verdict as Review["verdict"],
    issues: (r.issues ?? []) as Review["issues"],
    comment: (r.comment ?? "") as string,
    resolved: !!r.resolved,
    updatedAt: r.updated_at as string,
    shown: (r.shown ?? {}) as Shown,
  }));
  const town = all.filter((p) => p.rank === at.rank && p.town.number === at.town.number);
  const squares = lessonSquares(firstSquares(town).get(at.number) ?? 1, at.practice);
  // Kappa's pages, each with every mistake in (a steady "random" keeps them all and orders the choices).
  const steady = () => 0.5;
  const notebook = [
    ...(content?.homework ?? []).map((h) => ({ key: `homework:${h.ja}`, x: fixOf(h, steady) as Exercise })),
    ...(content?.translate ?? []).map((h) => ({ key: `translate:${h.ja}`, x: translatePage(h, steady) as Exercise })),
    ...(content?.essay ?? []).map((e) => ({ key: `essay:${e.title}`, x: essayPage(e, steady) as Exercise })),
  ];
  // (the words to tap in the call and the notebook)
  const glossary = entriesIn([notebook, content?.call, content?.meet], lessons.get(3)?.words ?? []);
  return { place, content, squares, lessons, notebook, glossary, reviews: reviewed };
}

/** Every problem the admins have marked, open ones first, with where it is (for the list of problems). */
export async function loadContentIssues(s: Session) {
  const [{ data }, places] = await Promise.all([allRows((from, to) =>
    s.supabase
      .from("content_reviews")
      .select("place_id, item, verdict, issues, comment, resolved, updated_at, shown, syllabus_places!inner(rank, number, seq, syllabus_towns!inner(number, name_ja))")
      .eq("verdict", "problem")
      .order("updated_at", { ascending: false })
      .order("place_id")
      .order("item")
      .range(from, to),
  ), syllabusPlaces(s)]);
  const practiceAt = new Map(places.map((p) => [p.id, p.practice]));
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
      n: lessonOrder(practiceAt.get(r.place_id)).indexOf(lessonOfItem(r.item) ?? 0) + 1 || null, // (its lesson, as in the code)
      place: `${lessonCode(placeCode(r.syllabus_places.rank, r.syllabus_places.syllabus_towns.number, r.syllabus_places.number), lessonOfItem(r.item) ?? 0, practiceAt.get(r.place_id))} ${r.syllabus_places.syllabus_towns.name_ja}`,
      review: { item: r.item, verdict: "problem" as const, issues: r.issues as Review["issues"], comment: r.comment, resolved: r.resolved, updatedAt: r.updated_at, shown: r.shown },
    }))
    .sort((a, b) => Number(a.review.resolved) - Number(b.review.resolved) || a.seq - b.seq);
}
