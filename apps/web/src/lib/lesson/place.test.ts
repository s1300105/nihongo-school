import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, type BuiltPlace } from "@/lib/syllabus/content";
import { offlineTagger, placeFiles } from "@/lib/syllabus/offline";
import { buildPlaceLesson, type PlaceLessonInput } from "./place";

// The first market place (content/syllabus/n5/places/2-1.json), built as the database stores it.
let built: BuiltPlace;
let before: Set<string>;
beforeAll(async () => {
  const { tag, places } = await offlineTagger("n5");
  const place = places.find((p) => p.town === 2 && p.number === 1)!;
  const file = placeFiles("n5").find(([t, n]) => t === 2 && n === 1)![2];
  built = (await buildPlace(place, file, tag)).built;
  before = new Set(places.filter((p) => p.seq < place.seq).flatMap((p) => p.items.map((i) => i.code)));
}, 60000);

const input = (lesson: 1 | 2 | 3, extra: Partial<PlaceLessonInput> = {}): PlaceLessonInput => ({
  place: { seq: built.seq, content: built },
  earlier: [],
  before,
  seen: new Map(),
  lesson,
  firstTime: true,
  seed: 1,
  ...extra,
});
const lesson2Words = () => new Set(built.words.filter((w) => w.lesson === 2).map((w) => w.code));

describe("buildPlaceLesson", () => {
  it("lesson 1 introduces the first half of the words and uses nothing from lesson 2", () => {
    const { exercises, items } = buildPlaceLesson(input(1));
    const intros = exercises.flatMap((e) => (e.kind === "intro" ? [e.phrase.expression] : []));
    expect(intros).toEqual(["これ", "それ", "あれ", "どれ"]);
    expect(items.some((c) => lesson2Words().has(c))).toBe(false);
    expect(exercises.filter((e) => e.kind === "build" || (e.kind === "choice" && e.promptJa && e.prompt.length > 3)).length).toBeGreaterThan(0);
  });

  it("lesson 2 introduces the rest", () => {
    const intros = buildPlaceLesson(input(2)).exercises.flatMap((e) => (e.kind === "intro" ? [e.phrase.expression] : []));
    expect(intros).toEqual(["店", "物", "パン", "水"]);
  });

  it("lesson 3 brings nothing new and ends with the scene", () => {
    const { exercises } = buildPlaceLesson(input(3));
    expect(exercises.some((e) => e.kind === "intro")).toBe(false);
    expect(exercises.some((e) => e.kind === "story")).toBe(true);
  });

  it("a replay asks without showing the cards again", () => {
    expect(buildPlaceLesson(input(1, { firstTime: false })).exercises.some((e) => e.kind === "intro")).toBe(false);
  });

  it("counts each item as often as it came up", () => {
    const { items } = buildPlaceLesson(input(2));
    expect(items.filter((c) => c === built.words.find((w) => w.label === "パン")!.code).length).toBeGreaterThanOrEqual(2);
  });

  it("picks sentences for words still needed", () => {
    const pan = built.words.find((w) => w.label === "パン")!.code;
    const mizu = built.words.find((w) => w.label === "水")!.code;
    const count = (seen: Map<string, number>) => buildPlaceLesson(input(3, { seen })).items.filter((c) => c === pan).length;
    expect(count(new Map([[pan, 0], [mizu, 15]]))).toBeGreaterThanOrEqual(count(new Map([[pan, 15], [mizu, 0]])));
  });
});
