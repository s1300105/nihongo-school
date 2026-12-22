import "server-only";
import type { Session } from "@/lib/auth";
import type { ScriptGateData } from "@/components/play/script";
import type { Memory } from "@/lib/memory";
import { allKnown, knownFrom } from "@/lib/lesson/script";
import type { PlaceData } from "@/lib/lesson/place";
import { buildReview, pickRank, pickReview, reviewables } from "@/lib/lesson/review";
import { glossaryOf } from "@/lib/syllabus/gloss";
import type { BuiltPlace } from "@/lib/syllabus/content";
import { GATE_RANKS, gateState, isGateRank } from "./gate";
import { allRows } from "./rows";
import { belowRank } from "./taught";

/** After a failed test at the tengu's gate, until a review is done (the gate waits for it): what that test missed,
 * to ask first. Else nothing. */
async function missedAtGate(s: Session, rank: string): Promise<Set<string>> {
  if (!isGateRank(rank) || (await gateState(s, rank)) !== "review") return new Set();
  const { data } = await s.supabase
    .from("gate_runs")
    .select("missed")
    .eq("student_id", s.userId)
    .eq("rank", rank)
    .eq("passed", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const missed = data?.missed;
  return new Set(Array.isArray(missed) ? missed.filter((c): c is string => typeof c === "string") : []);
}

/**
 * What the memory review works from: the rank with the most due (pickRank, as for speed review), or the rank whose
 * gate waits for a review, that rank's place content, the items met there (in lessons or reviews) and their memory.
 */
export async function loadMemoryState(s: Session) {
  const [{ data: seen }, { data: rows }] = await Promise.all([
    allRows((from, to) => s.supabase.from("item_exposures").select("rank, code, seen").eq("student_id", s.userId).gt("seen", 0).order("rank").order("code").range(from, to)),
    allRows((from, to) => s.supabase.from("item_memory").select("rank, code, fsrs, due_at, stability, reps, lapses, last_grade, last_review_at").eq("student_id", s.userId).order("rank").order("code").range(from, to)),
  ]);
  const byRank = new Map<string, Set<string>>();
  for (const x of [...(seen ?? []), ...(rows ?? [])]) byRank.set(x.rank, new Set([...(byRank.get(x.rank) ?? []), x.code]));
  // A gate waiting for a review after a failed test (it opens again once one of its rank is done) takes the review
  // to its rank, even when another rank has more met (a student at the Summer Gate has met more of N5 than of N4).
  const waiting = (await Promise.all(GATE_RANKS.filter((r) => byRank.has(r)).map(async (r) => ((await gateState(s, r)) === "review" ? r : null)))).find(Boolean);
  const rank = waiting ?? (byRank.size > 1 ? pickRank(await askable(s, byRank), new Map((rows ?? []).map((m) => [`${m.rank}|${m.code}`, m as { due_at: string }])), new Date()) : null) ?? mostMet(byRank);
  if (!rank) return null;
  const met = byRank.get(rank)!;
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

/** The only rank met, or (when the syllabus could not be read) the one with the most met: a review rather than none. */
const mostMet = (byRank: ReadonlyMap<string, ReadonlySet<string>>) => [...byRank].sort((a, b) => b[1].size - a[1].size)[0]?.[0];

/** Of the items met at each rank, those a review can ask about (in the syllabus, and not a kana rule). */
async function askable(s: Session, byRank: ReadonlyMap<string, ReadonlySet<string>>) {
  const { data } = await allRows((from, to) =>
    s.supabase.from("syllabus_items").select("rank, code, kind, how:details->>kind").in("rank", [...byRank.keys()]).order("rank").order("kind").order("code").range(from, to),
  );
  const items = (data ?? []).filter((x) => !(x.kind === "kana" && x.how === "rule"));
  return [...byRank].map(([rank, met]) => ({ rank, codes: items.filter((x) => x.rank === rank && met.has(x.code)).map((x) => x.code as string) }));
}

/** How many items are due for review now, and whether the review is Kappa's notebook (`homework`; not while kana are
 * being learned). Null when the student has met nothing reviewable. */
export async function reviewDue(s: Session): Promise<{ due: number; reviewable: number; homework: boolean } | null> {
  const st = await loadMemoryState(s);
  if (!st) return null;
  const { words, grammar, kana } = reviewables(st.places);
  const codes = [...st.met].filter((c) => words.has(c) || grammar.has(c) || kana.has(c));
  if (!codes.length) return null;
  return { due: pickReview(codes, st.memory, new Date()).dueCount, reviewable: codes.length, homework: !isGated(st).gated };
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
  const [first, below] = await Promise.all([missedAtGate(s, st.rank), belowRank(s, st.rank)]);
  const built = buildReview({ places: st.places, met: st.met, known: below, memory: st.memory, now: new Date(), seed, gated, first });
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
