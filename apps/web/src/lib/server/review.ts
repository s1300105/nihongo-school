import "server-only";
import type { Session } from "@/lib/auth";
import type { ScriptGateData } from "@/components/play/script";
import type { Held } from "@/lib/memory";
import { allKnown, knownFrom } from "@/lib/lesson/script";
import type { PlaceData } from "@/lib/lesson/place";
import { buildReview, dueOf, pickRank, pickReview, reviewables } from "@/lib/lesson/review";
import { entriesIn } from "@/lib/glossary";
import { glossaryOf, notTaughtYet } from "@/lib/syllabus/gloss";
import { GATE_RANKS, gateState, isGateRank } from "./gate";
import { allRows } from "./rows";
import { rankContent, rankItems, syllabusPlaces } from "./syllabus";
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
 * What the memory review works from: the rank with the most due (pickRank), or the rank whose
 * gate waits for a review, that rank's place content, the items met there (in lessons or reviews) and their memory.
 * `want`: the rank the student chose instead, taken when something of it is due. `others`: the other ranks with
 * something due, which the student can choose.
 */
export async function loadMemoryState(s: Session, want?: string) {
  const [{ data: seen }, { data: rows }, gates] = await Promise.all([
    allRows((from, to) => s.supabase.from("item_exposures").select("rank, code, seen").eq("student_id", s.userId).gt("seen", 0).order("rank").order("code").range(from, to)),
    allRows((from, to) => s.supabase.from("item_memory").select("rank, code, due_at, stability, reps, lapses, last_grade, last_review_at, missed_right, missed_on").eq("student_id", s.userId).order("rank").order("code").range(from, to)),
    Promise.all(GATE_RANKS.map(async (r) => ({ rank: r, state: await gateState(s, r) }))),
  ]);
  const byRank = new Map<string, Set<string>>();
  for (const x of [...(seen ?? []), ...(rows ?? [])]) {
    if (!byRank.has(x.rank)) byRank.set(x.rank, new Set());
    byRank.get(x.rank)!.add(x.code);
  }
  // A gate waiting for a review after a failed test (it opens again once one of its rank is done) takes the review
  // to its rank, even when another rank has more met (a student at the Summer Gate has met more of N5 than of N4).
  const waiting = gates.find((g) => g.state === "review" && byRank.has(g.rank))?.rank;
  const now = new Date();
  const memoryOf = new Map((rows ?? []).map((m) => [`${m.rank}|${m.code}`, m as { due_at: string }]));
  const ranks = byRank.size > 1 ? await askable(s, byRank) : [];
  const due = ranks.map((r) => ({ rank: r.rank, due: dueOf(r, memoryOf, now) })).filter((r) => r.due > 0);
  // How often anything has come up so far: it grows with every lesson and review saved, so each review rolls its own dice,
  // and one opened again before it is saved asks the same questions (lib/lesson/resume.ts).
  const answered = (seen ?? []).reduce((n, x) => n + (x.seen as number), 0) + (rows ?? []).reduce((n, x) => n + ((x.reps as number) ?? 0), 0);
  const rank = due.find((r) => r.rank === want)?.rank ?? waiting ?? pickRank(ranks, memoryOf, now) ?? mostMet(byRank);
  if (!rank) return null;
  const met = byRank.get(rank)!;
  const places = [...(await rankContent(s, rank))];
  const memory = new Map(((rows ?? []) as (Held & { rank: string })[]).filter((m) => m.rank === rank).map((m) => [m.code, m]));
  const seenMap = new Map((seen ?? []).filter((x) => x.rank === rank).map((x) => [x.code, x.seen as number]));
  return { rank, met, places, memory, seenMap, others: due.filter((r) => r.rank !== rank), answered };
}

/** The only rank met, or (when the syllabus has none of their items) the one with the most met: a review rather than none. */
const mostMet = (byRank: ReadonlyMap<string, ReadonlySet<string>>) => [...byRank].sort((a, b) => b[1].size - a[1].size)[0]?.[0];

/** Of the items met at each rank, those a review can ask about (in the syllabus, and not a kana rule). */
async function askable(s: Session, byRank: ReadonlyMap<string, ReadonlySet<string>>) {
  return Promise.all(
    [...byRank].map(async ([rank, met]) => ({ rank, codes: (await rankItems(s, rank)).filter((x) => !x.rule && met.has(x.code)).map((x) => x.code) })),
  );
}

/** The rank the review now works from, how many of its items are due, whether the review is Kappa's notebook (`homework`; not while kana are
 * being learned), and the other ranks with something due (`others`). Null when the student has met nothing reviewable. */
export async function reviewDue(s: Session): Promise<{ rank: string; due: number; reviewable: number; homework: boolean; others: { rank: string; due: number }[] } | null> {
  const st = await loadMemoryState(s);
  if (!st) return null;
  const { words, grammar, kana } = reviewables(st.places);
  const codes = [...st.met].filter((c) => words.has(c) || grammar.has(c) || kana.has(c));
  if (!codes.length) return null;
  const first = await missedAtGate(s, st.rank); // (as the review itself: what a failed test missed is due)
  return { rank: st.rank, due: pickReview(codes, st.memory, new Date(), first).dueCount, reviewable: codes.length, homework: !isGated(st).gated, others: st.others };
}

/** How many of a rank's items are due now (what a failed gate missed is). */
export async function dueNow(s: Session, rank: string): Promise<number> {
  const st = await loadMemoryState(s, rank);
  if (!st || st.rank !== rank) return 0; // (nothing due at this rank: the state is of another)
  const { words, grammar, kana } = reviewables(st.places);
  const codes = [...st.met].filter((c) => words.has(c) || grammar.has(c) || kana.has(c));
  return pickReview(codes, st.memory, new Date(), await missedAtGate(s, rank)).dueCount;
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

/** A memory review for this student (of the rank `want`, when they chose one with something due), with the words to tap and, while kana are being learned, the kana gate. */
export async function loadReview(s: Session, want?: string) {
  const st = await loadMemoryState(s, want);
  if (!st) return null;
  const { gated, known } = isGated(st);
  const seed = st.answered;
  const [first, below, road] = await Promise.all([missedAtGate(s, st.rank), belowRank(s, st.rank), gated ? undefined : onTheRoad(s, st.rank)]);
  const built = buildReview({ places: st.places, met: st.met, known: below, memory: st.memory, now: new Date(), seed, gated, first, ...road });
  const glossary = glossaryOf(st.places, st.rank, st.seenMap, undefined, notTaughtYet(st.places, (w) => st.met.has(w.code)));
  const gate: ScriptGateData | null = gated
    ? {
        chars: [...known.chars],
        rules: [...known.rules],
        readings: st.places.flatMap((p) => Object.entries(p.content.readings ?? {})),
        words: glossary.map((e) => [e.label, e.reading || e.label] as [string, string]),
      }
    : null;
  return { rank: st.rank, gated, glossary: entriesIn([built.exercises, built.notes], glossary), gate, ...built };
}

/** Where the student is, for the boxes of Kappa's notebook (lib/lesson/boxes.ts): the places finished (their last lesson
 * is), and how many reviews of the rank came before. */
async function onTheRoad(s: Session, rank: string): Promise<{ finished: Set<number>; turn: number }> {
  const [places, { data: runs }, { count }] = await Promise.all([
    syllabusPlaces(s),
    allRows<{ place_id: string }>((from, to) =>
      s.supabase.from("place_runs").select("place_id").eq("student_id", s.userId).eq("lesson", 3).not("finished_at", "is", null).order("id").range(from, to),
    ),
    s.supabase.from("memory_reviews").select("id", { count: "exact", head: true }).eq("student_id", s.userId).eq("rank", rank),
  ]);
  const done = new Set((runs ?? []).map((r) => r.place_id));
  return { finished: new Set(places.filter((p) => p.rank === rank && done.has(p.id)).map((p) => p.seq)), turn: count ?? 0 };
}

/** Whether an item is taught in a place that teaches kana (Kappa's Pond). */
function inPond(places: PlaceData[], code: string) {
  return places.some((p) => (p.content.kana ?? []).length > 0 && [...p.content.words, ...p.content.grammar].some((i) => i.code === code));
}
