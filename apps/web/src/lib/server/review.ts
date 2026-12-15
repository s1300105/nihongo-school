import "server-only";
import type { Session } from "@/lib/auth";
import type { ScriptGateData } from "@/components/play/script";
import type { Memory } from "@/lib/memory";
import { allKnown, knownFrom } from "@/lib/lesson/script";
import type { PlaceData } from "@/lib/lesson/place";
import { buildHomework, buildReview, pickReview, reviewables } from "@/lib/lesson/review";
import { glossaryOf } from "@/lib/syllabus/gloss";
import type { BuiltPlace } from "@/lib/syllabus/content";

/**
 * What the memory review works from: the rank where the student has met the most (as for speed review), that
 * rank's place content, the items met there (in lessons or reviews) and their memory.
 */
export async function loadMemoryState(s: Session) {
  const [{ data: seen }, { data: rows }] = await Promise.all([
    s.supabase.from("item_exposures").select("rank, code, seen").eq("student_id", s.userId).gt("seen", 0).range(0, 9999),
    s.supabase.from("item_memory").select("rank, code, fsrs, due_at, stability, reps, lapses, last_grade, last_review_at").eq("student_id", s.userId).range(0, 9999),
  ]);
  const byRank = new Map<string, Set<string>>();
  for (const x of [...(seen ?? []), ...(rows ?? [])]) byRank.set(x.rank, new Set([...(byRank.get(x.rank) ?? []), x.code]));
  const best = [...byRank.entries()].sort((a, b) => b[1].size - a[1].size)[0];
  if (!best) return null;
  const [rank, met] = best;
  const { data: content } = await s.supabase.from("syllabus_content").select("content, syllabus_places!inner(seq, rank)").eq("syllabus_places.rank", rank);
  type Row = { content: BuiltPlace; syllabus_places: { seq: number } | { seq: number }[] };
  const places: PlaceData[] = ((content ?? []) as unknown as Row[]).map((r) => ({
    seq: (Array.isArray(r.syllabus_places) ? r.syllabus_places[0] : r.syllabus_places).seq,
    content: r.content,
  }));
  const memory = new Map(((rows ?? []) as (Memory & { rank: string })[]).filter((m) => m.rank === rank).map((m) => [m.code, m]));
  const seenMap = new Map((seen ?? []).filter((x) => x.rank === rank).map((x) => [x.code, x.seen as number]));
  return { rank, met, places, memory, seenMap };
}

/** How many items are due for review now (0 when the student has met nothing reviewable). */
export async function reviewDue(s: Session): Promise<{ due: number; reviewable: number } | null> {
  const st = await loadMemoryState(s);
  if (!st) return null;
  const { words, grammar, kana } = reviewables(st.places);
  const codes = [...st.met].filter((c) => words.has(c) || grammar.has(c) || kana.has(c));
  if (!codes.length) return null;
  return { due: pickReview(codes, st.memory, new Date()).dueCount, reviewable: codes.length };
}

/** Kappa's homework on its own for this student: none while kana are being learned (no gate needed). */
export async function loadHomework(s: Session, seed: number) {
  const st = await loadMemoryState(s);
  if (!st) return null;
  const { gated } = isGated(st);
  const built = buildHomework({ places: st.places, met: st.met, memory: st.memory, now: new Date(), seed, gated });
  return { rank: st.rank, gated, glossary: glossaryOf(st.places, st.rank, st.seenMap), ...built };
}

/** Kappa's Pond: until every hiragana and katakana is learned, kana not learned yet show in romaji — as in the
 * pond's lessons, for a student who has met nothing beyond the pond (later places show every kana, and their
 * sentences have no readings to show in romaji). */
function isGated(st: NonNullable<Awaited<ReturnType<typeof loadMemoryState>>>) {
  const kanaItems = st.places.flatMap((p) => p.content.kana ?? []);
  const known = knownFrom(kanaItems.filter((k) => st.met.has(k.code)).map((k) => ({ label: k.label, script: k.script, rule: k.rule })));
  const beyondPond = st.places.some((p) => !(p.content.kana ?? []).length && [...p.content.words, ...p.content.grammar].some((i) => st.met.has(i.code) && !inPond(st.places, i.code)));
  return { gated: kanaItems.length > 0 && !beyondPond && !(allKnown(known, "h") && allKnown(known, "k")), known };
}

/** A memory review for this student, with the words to tap and, while kana are being learned, the kana gate. */
export async function loadReview(s: Session, seed: number) {
  const st = await loadMemoryState(s);
  if (!st) return null;
  const { gated, known } = isGated(st);
  const built = buildReview({ places: st.places, met: st.met, memory: st.memory, now: new Date(), seed, gated });
  const glossary = glossaryOf(st.places, st.rank, st.seenMap);
  const gate: ScriptGateData | null = gated
    ? {
        chars: [...known.chars],
        rules: [...known.rules],
        readings: st.places.flatMap((p) => Object.entries(p.content.readings ?? {})),
        words: glossary.map((e) => [e.label, e.reading || e.label] as [string, string]),
      }
    : null;
  return { rank: st.rank, gated, glossary, gate, ...built };
}

/** Whether an item is taught in a place that teaches kana (Kappa's Pond). */
function inPond(places: PlaceData[], code: string) {
  return places.some((p) => (p.content.kana ?? []).length > 0 && [...p.content.words, ...p.content.grammar].some((i) => i.code === code));
}
