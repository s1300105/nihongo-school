import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, type BuiltPlace } from "@/lib/syllabus/content";
import { earlierPlaces, kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { type Exercise, isGraded } from "./build";
import { explainedAt, names } from "./explain";
import { grammarOf, hiddenFrom } from "./grammar";
import { lessonOrder, squaresOf } from "./order";
import { type BuiltLesson, type PlaceData, standardSeen } from "./place";
import { inSetShape, NEW_SCREENS, NEW_WORDS, SAME_KIND, SET_PRACTICE, shareOut, taughtBy } from "./rules";
import { buildSetLesson } from "./set";

/** What was decided at the market town holds for every town but the first (the user, 2026-12-31). The market town's own
 * numbers are in rules.test.ts. */
type At = PlaceData & { name: string; town: number; before: Set<string>; earlier: PlaceData[]; order: number[]; lessons: BuiltLesson[] };
const kindOf = (x: Exercise) => (x.kind === "choice" ? (x.asksReading ? "reading" : "meaning") : x.kind === "build" && x.say ? "heard build" : x.kind);

/** One file for each rank, so that they run side by side. */
export const shapesOf = (rank: "n5" | "n4") => describe(`the lessons of ${rank}, but its first town's and the market town's`, () => {
  const all: At[] = [];
  const ruled = () => all.filter((p) => p.lessons.length);
  beforeAll(async () => {
    const { tag, places } = await offlineTagger(rank);
    const below = rank === "n4" ? earlierPlaces("n4").places.flatMap((p) => p.items.map((i) => i.code)) : [];
    for (const [town, n, f] of placeFiles(rank)) {
      const p = places.find((x) => x.town === town && x.number === n)!;
      const { built } = await buildPlace(p, f, tag, { pictures: pictureCodes(), categories: wordCategories(rank), ...notesFor(rank), kanaBefore: kanaBefore(places, p.seq) });
      const set = inSetShape(rank, town, built.practice);
      expect(set).toBe(rank === "n4" || town > 1);
      const content: BuiltPlace = set ? shareOut(built) : built;
      all.push({ seq: p.seq, name: `${rank}-${town}-${n}`, town, content, before: new Set([...below, ...places.filter((x) => x.seq < p.seq).flatMap((x) => x.items.map((i) => i.code))]), earlier: [], order: lessonOrder(content.practice), lessons: [] });
    }
    for (const [at, p] of all.entries()) {
      if (rank === "n5" && p.town <= 2) continue;
      p.earlier = all.slice(Math.max(0, at - 8), at);
      const waiting = new Map(p.earlier.flatMap((q) => [...q.content.words, ...q.content.grammar]).map((x) => [x.code, 1] as const));
      p.lessons = p.order.map((lesson) => buildSetLesson({ place: p, earlier: p.earlier, back: [], before: p.before, seen: standardSeen(p.earlier, p.seq), waiting, lesson, firstTime: true, seed: 1 }));
    }
  }, 90_000);

  it("are eight on three squares at Town 3, three to five on one square elsewhere, and end with the scene", () => {
    for (const p of ruled()) {
      const full = rank === "n5" && p.town === 3;
      if (full) expect(p.content.practice).toBe(SET_PRACTICE);
      else expect(p.order.length, p.name).toBeGreaterThanOrEqual(3);
      expect(p.order.length, p.name).toBeLessThanOrEqual(full ? 8 : 5);
      expect(squaresOf(p.content.practice)).toHaveLength(full ? 3 : 1);
      expect(p.lessons.at(-1)!.exercises.some((x) => x.kind === "story"), p.name).toBe(p.content.dialogue.length > 0);
    }
  });

  it("bring every word once, four at the most in a lesson, and none in the last", () => {
    for (const p of ruled()) {
      const cards = p.lessons.map((l) => l.exercises.flatMap((x) => (x.kind === "intro" ? [x.phrase.code!] : [])));
      expect(cards.flat().sort(), p.name).toEqual(p.content.words.map((w) => w.code).sort());
      for (const c of cards) expect(c.length, p.name).toBeLessThanOrEqual(NEW_WORDS);
      expect(cards.at(-1)).toEqual([]);
    }
  });

  it("ask no more than two questions of one kind in a row, have the student speak and write, and are not long", () => {
    for (const p of ruled())
      p.lessons.forEach((l, i) => {
        const kinds = l.exercises.map(kindOf);
        kinds.forEach((k, j) => expect(j >= SAME_KIND && kinds.slice(j - SAME_KIND, j).every((x) => x === k), `${p.name}-${i + 1}, ${j + 1}`).toBe(false));
        // (the rank's first lesson has too few words to be said from English alone: they are matched)
        const speaks = p === ruled()[0] && !i ? ["say", "type"] : ["recall", "say", "type"];
        expect(speaks.filter((k) => !kinds.some((x) => x === k)), `${p.name}-${i + 1}`).toEqual([]);
        expect(kinds.length, p.name).toBeLessThanOrEqual(NEW_SCREENS);
        for (const x of l.exercises) if ("options" in x) expect(x.options.length, p.name).toBeGreaterThan(x.kind === "choice" && x.asksReading ? 1 : 2); // (電車's しゃ or くるま)
      });
  });

  it("ask each word to use four times or more through the place, and test nothing before it is shown", () => {
    for (const p of ruled()) {
      const asked = new Map<string, number>();
      const own = new Set(p.content.words.map((w) => w.code));
      const shown = new Set<string>();
      p.lessons.forEach((l, i) =>
        l.exercises.forEach((x, k) => {
          if (x.kind === "intro") shown.add(x.phrase.code!);
          for (const c of l.tested[k]) {
            if (own.has(c)) expect(shown.has(c), `${p.name}-${i + 1} ${c}`).toBe(true);
            asked.set(c, (asked.get(c) ?? 0) + 1);
          }
          if (x.kind === "recall" && isGraded(x)) for (const y of x.items) for (const w of p.content.words) if (w.label === y.text) asked.set(w.code, (asked.get(w.code) ?? 0) + 1);
        }),
      );
      expect(p.content.words.filter((w) => w.tier !== "know" && (asked.get(w.code) ?? 0) < 4).map((w) => w.label), p.name).toEqual([]);
    }
  });

  it("meet each new point in a sentence, and explain it with no word of a later lesson", () => {
    const bad: string[] = [];
    for (const p of ruled()) {
      const before = all.filter((q) => q.seq < p.seq);
      const labels = before.flatMap((q) => q.content.words.map((w) => w.label));
      p.order.forEach((lesson, i) => {
        const { exercises } = p.lessons[i];
        const known = new Set([...p.before, ...p.content.grammar.filter((g) => taughtBy(g.lesson, lesson)).map((g) => g.code)]);
        const fresh = new Set(p.content.grammar.filter((g) => g.lesson === lesson).map((g) => g.code));
        const later = p.content.words.filter((w) => !taughtBy(w.lesson, lesson));
        const of = (own: BuiltPlace, hidden?: ReturnType<typeof hiddenFrom<BuiltPlace["words"][number]>>) => grammarOf(exercises, [...before.map((q) => q.content), own], known, fresh, later, hidden);
        const hidden = hiddenFrom(exercises, of(explainedAt(p.content, lesson, labels)), p.content.words);
        const { notes } = of(explainedAt(p.content, lesson, labels, hidden), hidden);
        const at = `${p.name}-${i + 1}`;
        for (const c of fresh) if (!notes.some((n) => n.code === c)) bad.push(`${at} ${c} is not met`);
        const read = ["田中", ...labels, ...p.content.words.filter((w) => taughtBy(w.lesson, lesson)).map((w) => w.label.replace("〜", ""))];
        for (const n of notes.filter((x) => p.content.grammar.some((g) => g.code === x.code))) {
          if (!n.explanation) bad.push(`${at} ${n.code} has no explanation`);
          if (!n.examples.length) bad.push(`${at} ${n.code} has no example`);
          for (const t of [n.explanation, ...n.examples.map((x) => x.ja), ...(n.detail?.examples.map((x) => x.ja) ?? [])]) {
            if (names(t, later.map((w) => w.label.replace("〜", "")), read)) bad.push(`${at} ${n.code}: ${t}`);
            if (/next lesson/i.test(t)) bad.push(`${at} ${n.code} says next lesson`);
          }
        }
      });
    }
    expect(bad).toEqual([]);
  });
});
