import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, type BuiltPlace } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { type Exercise, isGraded } from "./build";
import { lessonName, lessonOrder, practiceOf, squaresOf } from "./order";
import { type BuiltLesson, type PlaceData, standardSeen } from "./place";
import { inSetShape, NEW_LESSONS, NEW_POINTS, NEW_SCREENS, NEW_WORDS, newLessons, PAST, SAME_KIND, shareOut } from "./rules";
import { buildSetLesson } from "./set";

/** The rules of docs/教材の構成.md, 3.6 (the user, 2026-12-27), on every lesson they hold for. */
type At = PlaceData & { town: number; number: number; before: Set<string>; lessons: BuiltLesson[] };
const all: At[] = [];
const ORDER = lessonOrder(7);
beforeAll(async () => {
  const { tag, places } = await offlineTagger("n5");
  for (const [town, number, f] of placeFiles("n5").filter(([t]) => t <= 2)) {
    const p = places.find((x) => x.town === town && x.number === number)!;
    const { built } = await buildPlace(p, f, tag, { pictures: pictureCodes(), categories: wordCategories("n5"), ...notesFor("n5"), kanaBefore: kanaBefore(places, p.seq) });
    const ruled = inSetShape("n5", town, practiceOf(built.practice));
    all.push({ seq: p.seq, town, number, content: ruled ? shareOut(built) : built, before: new Set(places.filter((x) => x.seq < p.seq).flatMap((x) => x.items.map((i) => i.code))), lessons: [] });
  }
  for (const [at, p] of all.entries()) {
    if (p.town !== 2) continue;
    const earlier = all.slice(Math.max(0, at - 8), at);
    const waiting = new Map(earlier.flatMap((q) => [...q.content.words, ...q.content.grammar]).map((x) => [x.code, 1] as const));
    p.lessons = ORDER.map((lesson) => buildSetLesson({ place: p, earlier, back: [], before: p.before, seen: standardSeen(earlier, p.seq), waiting, lesson, firstTime: true, seed: 1 }));
  }
}, 60_000);

const ruled = () => all.filter((p) => p.town === 2);
const newIn = (p: At, i: number) => p.content.words.filter((w) => w.lesson === ORDER[i]);
const kindOf = (x: Exercise) => (x.kind === "choice" ? x.label : x.kind === "build" && x.say ? "heard build" : x.kind);

describe("the rules of a place's lessons", () => {
  it("brings at most four new words a lesson, evenly, and none on the last square", () => {
    expect(ruled()).toHaveLength(9);
    for (const p of ruled()) {
      const sizes = ORDER.map((_, i) => newIn(p, i).length);
      const used = sizes.filter(Boolean);
      expect(used).toHaveLength(newLessons(p.content.words.length));
      expect(Math.max(...used)).toBeLessThanOrEqual(NEW_WORDS);
      expect(Math.max(...used) - Math.min(...used)).toBeLessThanOrEqual(1);
      // (every square ends with a lesson of nothing new)
      for (const square of squaresOf(7)) expect(newIn(p, ORDER.indexOf(square.at(-1)!))).toEqual([]);
      for (const lesson of squaresOf(7).at(-1)!) expect(newIn(p, ORDER.indexOf(lesson))).toEqual([]);
    }
  });

  it("brings one new grammar point a lesson, but where the words have no sentence without a second", () => {
    const two = ruled().flatMap((p) => ORDER.flatMap((l, i) => (p.content.grammar.filter((g) => g.lesson === l).length > NEW_POINTS ? [`${p.town}-${p.number}-${i + 1}`] : [])));
    // (一つ: ください and 〜つ; 買う: 〜ます and を)
    expect(two).toEqual(["2-3-1", "2-9-1"]);
  });

  it("moves a point its lesson's words can do without to the next lesson", () => {
    const words = Array.from({ length: 8 }, (_, i) => ({ code: `V${i}`, lesson: i < 4 ? 1 : 2 }));
    const sentence = (w: string, g: string) => ({ ja: w + g, words: [w], grammar: g ? [[g]] : [] });
    const of = (gs: string[]) => ({ words, grammar: [{ code: "G1", lesson: 1 }, { code: "G2", lesson: 1 }], sentences: words.flatMap((w) => gs.map((g, i) => ({ ...sentence(w.code, g), ja: `${w.code}${i}` }))) }) as unknown as BuiltPlace;
    expect(shareOut(of(["G1", "G1", "G2"])).grammar.map((g) => g.lesson)).toEqual([1, 2]);
    expect(shareOut(of(["G1", "G2"])).grammar.map((g) => g.lesson)).toEqual([1, 1]);
  });

  it("shows on a word's card no sentence with words of a later lesson", () => {
    for (const p of ruled())
      for (const w of p.content.words)
        for (const m of w.more ?? []) {
          const s = p.content.sentences.find((x) => x.ja === m.ja);
          for (const c of s?.words ?? []) expect(p.content.words.find((x) => x.code === c)?.lesson ?? 0, m.ja).toBeLessThanOrEqual(w.lesson);
        }
  });

  it("asks each new word four times or more in its lesson, once at least after other words came", () => {
    for (const p of ruled())
      p.lessons.forEach((l, i) => {
        for (const w of newIn(p, i)) {
          const card = l.exercises.findIndex((x) => x.kind === "intro" && x.phrase.code === w.code);
          const asked = l.exercises.flatMap((x, k) => (k > card && (l.tested[k].includes(w.code) || (x.kind === "match" && x.pairs.some((y) => y.code === w.code))) ? [k - card] : []));
          expect(asked.length, `${w.label} in 2-${p.number}-${i + 1}`).toBeGreaterThanOrEqual(4);
          expect(asked.at(-1), w.label).toBeGreaterThan(3);
        }
      });
  });

  it("goes back over earlier places in 20, 30 and 40 of 100 questions of a lesson with nothing new", () => {
    for (const p of ruled())
      squaresOf(7).forEach((square, at) => {
        for (const lesson of square) {
          const i = ORDER.indexOf(lesson);
          const l = p.lessons[i];
          const asked = l.exercises.filter(isGraded).length;
          const past = l.shared.filter((s) => !s).length;
          if (newIn(p, i).length) expect(past).toBe(3);
          else expect(Math.abs((100 * past) / asked - PAST[at]), `2-${p.number}-${i + 1}`).toBeLessThanOrEqual(2);
        }
      });
  });

  it("asks no more than four questions of one kind in a row, in no more than thirty screens", () => {
    for (const p of ruled())
      p.lessons.forEach((l, i) => {
        let run = 0;
        l.exercises.forEach((x, k) => {
          run = k && kindOf(x) === kindOf(l.exercises[k - 1]) ? run + 1 : 1;
          expect(run, `2-${p.number}-${i + 1}, screen ${k + 1}`).toBeLessThanOrEqual(SAME_KIND);
        });
        if (newIn(p, i).length) expect(l.exercises.length).toBeLessThanOrEqual(NEW_SCREENS);
      });
  });

  it("calls a lesson with new words by its number alone on the map", () => {
    expect(ORDER.map((l) => lessonName(l, 7, NEW_LESSONS.slice(0, 3)))).toEqual([null, null, "Read", null, "Fill the gap", "Build sentences", "Longer reading", "Longer listening", "Speak and write", null]);
  });
});
