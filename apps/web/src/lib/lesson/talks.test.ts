import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, type PlaceFile } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import type { Exercise } from "./build";
import { lessonOrder } from "./order";
import { type BuiltLesson, type PlaceData, standardSeen } from "./place";
import { SET_PRACTICE, shareOut } from "./rules";
import { buildSetLesson, replyForms } from "./set";

/** Talks you answer twice (docs/教材の構成.md, 3.8), with the drafts that wait for the user's check put in. */
const DRAFTS = path.resolve(__dirname, "../../../../../content/drafts");
type Talks = NonNullable<PlaceFile["talks"]>;
const json = <T,>(...at: string[]) => JSON.parse(readFileSync(path.join(DRAFTS, ...at), "utf8")) as T;
const drafts = readdirSync(path.join(DRAFTS, "talks/n5")).map((f) => f.replace(".json", ""));

const ORDER = lessonOrder(SET_PRACTICE);
type At = PlaceData & { before: Set<string>; at: string; talks?: Talks; errors: string[] };
const places: At[] = [];
beforeAll(async () => {
  const { tag, places: all } = await offlineTagger("n5");
  for (const [t, n, f] of placeFiles("n5").filter(([t]) => t <= 2)) {
    const p = all.find((x) => x.town === t && x.number === n)!;
    const at = `${t}-${n}`;
    const talks = drafts.includes(at) ? json<{ talks: Talks }>("talks/n5", `${at}.json`).talks : undefined;
    // (a reply is one of the sentences that wait too: what the place's own lack is added)
    const waiting = talks ? Object.values(json<Record<string, [string, string][]>>("n5", `${at}.json`)).flat() : [];
    const own = new Set(f.sentences!.map(([ja]) => ja));
    const added = (talks ?? []).flatMap((t) => t.turns.map((x) => x[2])).flatMap((ja) => (own.has(ja) ? [] : waiting.filter((s) => s[0] === ja).slice(0, 1)));
    const { built, errors } = await buildPlace(p, { ...f, sentences: [...f.sentences!, ...added], ...(talks ? { talks } : {}) }, tag, { pictures: pictureCodes(), categories: wordCategories("n5"), ...notesFor("n5"), kanaBefore: kanaBefore(all, p.seq) });
    places.push({ at, talks, errors, seq: p.seq, town: t, content: t === 2 ? shareOut(built) : built, before: new Set(all.filter((x) => x.seq < p.seq).flatMap((x) => x.items.map((i) => i.code))) } as At);
  }
}, 60_000);

function lessonsOf(p: At, firstTime = true, seed = 1): BuiltLesson[] {
  const i = places.findIndex((q) => q.at === p.at);
  const earlier = places.slice(Math.max(0, i - 8), i);
  const waiting = new Map(earlier.flatMap((q) => [...q.content.words, ...q.content.grammar]).map((x) => [x.code, 1] as const));
  return ORDER.map((lesson) => buildSetLesson({ place: p, earlier, back: [], before: p.before, seen: standardSeen(earlier, p.seq), waiting, lesson, firstTime, seed }));
}
const cueOf = (x: Exercise | undefined) => (x?.kind === "build" ? x.cue : undefined);
const withTalks = () => places.filter((p) => p.talks);

describe("talks answered twice", { timeout: 60_000 }, () => {
  it("has drafts that pass the content's checks", () => {
    expect(withTalks().length).toBeGreaterThan(0);
    for (const p of withTalks()) expect(p.errors).toEqual([]);
  });

  it("come 3, 3, 4 and 3 to the lessons with nothing new, each once, its two questions side by side", () => {
    for (const p of withTalks())
      for (const [first, seed] of [[true, 1], [true, 5], [false, 7]] as const) {
        const met: string[] = [];
        const counts = lessonsOf(p, first, seed).map((l) => {
          const xs = l.exercises;
          const starts = xs.flatMap((x, i) => (cueOf(x)?.goesOn ? [i] : []));
          for (const i of starts) {
            const [a, b] = [cueOf(xs[i])!, cueOf(xs[i + 1])!];
            expect(b.end).toBeDefined();
            expect(b.before).toEqual([{ name: a.name, ja: a.ja }, { name: "You", ja: (xs[i] as { answer: string }).answer }]);
            met.push(a.scene + a.ja);
          }
          expect(xs.filter((x) => cueOf(x))).toHaveLength(2 * starts.length);
          return starts.length;
        });
        expect(counts, `${p.at} seed ${seed}`).toEqual([0, 0, 3, 0, 0, 3, 4, 3]);
        expect(new Set(met).size).toBe(met.length);
      }
  });

  it("leaves the lessons as long as they are without, and asks a talk's sentence nowhere else in its lesson", () => {
    for (const p of withTalks()) {
      const plain = lessonsOf({ ...p, content: { ...p.content, talks: undefined } } as At);
      lessonsOf(p).forEach((l, i) => {
        expect(l.exercises.length, `${p.at}-${i + 1}`).toBe(plain[i].exercises.length);
        const said = l.exercises.flatMap((x) => (cueOf(x) ? [(x as { answer: string }).answer] : []));
        for (const x of l.exercises) if (x.kind === "build" && !x.cue) expect(said).not.toContain(x.answer);
      });
    }
  });

  it("takes a reply without its opening すみません, and asked for either way", () => {
    expect(replyForms(["すみません、砂糖をおねがいします。"])).toEqual(["すみません、砂糖をおねがいします。", "砂糖をおねがいします。", "すみません、砂糖をください。", "砂糖をください。"]);
    expect(replyForms(["この飴はいくらですか。"])).toEqual(["この飴はいくらですか。"]);
  });
});
