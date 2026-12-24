import "server-only";
import type { Session } from "@/lib/auth";
import type { BuiltRank } from "@/lib/journey";
import { allRows, MAX_ROWS, must } from "@/lib/server/rows";
import { rankContent, syllabusPlaces } from "@/lib/server/syllabus";
import type { Voice } from "@/lib/speech";
import { type AudioIssue, type AudioVerdict, type CheckItem, type Pitch, type Recording, townMadeUp, townRecordings } from "@/lib/town-audio";

/** What to hear in a town: what a check by machine doubts, everything its lessons play, or what they make up. */
export const SHOWS = ["doubt", "all", "made"] as const;
export type Show = (typeof SHOWS)[number];

type Row = {
  path: string;
  text: string;
  voice: Voice;
  label: string;
  why: string;
  alt_path: string | null;
  pitch: Pitch | null;
  same: string[];
  verdict: AudioVerdict | null;
  issues: AudioIssue[];
  comment: string;
  answered_at: string | null;
};
const COLUMNS = "path, text, voice, label, why, alt_path, pitch, same, verdict, issues, comment, answered_at";

const itemOf = (r: Recording, row: Row | undefined): CheckItem => ({
  ...r,
  ...(row?.label ? { doubt: { label: row.label, why: row.why, altPath: row.alt_path, pitch: row.pitch, same: row.same } } : {}),
  ...(row?.verdict ? { answer: { verdict: row.verdict, issues: row.issues, comment: row.comment }, answeredAt: row.answered_at ?? undefined } : {}),
});

/** How many doubtful recordings each town of a rank has, and how many of them are not answered yet. */
export async function loadDoubtCounts(s: Session, rank: BuiltRank): Promise<Map<number, { all: number; left: number }>> {
  const { data } = await allRows<{ town: number; verdict: string | null }>((from, to) =>
    s.supabase.from("audio_checks").select("town, verdict").eq("rank", rank).neq("label", "").order("path").range(from, to),
  );
  const out = new Map<number, { all: number; left: number }>();
  for (const r of data) {
    const c = out.get(r.town) ?? { all: 0, left: 0 };
    out.set(r.town, { all: c.all + 1, left: c.left + (r.verdict ? 0 : 1) });
  }
  return out;
}

/** The recordings to hear, each with its doubt and its answer, if any. */
export async function loadRecordings(s: Session, rank: BuiltRank, town: number, show: Show): Promise<CheckItem[]> {
  if (show === "doubt") {
    const { data } = await allRows<Row>((from, to) =>
      s.supabase.from("audio_checks").select(COLUMNS).eq("rank", rank).eq("town", town).neq("label", "").order("seq").order("path").range(from, to),
    );
    return data.map((r) => itemOf({ path: r.path, text: r.text, voice: r.voice, where: "" }, r));
  }
  const [contents, places] = await Promise.all([rankContent(s, rank), syllabusPlaces(s)]);
  const placeAt = new Map(places.filter((p) => p.rank === rank).map((p) => [p.seq, p]));
  const written = contents.flatMap((c) => {
    const p = placeAt.get(c.seq);
    return p ? [{ town: p.town.number, number: p.number, content: c.content }] : [];
  });
  if (!written.some((p) => p.town === town)) return [];
  const list = show === "made" ? townMadeUp(written, town) : townRecordings(rank, written, town);
  const chunks = Array.from({ length: Math.ceil(list.length / MAX_ROWS) }, (_, i) => list.slice(i * MAX_ROWS, (i + 1) * MAX_ROWS));
  const rows = await Promise.all(chunks.map((c) => must(s.supabase.rpc("audio_checks_of", { p_paths: c.map((r) => r.path) }).select(COLUMNS))));
  const known = new Map((rows.flatMap((r) => r.data ?? []) as unknown as Row[]).map((r) => [r.path, r]));
  return list.map((r) => itemOf(r, known.get(r.path)));
}
