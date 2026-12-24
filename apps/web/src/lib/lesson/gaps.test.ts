import { describe, expect, it } from "vitest";
import { buildPlace } from "@/lib/syllabus/content";
import { earlierPlaces, kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { lessonOrder, practiceIndex } from "./order";
import { buildPlaceLesson, type PlaceData } from "./place";
import { buildPracticeLesson } from "./practice";

// Every lesson of a level, one after the other, as a student meets them: which words the student's own review asks, and
// so whether it meets the part everyone gets, depends on all the lessons before.
describe.each(["n5", "n4"] as const)("the gaps of a whole lesson, %s", (rank) => {
  it("never has the same gap in the same sentence twice, the student's review and everyone's part together", async () => {
    const { tag, places: all } = await offlineTagger(rank);
    const opts = { pictures: pictureCodes(), categories: wordCategories(rank), ...notesFor(rank) };
    const places: PlaceData[] = [];
    for (const [t, n, f] of placeFiles(rank)) {
      const p = all.find((x) => x.town === t && x.number === n)!;
      places.push({ seq: p.seq, content: (await buildPlace(p, f, tag, { ...opts, kanaBefore: kanaBefore(all, p.seq) })).built });
    }
    places.sort((a, b) => a.seq - b.seq);
    const below = earlierPlaces(rank).places; // (N4 stands on all of N5)
    const seen = new Map<string, number>();
    const twice: string[] = [];
    places.forEach((place, i) => {
      const practice = place.content.practice ?? 0;
      const common = {
        place,
        earlier: places.slice(Math.max(0, i - 8), i),
        before: new Set([...below, ...all.filter((p) => p.seq < place.seq)].flatMap((p) => p.items.map((x) => x.code))),
        firstTime: true,
        seed: 1,
      };
      for (const lesson of lessonOrder(practice)) {
        const { exercises, items } =
          lesson <= 3
            ? buildPlaceLesson({ ...common, seen: new Map(seen), lesson: lesson as 1 | 2 | 3 })
            : buildPracticeLesson({ ...common, seen: new Map(seen), waiting: new Map(), index: practiceIndex(lesson), practice });
        for (const c of items) seen.set(c, (seen.get(c) ?? 0) + 1);
        const gaps = exercises.flatMap((x) => (x.kind === "fill" ? [`${x.before}＿＿${x.after} → ${x.options[x.answer]}`] : []));
        for (const g of gaps.filter((g, j) => gaps.indexOf(g) !== j)) twice.push(`place ${place.seq} (${lesson}): ${g}`);
      }
    });
    expect(twice).toEqual([]);
  }, 60000);
});
