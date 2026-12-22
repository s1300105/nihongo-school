import "server-only";
import type { Session } from "@/lib/auth";
import type { PlaceData } from "@/lib/lesson/place";
import type { BuiltCall, BuiltPlace } from "@/lib/syllabus/content";
import { allRows } from "./rows";

/**
 * The syllabus is the same for every student (every signed-in user may read it all), so the server keeps what it has
 * read for a few minutes instead of asking the database again on every page. Nothing about a student goes in here.
 * New content put in the database reaches students within KEEP_MS. The admin's content pages read the database
 * directly (lib/server/admin-pages.ts), so a change shows there at once.
 */
export const KEEP_MS = 5 * 60_000;

const kept = new Map<string, { at: number; rows: Promise<unknown[] | null> }>();

/** The rows kept under a key, or read now. Requests that come while they are being read share the one read. A read
 * that failed, or came back empty, is not kept: the next page tries again. */
async function keep<T>(key: string, read: () => Promise<T[] | null>): Promise<readonly T[]> {
  const hit = kept.get(key);
  if (hit && Date.now() - hit.at < KEEP_MS) {
    const rows = await hit.rows;
    if (rows?.length) return rows as T[];
  }
  const entry = { at: Date.now(), rows: read().catch(() => null) };
  kept.set(key, entry);
  const rows = await entry.rows;
  if (!rows?.length && kept.get(key) === entry) kept.delete(key);
  return rows ?? [];
}

/** For tests: forget everything kept. */
export const forgetSyllabus = () => kept.clear();

/** An embedded one-to-one row comes as an object, or as a list of one. */
const one = <T>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? (x[0] ?? null) : (x ?? null));

export type SyllabusPlace = {
  id: string;
  seq: number;
  number: number;
  name: string;
  rank: string;
  town: { number: number; map: string | null; name: string };
  hasContent: boolean;
};

/** Every place of every rank, in order of seq (without its content: a small read). */
export function syllabusPlaces(s: Session): Promise<readonly SyllabusPlace[]> {
  type Town = { number: number; map: string | null; name_en: string };
  type Row = { id: string; seq: number; number: number; scene_en: string; rank: string; syllabus_towns: Town | Town[] };
  return keep("places", async () => {
    const [{ data: places }, { data: content }] = await Promise.all([
      s.supabase.from("syllabus_places").select("id, seq, number, scene_en, rank, syllabus_towns(number, map, name_en)").order("seq"),
      s.supabase.from("syllabus_content").select("place_id"),
    ]);
    if (!places || !content) return null;
    const made = new Set(content.map((c) => c.place_id as string));
    return (places as unknown as Row[]).map((p) => {
      const town = one(p.syllabus_towns)!;
      return { id: p.id, seq: p.seq, number: p.number, name: p.scene_en, rank: p.rank, town: { number: town.number, map: town.map, name: town.name_en }, hasContent: made.has(p.id) };
    });
  });
}

export type RankPlace = PlaceData & { rank: string; name: string; town: string };

/** A rank's places with their whole content, in order. Shared between requests: read it, never change it. */
export function rankContent(s: Session, rank: string): Promise<readonly RankPlace[]> {
  type Town = { name_en: string };
  type Place = { seq: number; rank: string; scene_en: string; syllabus_towns: Town | Town[] | null };
  type Row = { content: BuiltPlace; syllabus_places: Place | Place[] };
  return keep(`content ${rank}`, async () => {
    const { data } = await s.supabase
      .from("syllabus_content")
      .select("content, syllabus_places!inner(seq, rank, scene_en, syllabus_towns(name_en))")
      .eq("syllabus_places.rank", rank);
    return (
      (data as unknown as Row[] | null)
        ?.map((r) => {
          const p = one(r.syllabus_places)!;
          return { seq: p.seq, content: r.content, rank: p.rank, name: p.scene_en, town: one(p.syllabus_towns)?.name_en ?? "" };
        })
        .sort((a, b) => a.seq - b.seq) ?? null
    );
  });
}

/** The whole content of every rank that has any. */
export async function allContent(s: Session): Promise<RankPlace[]> {
  const ranks = [...new Set((await syllabusPlaces(s)).filter((p) => p.hasContent).map((p) => p.rank))];
  return (await Promise.all(ranks.map((r) => rankContent(s, r)))).flat();
}

export type PlaceTalk = { placeId: string; call: BuiltCall; seq: number; place: string };

/** Every phone call (or every meeting on the road), with the place it belongs to. */
export function placeTalks(s: Session, kind: "call" | "meet"): Promise<readonly PlaceTalk[]> {
  type Place = { seq: number; scene_en: string };
  type Row = { place_id: string; call: BuiltCall | null; syllabus_places: Place | Place[] };
  return keep(`talks ${kind}`, async () => {
    const { data } = await s.supabase
      .from("syllabus_content")
      .select(`place_id, call:content->${kind}, syllabus_places!inner(seq, scene_en)`)
      .not(`content->${kind}`, "is", null);
    return (
      (data as unknown as Row[] | null)?.flatMap((r) => {
        const p = one(r.syllabus_places);
        return r.call && p ? [{ placeId: r.place_id, call: r.call, seq: p.seq, place: p.scene_en }] : [];
      }) ?? null
    );
  });
}

export type RankItem = { code: string; /** The place that teaches it. */ seq: number | null; /** A kana rule, which no review asks about. */ rule: boolean };

/** Every item (word, grammar point, kana) of a rank. */
export function rankItems(s: Session, rank: string): Promise<readonly RankItem[]> {
  type Row = { code: string; kind: string; how: string | null; syllabus_places: { seq: number } | { seq: number }[] | null };
  return keep(`items ${rank}`, async () => {
    const { data } = await allRows((from, to) =>
      s.supabase.from("syllabus_items").select("code, kind, how:details->>kind, syllabus_places(seq)").eq("rank", rank).order("kind").order("code").range(from, to),
    );
    return (data as unknown as Row[] | null)?.map((x) => ({ code: x.code, seq: one(x.syllabus_places)?.seq ?? null, rule: x.kind === "kana" && x.how === "rule" })) ?? null;
  });
}
