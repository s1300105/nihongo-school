import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import type { Exercise } from "./build";
import { grammarOf } from "./grammar";
import { lessonOrder, practiceOf } from "./order";
import { type BuiltLesson, type PlaceData, standardSeen } from "./place";
import { buildSetLesson, inSetShape } from "./set";

/** The market town in its fixed shape (the user, 2026-12-25). */
type At = PlaceData & { before: Set<string>; town: number };
const places: At[] = [];
beforeAll(async () => {
  const { tag, places: all } = await offlineTagger("n5");
  for (const [t, n, f] of placeFiles("n5").filter(([t]) => t <= 2)) {
    const p = all.find((x) => x.town === t && x.number === n)!;
    const content = (await buildPlace(p, f, tag, { pictures: pictureCodes(), categories: wordCategories("n5"), ...notesFor("n5"), kanaBefore: kanaBefore(all, p.seq) })).built;
    places.push({ seq: p.seq, town: t, content, before: new Set(all.filter((x) => x.seq < p.seq).flatMap((x) => x.items.map((i) => i.code))) });
  }
}, 60000);

const market = () => places.filter((p) => p.town === 2);
const ORDER = lessonOrder(7);
function lessonsOf(p: At, extra: { firstTime?: boolean; seed?: number; sample?: number; waits?: (i: number) => number } = {}): BuiltLesson[] {
  const { waits = () => 1, ...rest } = extra;
  const at = places.indexOf(p);
  const earlier = places.slice(Math.max(0, at - 8), at);
  const seen = standardSeen(earlier, p.seq);
  const waiting = new Map(earlier.flatMap((q) => [...q.content.words, ...q.content.grammar]).map((x, i) => [x.code, waits(i)] as const));
  return ORDER.map((lesson) => buildSetLesson({ place: p, earlier, back: [], before: p.before, seen, waiting, lesson, firstTime: true, seed: 1, ...rest }));
}
const nameOf = (x: Exercise) => (x.kind === "choice" ? (x.asksReading ? "reading" : "meaning") : x.kind === "build" && x.say ? "heard build" : x.kind);
const made = (x: Exercise) => ["build", "type", "say", "recall"].includes(x.kind);

describe("the market town's fixed shape", { timeout: 60_000 }, () => {
  it("is the market town's alone", () => {
    for (const p of places) expect(inSetShape("n5", p.town, practiceOf(p.content.practice))).toBe(p.town === 2);
    expect(inSetShape("n5", 3, 7)).toBe(false);
    expect(inSetShape("n4", 2, 7)).toBe(false);
  });

  it("asks the same kinds in the same order at every place, whoever the student is", () => {
    const shape = (l: BuiltLesson) => l.exercises.map(nameOf);
    const [first, ...rest] = market().map((p) => lessonsOf(p).slice(2).map(shape));
    for (const r of rest) expect(r).toEqual(first);
    for (const waits of [() => 0, (i: number) => i % 3]) expect(lessonsOf(market()[4], { waits }).slice(2).map(shape)).toEqual(first);
    // (the two that bring the words: the same four steps for each word)
    for (const p of market())
      lessonsOf(p).slice(0, 2).forEach((l, i) => {
        const words = p.content.words.filter((w) => w.lesson === i + 1).length;
        expect(shape(l).slice(0, 4 * words)).toEqual(Array.from({ length: words }, () => ["intro", "meaning", "comprehend", "build"]).flat());
      });
  });

  it("has ten kinds of question, and the cards and the scene to read", () => {
    const kinds = new Set(market().flatMap((p) => lessonsOf(p).flatMap((l) => l.exercises.map(nameOf))));
    expect([...kinds].sort()).toEqual(["build", "comprehend", "fill", "heard build", "intro", "match", "meaning", "reading", "recall", "say", "story", "type"]);
  });

  it("has the student make more of the answers on each square: about 40, 55 and 75 in 100", () => {
    const all = market().map((p) => lessonsOf(p));
    [[0, 3, 40], [3, 6, 55], [6, 10, 75]].forEach(([from, to, aim]) => {
      const xs = all.flatMap((ls) => ls.slice(from, to).flatMap((l) => l.exercises));
      const share = (100 * xs.filter(made).length) / xs.length;
      expect(Math.abs(share - aim)).toBeLessThanOrEqual(3);
    });
  });

  it("has every word of the place made at least once, and asks no word to know only to be written", () => {
    for (const p of market()) {
      const ls = lessonsOf(p);
      const done = new Set(ls.flatMap((l) => l.exercises.flatMap((x, i) => (made(x) ? l.tested[i] : []))));
      expect(p.content.words.filter((w) => !done.has(w.code)).map((w) => w.label)).toEqual([]);
      const know = new Set(places.flatMap((q) => q.content.words).filter((w) => w.tier === "know").map((w) => w.code));
      for (const l of ls) l.exercises.forEach((x, i) => x.kind === "type" && expect(l.tested[i].some((c) => know.has(c))).toBe(false));
    }
  });

  it("first meets new grammar in a sentence whose meaning is asked, and explains it only behind a button", () => {
    for (const [at, p] of places.entries()) {
      if (p.town !== 2) continue;
      lessonsOf(p).forEach((l, i) => {
        const lesson = ORDER[i];
        const fresh = new Set(p.content.grammar.filter((g) => g.lesson === lesson).map((g) => g.code));
        const known = new Set([...p.before, ...p.content.grammar.filter((g) => g.lesson <= lesson).map((g) => g.code)]);
        const g = grammarOf(l.exercises, places.slice(0, at + 1).map((q) => q.content), known, fresh);
        expect(g.of).toHaveLength(l.exercises.length);
        for (const code of fresh) {
          const first = g.of.findIndex((ns) => ns.some((n) => g.notes[n].code === code));
          expect(nameOf(l.exercises[first])).toBe("meaning");
          expect(g.notes.find((n) => n.code === code)).toMatchObject({ isNew: true });
        }
        l.exercises.forEach((x, k) => x.kind === "intro" && expect(g.of[k]).toEqual([]));
      });
    }
  });

  it("is the same for every student but for the questions on earlier places' words", () => {
    const p = market()[3];
    const own = new Set(p.content.words.map((w) => w.code));
    const a = lessonsOf(p);
    const b = lessonsOf(p, { waits: (i) => (i * 7) % 5, sample: 3 });
    a.forEach((l, i) => {
      expect(l.shared).toEqual(b[i].shared);
      expect(l.tested).toHaveLength(l.exercises.length);
      l.exercises.forEach((x, k) => {
        if (l.shared[k]) expect(b[i].exercises[k]).toEqual(x);
        else expect(l.tested[k].some((c) => own.has(c))).toBe(false);
      });
    });
    expect(a.slice(0, 9).every((l) => l.shared.includes(false))).toBe(true);
  });

  it("leaves the cards out of a lesson played again, and nothing in it is everyone's", () => {
    for (const l of lessonsOf(market()[0], { firstTime: false, seed: 2 })) {
      expect(l.exercises.some((x) => x.kind === "intro")).toBe(false);
      expect(l.shared.some(Boolean)).toBe(false);
    }
  });
});
