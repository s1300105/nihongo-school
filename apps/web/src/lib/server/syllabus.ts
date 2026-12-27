import "server-only";
import { cache } from "react";
import type { Session } from "@/lib/auth";
import type { PlaceData } from "@/lib/lesson/place";
import type { BuiltCall, BuiltPlace } from "@/lib/syllabus/content";
import { byRankAndSeq } from "@/lib/journey";
import { practiceOf } from "@/lib/lesson/order";
import { inSetShape, NEW_LESSONS, newLessons, shareOut } from "@/lib/lesson/rules";
import { allRows, must } from "./rows";

/**
 * The syllabus is the same for every student (every signed-in user may read it all), so the server keeps what it has
 * read instead of asking for it again on every page. Nothing about a student goes in here.
 *
 * Each request first reads the syllabus's version (one tiny row). The database gives it a new one with every write to
 * the syllabus, however it is made (supabase/migrations/20261222000002_syllabus_version.sql), so new content is on
 * the students' next page, on every server.
 */
const kept = new Map<string, { version: string; rows: Promise<unknown[] | null> }>();

/** The syllabus's version now, read once per request; null when it cannot be read. */
const syllabusVersion = cache(async (s: Session): Promise<string | null> => {
  const { data } = await s.supabase.from("syllabus_version").select("version").maybeSingle();
  return (data?.version as string | undefined) ?? null;
});

/** The rows kept under a key if they are of the current version, or read now. Requests that come while they are being
 * read share the one read. A read that failed is an error for the page, and like an empty one it is not kept: the next
 * page tries again. Without a version (it could not be read) nothing kept is trusted, and nothing is kept. */
async function keep<T>(s: Session, key: string, read: () => Promise<T[] | null>): Promise<readonly T[]> {
  const version = await syllabusVersion(s);
  if (!version) return (await read()) ?? [];
  const hit = kept.get(key);
  if (hit?.version === version) {
    const rows = await hit.rows;
    if (rows?.length) return rows as T[];
  }
  const entry = { version, rows: read() };
  kept.set(key, entry);
  let rows: T[] | null = null;
  try {
    rows = await entry.rows;
  } finally {
    if (!rows?.length && kept.get(key) === entry) kept.delete(key);
  }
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
  practice: number; // lessons of practice alone (lib/lesson/order.ts)
  fresh?: readonly number[]; // the lessons that bring new words, where more than the first two may (lib/lesson/rules.ts)
};

/** Every place of every rank, in order of seq (without its content: a small read). */
export function syllabusPlaces(s: Session): Promise<readonly SyllabusPlace[]> {
  type Town = { number: number; map: string | null; name_en: string };
  type Row = { id: string; seq: number; number: number; scene_en: string; rank: string; syllabus_towns: Town | Town[]; syllabus_items?: { count: number }[] };
  return keep(s, "places", async () => {
    const [{ data: places }, { data: content }] = await Promise.all([
      must(s.supabase.from("syllabus_places").select("id, seq, number, scene_en, rank, syllabus_towns(number, map, name_en), syllabus_items(count)").eq("syllabus_items.kind", "word").order("seq")),
      must(s.supabase.from("syllabus_content").select("place_id, practice:content->practice")),
    ]);
    if (!places || !content) return null;
    const made = new Map(content.map((c) => [c.place_id as string, practiceOf(c.practice)]));
    return (places as unknown as Row[]).map((p) => {
      const town = one(p.syllabus_towns)!;
      return { id: p.id, seq: p.seq, number: p.number, name: p.scene_en, rank: p.rank, town: { number: town.number, map: town.map, name: town.name_en }, hasContent: made.has(p.id), practice: made.get(p.id) ?? 0, ...(inSetShape(p.rank, town.number, made.get(p.id) ?? 0) ? { fresh: NEW_LESSONS.slice(0, newLessons(p.syllabus_items?.[0]?.count ?? 0)) } : {}) };
    });
  });
}

export type RankPlace = PlaceData & { rank: string; name: string; town: string; townNumber: number };

/** A rank's places with their whole content, in order. Shared between requests: read it, never change it. */
export function rankContent(s: Session, rank: string): Promise<readonly RankPlace[]> {
  type Town = { name_en: string; number: number };
  type Place = { seq: number; rank: string; scene_en: string; syllabus_towns: Town | Town[] | null };
  type Row = { content: BuiltPlace; syllabus_places: Place | Place[] };
  return keep(s, `content ${rank}`, async () => {
    const { data } = await must(
      s.supabase.from("syllabus_content").select("content, syllabus_places!inner(seq, rank, scene_en, syllabus_towns(name_en, number))").eq("syllabus_places.rank", rank),
    );
    return (
      (data as unknown as Row[] | null)
        ?.map((r) => {
          const p = one(r.syllabus_places)!;
          const town = one(p.syllabus_towns);
          return { seq: p.seq, content: inSetShape(p.rank, town?.number ?? 0, practiceOf(r.content.practice)) ? shareOut(r.content) : r.content, rank: p.rank, name: p.scene_en, town: town?.name_en ?? "", townNumber: town?.number ?? 0 };
        })
        .sort((a, b) => a.seq - b.seq) ?? null
    );
  });
}

/** The whole content of every rank that has any, in the order the places are walked. */
export async function allContent(s: Session): Promise<RankPlace[]> {
  const ranks = [...new Set((await syllabusPlaces(s)).filter((p) => p.hasContent).map((p) => p.rank))];
  return (await Promise.all(ranks.map((r) => rankContent(s, r)))).flat().sort(byRankAndSeq);
}

export type PlaceTalk = { placeId: string; call: BuiltCall; rank: string; seq: number; town: string };

/** Every phone call (or every meeting on the road), with the town it belongs to. */
export function placeTalks(s: Session, kind: "call" | "meet"): Promise<readonly PlaceTalk[]> {
  type Town = { name_en: string };
  type Place = { rank: string; seq: number; syllabus_towns: Town | Town[] | null };
  type Row = { place_id: string; call: BuiltCall | null; syllabus_places: Place | Place[] };
  return keep(s, `talks ${kind}`, async () => {
    const { data } = await must(
      s.supabase.from("syllabus_content").select(`place_id, call:content->${kind}, syllabus_places!inner(rank, seq, syllabus_towns(name_en))`).not(`content->${kind}`, "is", null),
    );
    return (
      (data as unknown as Row[] | null)?.flatMap((r) => {
        const p = one(r.syllabus_places);
        return r.call && p ? [{ placeId: r.place_id, call: r.call, rank: p.rank, seq: p.seq, town: one(p.syllabus_towns)?.name_en ?? "" }] : [];
      }) ?? null
    );
  });
}

export type RankItem = { code: string; /** The place that teaches it. */ seq: number | null; /** A kana rule, which no review asks about. */ rule: boolean };

/** Every item (word, grammar point, kana) of a rank. */
export function rankItems(s: Session, rank: string): Promise<readonly RankItem[]> {
  type Row = { code: string; kind: string; how: string | null; syllabus_places: { seq: number } | { seq: number }[] | null };
  return keep(s, `items ${rank}`, async () => {
    const { data } = await allRows((from, to) =>
      s.supabase.from("syllabus_items").select("code, kind, how:details->>kind, syllabus_places(seq)").eq("rank", rank).order("kind").order("code").range(from, to),
    );
    return (data as unknown as Row[] | null)?.map((x) => ({ code: x.code, seq: one(x.syllabus_places)?.seq ?? null, rule: x.kind === "kana" && x.how === "rule" })) ?? null;
  });
}
