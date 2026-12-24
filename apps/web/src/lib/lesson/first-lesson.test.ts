import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { lessonOrder, practiceIndex, practiceOf } from "./order";
import { buildPlaceLesson, type BuiltLesson, type PlaceData } from "./place";
import { buildPracticeLesson } from "./practice";

/**
 * The first time through a lesson, every student gets the same (the user, 2026-12-24), so that an admin who has checked
 * it has checked it for all of them; only the review of earlier words is each student's own.
 */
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

type Student = { met: (code: string, i: number) => number; waits: (i: number) => number; far: boolean };
const STUDENTS: Student[] = [
  { met: () => 0, waits: () => 0, far: false },
  { met: () => 6, waits: () => 1, far: false },
  { met: (_, i) => i % 13, waits: (i) => (i % 5) / 2, far: true },
  { met: (_, i) => (i % 9 ? 15 : 0), waits: (i) => 3 - (i % 4), far: true }, // (some words gone past without meeting them)
];
function lessonOf(at: number, lesson: number, who: Student, extra: { firstTime?: boolean; seed?: number; sample?: number } = {}): BuiltLesson {
  const place = places[at];
  const earlier = places.slice(Math.max(0, at - 3), at);
  const back = who.far ? places.slice(0, Math.max(0, at - 3)).slice(-2) : [];
  const met = [...back, ...earlier].flatMap((p) => [...p.content.words, ...p.content.grammar, ...(p.content.kana ?? [])].map((x) => x.code));
  const seen = new Map(met.map((c, i) => [c, who.met(c, i)] as const));
  const waiting = new Map(met.filter((c) => /^[VG]/.test(c)).map((c, i) => [c, who.waits(i)] as const));
  const practice = practiceOf(place.content.practice);
  const index = practiceIndex(lesson);
  const same = { place, earlier, before: place.before, firstTime: true, seed: 1, ...extra };
  return index ? buildPracticeLesson({ ...same, seen, back, waiting, index, practice }) : buildPlaceLesson({ ...same, seen, lesson: lesson as 1 | 2 | 3, back: { places: back, waiting } });
}
const everyones = (l: BuiltLesson) => l.exercises.flatMap((x, i) => (l.shared[i] ? [{ x, tests: l.tested[i] }] : []));
const each = (f: (at: number, lesson: number) => void) => places.forEach((p, at) => lessonOrder(practiceOf(p.content.practice)).forEach((lesson) => f(at, lesson)));

describe("the first time through a lesson", { timeout: 60_000 }, () => {
  it("is the same for every student but for the review, in the same order", () => {
    let own = 0;
    each((at, lesson) => {
      const [first, ...rest] = STUDENTS.map((who) => lessonOf(at, lesson, who));
      expect(everyones(first).length).toBeGreaterThan(0);
      for (const l of [first, ...rest]) {
        expect(l.shared).toHaveLength(l.exercises.length);
        expect(l.tested).toHaveLength(l.exercises.length);
        expect(everyones(l)).toEqual(everyones(first));
        own += l.shared.filter((x) => !x).length;
      }
    });
    expect(own).toBeGreaterThan(100);
  });

  it("brings everything new in the part everyone gets, but words gone past without meeting them", () => {
    each((at, lesson) => {
      const { content } = places[at];
      const l = lessonOf(at, lesson, STUDENTS[1]);
      const codes = everyones(l).flatMap(({ x }) => (x.kind === "intro" ? [x.phrase.code] : []));
      expect(codes).toEqual(lesson > 2 ? [] : content.words.filter((w) => w.lesson === lesson).map((w) => w.code));
      l.exercises.forEach((x, i) => {
        if (["intro", "tip", "kana", "story"].includes(x.kind)) expect(l.shared[i]).toBe(true);
      });
    });
  });

  it("shows every word gone past before the part everyone gets tests it", () => {
    let caught = 0;
    each((at, lesson) => {
      if (lesson > 3) return;
      const l = lessonOf(at, lesson, STUDENTS[3]);
      l.exercises.forEach((x, i) => {
        if (x.kind !== "intro" || l.shared[i]) return;
        caught++;
        expect(l.tested.slice(0, i).flat()).not.toContain(x.phrase.code);
      });
    });
    expect(caught).toBeGreaterThan(5);
  });

  it("leaves no word out that the student went past: whatever the lesson asks or uses was met, or is shown before", () => {
    // (each word of the places before and of this one's lessons before, unmet in turn, a few at a time; also for a
    // student who goes on from a lesson of practice; review of #797)
    let caught = 0;
    each((at, lesson) => {
      const place = places[at];
      const earlier = places.slice(Math.max(0, at - 3), at);
      const practice = practiceOf(place.content.practice);
      const index = practiceIndex(lesson);
      const behind = [...earlier.flatMap((p) => p.content.words), ...place.content.words.filter((w) => index || w.lesson < lesson)];
      for (const turn of [0, 1, 2, 3]) {
        const unmet = new Set(behind.filter((_, i) => i % 4 === turn).map((w) => w.code));
        const seen = new Map(behind.filter((w) => !unmet.has(w.code)).map((w) => [w.code, 10] as const));
        const same = { place, earlier, before: place.before, firstTime: true, seed: 1 };
        const l = index
          ? buildPracticeLesson({ ...same, seen, waiting: new Map(), index, practice })
          : buildPlaceLesson({ ...same, seen, lesson: lesson as 1 | 2 | 3 });
        // (a place most of whose words are unmet was never played: nothing of it is missing)
        const played = [...earlier, place].filter((p) => {
          const its = p.content.words.filter((w) => behind.includes(w));
          return its.filter((w) => unmet.has(w.code)).length * 2 <= its.length;
        });
        const missing = new Set(played.flatMap((p) => p.content.words.map((w) => w.code)).filter((c) => unmet.has(c)));
        const shown = new Set<string>();
        l.exercises.forEach((x, i) => {
          if (x.kind === "intro" && x.phrase.code) shown.add(x.phrase.code);
          for (const c of l.tested[i]) if (missing.has(c)) expect([at, lesson, i, c, shown.has(c)]).toEqual([at, lesson, i, c, true]);
        });
        for (const c of l.items) if (missing.has(c)) expect([at, lesson, c, shown.has(c)]).toEqual([at, lesson, c, true]);
        caught += [...missing].filter((c) => shown.has(c)).length;
        expect(everyones(l)).toEqual(everyones(lessonOf(at, lesson, STUDENTS[1])));
      }
    });
    expect(caught).toBeGreaterThan(100);
  });

  it("changes only the review in another sample", () => {
    let changed = 0;
    each((at, lesson) => {
      const [a, b] = [0, 1].map((sample) => lessonOf(at, lesson, STUDENTS[2], { sample }));
      expect(everyones(b)).toEqual(everyones(a));
      if (JSON.stringify(a.exercises) !== JSON.stringify(b.exercises)) changed++;
    });
    expect(changed).toBeGreaterThan(10);
  });

  it("is over once it is played: a replay follows the student", () => {
    const l = lessonOf(10, 1, STUDENTS[2], { firstTime: false, seed: 2 });
    expect(l.shared.some(Boolean)).toBe(false);
  });
});
