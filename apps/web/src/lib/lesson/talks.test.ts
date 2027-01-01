import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, type PlaceFile } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { buildAccepts, buildIsRight, buildSaid, type Exercise, talkBefore } from "./build";
import { lessonOrder } from "./order";
import { type BuiltLesson, type PlaceData, standardSeen } from "./place";
import { readsSentence } from "./readable";
import { SET_PRACTICE, shareOut } from "./rules";
import { buildSetLesson, replyForms } from "./set";

/** Talks you answer twice (docs/教材の構成.md, 3.8), with the drafts that wait for the user's check put in. */
const DRAFTS = path.resolve(__dirname, "../../../../../content/drafts");
type Talks = NonNullable<PlaceFile["talks"]>;
const json = <T,>(...at: string[]) => JSON.parse(readFileSync(path.join(DRAFTS, ...at), "utf8")) as T;
const WAITING = path.join(DRAFTS, "talks/n5");
const drafts = existsSync(WAITING) ? readdirSync(WAITING).map((f) => f.replace(".json", "")) : [];

const ORDER = lessonOrder(SET_PRACTICE);
type At = PlaceData & { before: Set<string>; at: string; talks?: Talks; errors: string[] };
const places: At[] = [];
beforeAll(async () => {
  const { tag, places: all } = await offlineTagger("n5");
  for (const [t, n, f] of placeFiles("n5").filter(([t]) => t <= 2)) {
    const p = all.find((x) => x.town === t && x.number === n)!;
    const at = `${t}-${n}`;
    const talks = drafts.includes(at) ? json<{ talks: Talks }>("talks/n5", `${at}.json`).talks : f.talks;
    // (a reply is one of the sentences that wait too: what the place's own lack is added)
    const waiting = drafts.includes(at) ? Object.values(json<Record<string, [string, string][]>>("n5", `${at}.json`)).flat() : [];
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

  it("come 3, 3, 4 and 3 to the lessons with nothing new, or as many as are written, each once, its two questions side by side", () => {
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
        // (fewer than 13 where no more are natural: those there are come, and what they leave is put in order as before)
        const square1 = new Set([...p.before, ...[...p.content.words, ...p.content.grammar].filter((x) => x.lesson <= 2).map((x) => x.code)]);
        const early = Math.min(3, p.content.talks!.filter((t) => readsSentence(t, square1)).length);
        const at = `${p.at} seed ${seed}`;
        expect(counts[2], at).toBe(early);
        counts.forEach((n, i) => expect(n, at).toBeLessThanOrEqual([0, 0, 3, 0, 0, 3, 4, 3][i]));
        expect(met.length, at).toBe(Math.min(p.content.talks!.length, early + 10));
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

  it("takes each thing asked for either way, 「私は」 left out, and a choice the other way round", () => {
    const right = (answer: string, said: string) => expect(replyForms([answer]), said).toContain(said);
    right("カレーを一つください。水も一杯おねがいします。", "カレーを一つおねがいします。水も一杯ください。");
    right("カレーを一つください。水も一杯おねがいします。", "カレーを一つください。水も一杯ください。");
    right("私は甘い物が大好きです。", "甘い物が大好きです。");
    right("これは砂糖ですか、塩ですか。", "これは塩ですか、砂糖ですか。");
    expect(replyForms(["私の飲み物はどれですか。"])).toEqual(["私の飲み物はどれですか。"]);
  });

  it("takes the two ways of asking with the tiles there are, the ください and おねがいします changed over", () => {
    const x = withTalks().flatMap((p) => lessonsOf(p)).flatMap((l) => l.exercises).find((e) => e.kind === "build" && e.cue && e.answer.startsWith("カレーを一つください。"));
    if (x?.kind !== "build") throw new Error("no such reply");
    const said = ["カレー", "を", "一つ", "おねがい", "します", "水", "も", "一杯", "ください"];
    for (const t of said) expect(x.tiles).toContain(t);
    expect(buildIsRight(said, buildAccepts(x))).toBe(true);
    // (and it is shown back as it was said)
    expect(buildSaid(x, said)).toBe("カレーを一つおねがいします。水も一杯ください。");
    const before = [{ name: "Tanuki", ja: "…" }, { name: "You", ja: x.answer }];
    const cue = { ...x.cue!, before };
    expect(talkBefore(cue, [{ x, given: said }])[1].ja).toBe("カレーを一つおねがいします。水も一杯ください。");
    expect(talkBefore(cue, [{ x, given: ["水"] }])[1].ja).toBe(x.answer);
    expect(talkBefore(cue, [{ x, given: undefined }])[1].ja).toBe(x.answer);
  });

  it("has no spare tile that the hint does not rule out: black tea where it says tea, 食べ物 for a sweet thing, a polite すみません", () => {
    for (const p of withTalks())
      for (let seed = 1; seed <= 12; seed++)
        for (const x of lessonsOf(p, seed % 2 === 1, seed).flatMap((l) => l.exercises)) {
          if (x.kind !== "build" || !x.cue) continue;
          const at = `${x.answer} (${x.tiles.join(" ")})`;
          if (/\btea\b/i.test(x.cue.hint) && !/black tea/i.test(x.cue.hint)) expect(x.tiles, at).not.toContain("紅茶");
          if (x.tiles.includes("物")) expect(x.tiles.filter((t) => t !== "物" && t.endsWith("物")), at).toEqual([]);
          expect(x.tiles.length, at).toBeGreaterThan(3);
          if (!x.answer.includes("すみません")) expect(x.tiles, at).not.toContain("すみません");
        }
  }, 60_000);
});
