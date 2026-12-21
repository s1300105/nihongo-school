import "server-only";
import type { Session } from "@/lib/auth";
import type { Memory } from "@/lib/memory";
import type { PlaceData } from "@/lib/lesson/place";
import { buildGate } from "@/lib/lesson/gate";
import { adminClient } from "./admin";
import { glossaryOf } from "@/lib/syllabus/gloss";
import type { BuiltPlace } from "@/lib/syllabus/content";

/** The ranks that have a gate built (N5's Spring Gate after Tengu's Pass, N4's Summer Gate after the Dream Pass). */
export const GATE_RANKS = ["n5", "n4"] as const;
export type GateRank = (typeof GATE_RANKS)[number];
export const isGateRank = (r: string): r is GateRank => (GATE_RANKS as readonly string[]).includes(r);

/** Whether the caller may take the gate's test now: open, or shut until the rank's last place is done ("places") or
 * until a memory review is done after a fail ("review"). The database decides (gate_state). */
export async function gateState(s: Session, rank: GateRank): Promise<"open" | "places" | "review"> {
  const { data } = await s.supabase.rpc("gate_state", { p_rank: rank });
  return data === "open" || data === "review" ? data : "places";
}

/** The student's tries at a gate, newest first. */
export async function gateRuns(s: Session, rank: GateRank) {
  const { data } = await s.supabase
    .from("gate_runs")
    .select("id, test_id, words, grammar, reading, passed, wrong, missed, xp, coins, created_at")
    .eq("student_id", s.userId)
    .eq("rank", rank)
    .order("created_at", { ascending: false })
    .limit(20);
  return data ?? [];
}

/** A new test for the gate: from the rank's place content, the student's weak items a little more often. */
export async function loadGate(s: Session, rank: GateRank, seed: number) {
  const [{ data: content }, { data: rows }, { data: seen }] = await Promise.all([
    s.supabase.from("syllabus_content").select("content, syllabus_places!inner(seq, rank)").eq("syllabus_places.rank", rank),
    s.supabase.from("item_memory").select("code, stability, last_grade, lapses").eq("student_id", s.userId).eq("rank", rank).range(0, 9999),
    s.supabase.from("item_exposures").select("code, seen").eq("student_id", s.userId).eq("rank", rank).range(0, 9999),
  ]);
  type Row = { content: BuiltPlace; syllabus_places: { seq: number } | { seq: number }[] };
  const places: PlaceData[] = ((content ?? []) as unknown as Row[]).map((r) => ({
    seq: (Array.isArray(r.syllabus_places) ? r.syllabus_places[0] : r.syllabus_places).seq,
    content: r.content,
  }));
  if (!places.length) return null;
  const memory = new Map(((rows ?? []) as (Pick<Memory, "stability" | "last_grade" | "lapses"> & { code: string })[]).map((m) => [m.code, m]));
  const built = buildGate({ rank, places, memory, seed });
  const glossary = glossaryOf(places, rank, new Map((seen ?? []).map((x) => [x.code as string, x.seen as number])));
  // The test is kept on the server (its parts, items and answers), so the result is scored against what was given.
  const { data: test, error } = await adminClient()
    .from("gate_tests")
    .insert({ student_id: s.userId, rank, parts: built.parts, tested: built.tested, answers: built.answers, keys: built.keys })
    .select("id")
    .single();
  if (error || !test) throw new Error(`gate test not saved: ${error?.message}`);
  return { exercises: built.exercises, testId: test.id as string, glossary };
}

/** The questions answered wrong in a finished test, each with its right answer (shown in the result). The tests are
 * read on the server only: a student's own, once finished. */
export async function wrongAnswers(s: Session, testId: string | null, wrong: number[]) {
  if (!testId || !wrong.length) return [];
  const { data } = await adminClient()
    .from("gate_tests")
    .select("answers")
    .eq("id", testId)
    .eq("student_id", s.userId)
    .not("finished_at", "is", null)
    .maybeSingle();
  const answers = ((data?.answers ?? []) as { q: string; a: string }[]);
  return wrong.flatMap((i) => (answers[i]?.a ? [answers[i]] : []));
}
