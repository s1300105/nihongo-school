import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Review, Shown } from "@/lib/admin-review";
import type { Session } from "@/lib/auth";
import { BUILT_RANKS } from "@/lib/journey";
import { allRows } from "@/lib/server/rows";
import { rankContent, syllabusPlaces, type SyllabusPlace } from "@/lib/server/syllabus";
import { SPEAKER } from "@/lib/lesson/place";
import type { PlaceFile } from "@/lib/syllabus/content";
import { type Answer, answerOf, DRAFT, type DraftFile, draftTalks, draftWords, TALK, placeWords, tally, type Tally, type WordSentences } from "@/lib/sentence-check";

/** The drafts are read from the repository's files, not the database: next.config.ts takes them along to the server. */
const DRAFTS = path.join(process.cwd(), "../../content/drafts");

const missing = (e: unknown) => (e as NodeJS.ErrnoException).code === "ENOENT";

/** The places of a rank with a draft, by "<town>-<place>". */
async function draftFiles(rank: string): Promise<string[]> {
  try {
    return (await readdir(path.join(DRAFTS, rank))).flatMap((f) => /^(\d+-\d+)\.json$/.exec(f)?.[1] ?? []);
  } catch (e) {
    if (missing(e)) return [];
    throw e;
  }
}
const readJson = async <T,>(dir: string, at: string) => JSON.parse(await readFile(path.join(DRAFTS, dir, `${at}.json`), "utf8")) as T;

type Kept = Pick<Review, "verdict" | "issues" | "comment" | "resolved"> & { place_id: string; item: string; shown: Partial<Shown> };
/** The answers kept under a prefix, of one place or of all. */
async function answers(s: Session, prefix: string, placeId?: string): Promise<Map<string, Kept>> {
  const { data } = await allRows<Kept>((from, to) => {
    const q = s.supabase.from("content_reviews").select("place_id, item, verdict, issues, comment, resolved, shown").like("item", `${prefix}%`);
    return (placeId ? q.eq("place_id", placeId) : q).order("place_id").order("item").range(from, to);
  });
  return new Map(data.map((r) => [`${r.place_id} ${r.item}`, r]));
}

export type CheckPlace = { place: SyllabusPlace; words: WordSentences[]; tally: Tally; answers: Record<string, Answer> };

function checked(place: SyllabusPlace, words: WordSentences[], kept: Map<string, Kept>): CheckPlace {
  const found: Record<string, Answer> = {};
  for (const x of words.flatMap((w) => w.sentences)) {
    const a = answerOf(x, kept.get(`${place.id} ${x.item}`));
    if (a) found[x.item] = a;
  }
  return { place, words, answers: found, tally: tally(words, (x) => found[x.item]) };
}

/** Every place with a draft of sentences, or of talks, in the order walked, with how far its check is. */
export async function loadDrafts(s: Session, set: "draft" | "talk" = "draft"): Promise<CheckPlace[]> {
  const talks = set === "talk";
  const files = (await Promise.all(BUILT_RANKS.map(async (rank) => (await draftFiles(talks ? `talks/${rank}` : rank)).map((at) => ({ rank, at }))))).flat();
  if (!files.length) return [];
  const [places, kept] = await Promise.all([syllabusPlaces(s), answers(s, talks ? TALK : DRAFT)]);
  const out = await Promise.all(
    files.map(async ({ rank, at }) => {
      const place = places.find((p) => p.rank === rank && `${p.town.number}-${p.number}` === at);
      if (!place) return [];
      const contents = await rankContent(s, rank);
      const content = contents.find((c) => c.seq === place.seq)?.content;
      const words = talks
        ? draftTalks(await readJson<Pick<PlaceFile, "talks">>(`talks/${rank}`, at), (who) => SPEAKER[who] ?? who, new Map(content?.sentences.map((x) => [x.ja, x.en])))
        : draftWords(await readJson<DraftFile>(rank, at), content?.words);
      return [checked(place, words, kept)];
    }),
  );
  const order = (p: SyllabusPlace) => BUILT_RANKS.findIndex((r) => r === p.rank) * 100000 + p.seq;
  return out.flat().sort((a, b) => order(a.place) - order(b.place));
}

/** The sentences a place's lessons hold now. */
export async function loadPlaceSentences(s: Session, place: SyllabusPlace): Promise<CheckPlace | null> {
  const [contents, kept] = await Promise.all([rankContent(s, place.rank), answers(s, "sentence:", place.id)]);
  const content = contents.find((c) => c.seq === place.seq)?.content;
  return content ? checked(place, placeWords(content), kept) : null;
}
