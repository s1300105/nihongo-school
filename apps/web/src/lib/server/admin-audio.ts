import "server-only";
import { parseCode, townCode } from "@/lib/lesson/code";
import { foundRecordings, holds } from "@/lib/admin-search";
import type { Session } from "@/lib/auth";
import { BUILT_RANKS, type BuiltRank, TOWNS } from "@/lib/journey";
import { searchContent } from "@/lib/server/admin-pages";
import { allRows, MAX_ROWS, must } from "@/lib/server/rows";
import { rankContent, syllabusPlaces } from "@/lib/server/syllabus";
import { speechPath, speechText, type Voice, wordLines } from "@/lib/speech";
import { type AudioIssue, type AudioVerdict, type CheckItem, type Pitch, type Recording, townMadeUp, type TownPlace, townRecordings } from "@/lib/town-audio";

/** What to hear in a town: what a check by machine doubts, everything its lessons play, or what they make up; and,
 * whatever the town, the words of the dictionary. */
export const SHOWS = ["doubt", "all", "made", "words"] as const;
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

/** The ranks' content as the towns play it. */
async function writtenOf(s: Session, rank: BuiltRank): Promise<TownPlace[]> {
  const [contents, places] = await Promise.all([rankContent(s, rank), syllabusPlaces(s)]);
  const placeAt = new Map(places.filter((p) => p.rank === rank).map((p) => [p.seq, p]));
  return contents.flatMap((c) => {
    const p = placeAt.get(c.seq);
    return p ? [{ town: p.town.number, number: p.number, content: c.content }] : [];
  });
}

/** Recordings with their doubts and answers. */
async function withChecks(s: Session, list: readonly Recording[]): Promise<CheckItem[]> {
  const chunks = Array.from({ length: Math.ceil(list.length / MAX_ROWS) }, (_, i) => list.slice(i * MAX_ROWS, (i + 1) * MAX_ROWS));
  const rows = await Promise.all(chunks.map((c) => must(s.supabase.rpc("audio_checks_of", { p_paths: c.map((r) => r.path) }).select(COLUMNS))));
  const known = new Map((rows.flatMap((r) => r.data ?? []) as unknown as Row[]).map((r) => [r.path, r]));
  return list.map((r) => itemOf(r, known.get(r.path)));
}

/** The recordings of what a search finds (lib/admin-search.ts), each once, in the order students meet them: the first
 * `most` of them, and how many there are. What the lessons make up is not among them. */
export async function searchRecordings(s: Session, terms: readonly string[], most: number): Promise<{ items: CheckItem[]; total: number }> {
  if (!terms.length) return { items: [], total: 0 };
  const found = await searchContent(s, terms);
  const out = new Map<string, Recording>();
  for (const rank of BUILT_RANKS) {
    const written = await writtenOf(s, rank);
    for (const { number: town } of TOWNS[rank]) {
      if (!written.some((p) => p.town === town)) continue;
      // (a line found only by what is written with it, a note or another right answer, does not say it)
      const lines = new Set(found.filter((f) => f.rank === rank && f.town === town).flatMap((f) => f.entries.filter((e) => holds([e.ja, e.en ?? ""], terms)).map((e) => speechText(e.said ?? e.ja))));
      for (const r of foundRecordings(townRecordings(rank, written, town), terms, lines))
        if (!out.has(r.path)) out.set(r.path, { ...r, where: parseCode(r.where) ? r.where : `${townCode(rank, town)} ${r.where}` });
    }
  }
  return { items: await withChecks(s, [...out.values()].slice(0, most)), total: out.size };
}

/** The words of the dictionary at a level (5: N5 … 1: N1), which the word quiz says too; most are in no lesson. */
export async function loadWordRecordings(s: Session, jlpt: number): Promise<CheckItem[]> {
  const { data } = await allRows<{ lemma: string; reading: string }>((from, to) => s.supabase.from("vocab").select("lemma, reading").eq("jlpt", jlpt).order("id").range(from, to));
  const lines = wordLines(data.map((v) => ({ label: v.lemma, reading: v.reading })));
  return withChecks(
    s,
    lines.map((l) => ({ path: speechPath(l.text, l.voice), text: l.text, voice: l.voice, ...(l.say === l.text ? {} : { say: l.say }), where: `辞書 N${jlpt}` })),
  );
}

/** The recordings to hear, each with its doubt and its answer, if any. */
export async function loadRecordings(s: Session, rank: BuiltRank, town: number, show: Exclude<Show, "words">): Promise<CheckItem[]> {
  if (show === "doubt") {
    const { data } = await allRows<Row>((from, to) =>
      s.supabase.from("audio_checks").select(COLUMNS).eq("rank", rank).eq("town", town).neq("label", "").order("seq").order("path").range(from, to),
    );
    return data.map((r) => itemOf({ path: r.path, text: r.text, voice: r.voice, where: "" }, r));
  }
  const written = await writtenOf(s, rank);
  if (!written.some((p) => p.town === town)) return [];
  return withChecks(s, show === "made" ? townMadeUp(written, town) : townRecordings(rank, written, town));
}
