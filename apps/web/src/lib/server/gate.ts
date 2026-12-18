import "server-only";
import type { Session } from "@/lib/auth";
import type { Memory } from "@/lib/memory";
import type { PlaceData } from "@/lib/lesson/place";
import { buildGate } from "@/lib/lesson/gate";
import { glossaryOf } from "@/lib/syllabus/gloss";
import type { BuiltPlace } from "@/lib/syllabus/content";

/** The ranks that have a gate built (N5's Spring Gate, after Tengu's Pass). */
export const GATE_RANKS = ["n5"] as const;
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
    .select("id, words, grammar, reading, passed, missed, xp, coins, created_at")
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
  const built = buildGate({ places, memory, seed });
  const glossary = glossaryOf(places, rank, new Map((seen ?? []).map((x) => [x.code as string, x.seen as number])));
  return { ...built, glossary };
}

/** A readable name for each item code (for the list of what to practise after a test). */
export async function itemNames(s: Session, rank: GateRank, codes: string[]) {
  if (!codes.length) return new Map<string, string>();
  const { data: content } = await s.supabase.from("syllabus_content").select("content, syllabus_places!inner(rank)").eq("syllabus_places.rank", rank);
  const names = new Map<string, string>();
  for (const r of (content ?? []) as unknown as { content: BuiltPlace }[]) {
    for (const w of r.content.words) if (codes.includes(w.code)) names.set(w.code, `${w.label} — ${w.meaning}`);
    for (const g of r.content.grammar) if (codes.includes(g.code)) names.set(g.code, `${g.label} — ${g.explain.split(/(?<=[.:])\s/)[0]}`);
  }
  return names;
}
