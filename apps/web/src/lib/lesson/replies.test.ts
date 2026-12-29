import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, type PlaceFile } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import type { Exercise } from "./build";
import { lessonOrder } from "./order";
import { type BuiltLesson, type PlaceData, standardSeen } from "./place";
import { SET_PRACTICE, shareOut } from "./rules";
import { buildSetLesson, withoutOpener } from "./set";

/** Answers given as replies (docs/教材の構成.md, 3.8), with the drafts that wait for the user's check put in. */
const DRAFTS = path.resolve(__dirname, "../../../../../content/drafts");
type Replies = NonNullable<PlaceFile["replies"]>;
const json = <T,>(...at: string[]) => JSON.parse(readFileSync(path.join(DRAFTS, ...at), "utf8")) as T;
const drafts = readdirSync(path.join(DRAFTS, "replies/n5")).map((f) => f.replace(".json", ""));

const ORDER = lessonOrder(SET_PRACTICE);
type At = PlaceData & { before: Set<string>; at: string; replies?: Replies; errors: string[] };
const places: At[] = [];
beforeAll(async () => {
  const { tag, places: all } = await offlineTagger("n5");
  for (const [t, n, f] of placeFiles("n5").filter(([t]) => t <= 2)) {
    const p = all.find((x) => x.town === t && x.number === n)!;
    const at = `${t}-${n}`;
    const replies = drafts.includes(at) ? json<{ replies: Replies }>("replies/n5", `${at}.json`).replies : undefined;
    // (a reply is one of the sentences that wait too: what the place's own lack is added)
    const waiting = replies ? Object.values(json<Record<string, [string, string][]>>("n5", `${at}.json`)).flat() : [];
    const own = new Set(f.sentences!.map(([ja]) => ja));
    const added = (replies ?? []).flatMap(([ja]) => (own.has(ja) ? [] : waiting.filter((s) => s[0] === ja).slice(0, 1)));
    const { built, errors } = await buildPlace(p, { ...f, sentences: [...f.sentences!, ...added], ...(replies ? { replies } : {}) }, tag, { pictures: pictureCodes(), categories: wordCategories("n5"), ...notesFor("n5"), kanaBefore: kanaBefore(all, p.seq) });
    places.push({ at, replies, errors, seq: p.seq, town: t, content: t === 2 ? shareOut(built) : built, before: new Set(all.filter((x) => x.seq < p.seq).flatMap((x) => x.items.map((i) => i.code))) } as At);
  }
}, 60_000);

function lessonsOf(p: At, firstTime = true, seed = 1): BuiltLesson[] {
  const i = places.indexOf(p);
  const earlier = places.slice(Math.max(0, i - 8), i);
  const waiting = new Map(earlier.flatMap((q) => [...q.content.words, ...q.content.grammar]).map((x) => [x.code, 1] as const));
  return ORDER.map((lesson) => buildSetLesson({ place: p, earlier, back: [], before: p.before, seen: standardSeen(earlier, p.seq), waiting, lesson, firstTime, seed }));
}
const cuesOf = (x: Exercise) => (x.kind === "build" || x.kind === "type" ? (x.cue ? [x.cue] : []) : x.kind === "say" ? x.items.flatMap((i) => i.cue ?? []) : []);

describe("answers given as replies", { timeout: 60_000 }, () => {
  it("has drafts that pass the content's checks", () => {
    for (const p of places.filter((p) => p.replies)) expect(p.errors).toEqual([]);
  });

  it("come only in the last lesson of squares 1 and 2 and both of square 3, several in each", () => {
    for (const p of places.filter((p) => p.replies))
      for (const [first, seed] of [[true, 1], [false, 7]] as const)
        for (const [i, l] of lessonsOf(p, first, seed).entries()) {
          const asked = l.exercises.filter((x) => x.kind === "build" || x.kind === "type").flatMap(cuesOf);
          // (lesson 8 asks mostly the earlier places' sentences, which have no lines yet)
          if ([3, 6, 7, 8].includes(i + 1)) expect(asked.length, `${p.at}-${i + 1}`).toBeGreaterThanOrEqual(first && i + 1 !== 8 ? 2 : 1);
          else expect(l.exercises.flatMap(cuesOf)).toEqual([]);
          for (const x of l.exercises) if (x.kind === "build" && x.say) expect(x.cue).toBeUndefined();
        }
  });

  it("takes a reply without its opening すみません too", () => {
    expect(withoutOpener(["すみません、砂糖をおねがいします。"])).toEqual(["すみません、砂糖をおねがいします。", "砂糖をおねがいします。"]);
    expect(withoutOpener(["砂糖をください。"])).toEqual(["砂糖をください。"]);
  });

  it("does not give the first time's questions a line twice", () => {
    for (const p of places.filter((p) => p.replies)) {
      const said = lessonsOf(p).flatMap((l) => l.exercises.flatMap((x) => (x.kind === "build" || x.kind === "type" ? cuesOf(x).map((c) => `${c.scene} ${c.ja} ${c.hint}`) : [])));
      expect(new Set(said).size).toBe(said.length);
    }
  });
});
