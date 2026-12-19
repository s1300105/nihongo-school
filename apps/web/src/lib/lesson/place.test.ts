import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, type BuiltPlace } from "@/lib/syllabus/content";
import { notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { buildPlaceLesson, type PlaceLessonInput } from "./place";

// The first market place (content/syllabus/n5/places/2-1.json), built as the database stores it.
let built: BuiltPlace;
let before: Set<string>;
let market: { seq: number; content: BuiltPlace }[] = [];
beforeAll(async () => {
  const { tag, places } = await offlineTagger("n5");
  const place = places.find((p) => p.town === 2 && p.number === 1)!;
  const file = placeFiles("n5").find(([t, n]) => t === 2 && n === 1)![2];
  built = (await buildPlace(place, file, tag, { explanations: notesFor("n5").explanations })).built;
  before = new Set(places.filter((p) => p.seq < place.seq).flatMap((p) => p.items.map((i) => i.code)));
  const pictures = pictureCodes();
  for (const [t, n, f] of placeFiles("n5").filter(([t]) => t === 2)) {
    const p = places.find((x) => x.town === t && x.number === n)!;
    market.push({ seq: p.seq, content: (await buildPlace(p, f, tag, { pictures, categories: wordCategories("n5"), explanations: notesFor("n5").explanations })).built });
  }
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

  it("names, for each exercise, the items its answer tests", () => {
    for (const lesson of [1, 2, 3] as const) {
      const { exercises, tested } = buildPlaceLesson(input(lesson, { earlier: market.filter((m) => m.seq < built.seq) }));
      expect(tested).toHaveLength(exercises.length);
      exercises.forEach((e, i) => {
        if (["intro", "tip", "story", "kana", "match", "memory", "say"].includes(e.kind)) expect(tested[i]).toEqual([]);
        else expect(tested[i].length).toBeGreaterThan(0);
      });
    }
    // A sentence's exercise tests its words and grammar.
    const { exercises, tested } = buildPlaceLesson(input(2));
    const i = exercises.findIndex((e) => e.kind === "build");
    const s = built.sentences.find((x) => exercises[i].kind === "build" && x.ja === (exercises[i] as { answer: string }).answer)!;
    expect(tested[i]).toEqual(expect.arrayContaining(s.words));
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

  it("asks to pick the picture for a word that has one, among other known words' pictures", () => {
    const teaHouse = market[5]; // 2-6: お茶, 紅茶, コーヒー, 牛乳 in lesson 1, all with pictures
    const { exercises } = buildPlaceLesson({
      place: teaHouse,
      earlier: market.slice(0, 5),
      before: new Set(market.slice(0, 5).flatMap((p) => [...p.content.words.map((w) => w.code), ...p.content.grammar.map((g) => g.code)])),
      seen: new Map(),
      lesson: 1,
      firstTime: true,
      seed: 3,
    });
    const pics = exercises.filter((e) => e.kind === "picture");
    expect(pics.length).toBeGreaterThan(0);
    for (const e of pics) {
      if (e.kind !== "picture") continue;
      expect(new Set(e.options).size).toBe(4);
      // Pictures go with single words.
      const word = teaHouse.content.words.concat(market.flatMap((p) => p.content.words)).find((w) => w.label === e.prompt)!;
      expect(e.options[e.answer]).toBe(word.picture);
    }
    const intro = exercises.find((e) => e.kind === "intro");
    expect(intro?.kind === "intro" && intro.phrase.picture).toBeTruthy();
  });

  const late = (lesson: 1 | 2 | 3, meets: number, seed = 1) => {
    const at = 4; // 2-5
    const place = market[at];
    const earlier = market.slice(1, at);
    const known = market.slice(0, at);
    const seen = new Map<string, number>();
    for (const p of known) for (const w of p.content.words) seen.set(w.code, meets);
    return buildPlaceLesson({
      place,
      earlier,
      before: new Set(known.flatMap((p) => [...p.content.words.map((w) => w.code), ...p.content.grammar.map((g) => g.code)])),
      seen,
      lesson,
      firstTime: true,
      seed,
    }).exercises;
  };

  it("asks harder about words met more often: written from memory once well known", () => {
    const kinds = (meets: number) => [1, 2, 3, 4, 5].flatMap((seed) => ([1, 2, 3] as const).flatMap((l) => late(l, meets, seed))).map((e) => e.kind);
    expect(kinds(0)).not.toContain("type");
    expect(kinds(12)).toContain("type");
  });

  it("fills gaps with one right answer: never a particle that could stand in for it", () => {
    const fills = [1, 2, 3, 4, 5, 6].flatMap((seed) => ([1, 2, 3] as const).flatMap((l) => late(l, 5, seed))).filter((e) => e.kind === "fill");
    expect(fills.length).toBeGreaterThan(0);
    for (const f of fills) {
      if (f.kind !== "fill") continue;
      expect(new Set(f.options).size).toBe(f.options.length);
      expect(f.before + f.options[f.answer] + f.after).toBe(f.say);
      if (f.options[f.answer] === "を") expect(f.options).not.toContain("も");
      if (f.options[f.answer] === "は") expect(f.options).not.toContain("が");
    }
  });

  it("asks how you answer a line in the scene, with your lines from other scenes as the wrong ones", () => {
    const replies = [1, 2, 3].flatMap((seed) => late(3, 5, seed)).filter((e) => e.kind === "choice" && e.label.endsWith("How do you answer?"));
    expect(replies.length).toBeGreaterThan(0);
    const scene = new Set(market[4].content.dialogue.map((l) => l.ja));
    for (const r of replies) if (r.kind === "choice") expect(r.options.filter((o) => scene.has(o))).toEqual([r.options[r.answer]]);
  });

  it("hears some sentences instead of reading them", () => {
    const heard = [1, 2, 3].flatMap((seed) => ([1, 2, 3] as const).flatMap((l) => late(l, 5, seed))).filter((e) => e.kind === "build" && e.say);
    expect(heard.length).toBeGreaterThan(0);
  });

  it("practises each new word (asked twice, and again after the next one) before moving on", () => {
    const xs = buildPlaceLesson({ ...input(1), place: market[1], earlier: market.slice(0, 1), before: new Set([...before, ...market[0].content.words.map((w) => w.code), ...market[0].content.grammar.map((g) => g.code)]) }).exercises;
    const intros = xs.flatMap((e, i) => (e.kind === "intro" ? [i] : []));
    expect(intros.length).toBeGreaterThanOrEqual(3);
    for (let k = 0; k + 1 < intros.length; k++) expect(intros[k + 1] - intros[k]).toBeGreaterThanOrEqual(4);
  });

  const many = (meets: number, lessons: (1 | 2 | 3)[] = [1, 2, 3]) =>
    [1, 2, 3, 4, 5, 6].flatMap((seed) => lessons.flatMap((l) => late(l, meets, seed)));

  it("spots a wrong particle: the sentence differs from the right one in that piece only", () => {
    const spots = many(5).filter((e) => e.kind === "spot");
    expect(spots.length).toBeGreaterThan(0);
    for (const x of spots) {
      if (x.kind !== "spot") continue;
      expect(x.parts[x.wrong].tile).toBe(true);
      expect(x.parts[x.wrong].text).not.toBe(x.right);
      const fixed = x.parts.map((p, i) => (i === x.wrong ? x.right : p.text)).join("");
      expect(fixed).toBe(x.say);
    }
  });

  it("asks words in sentences (pictures and pairs aside): new words come in a sentence, highlighted", () => {
    for (const lesson of [1, 2, 3] as const) {
      const xs = late(lesson, 5);
      const labels = new Set(market.flatMap((p) => p.content.words.map((w) => w.label)));
      const alone = new Set<string>(); // new words no sentence can show yet: asked on their own
      for (const e of xs) {
        if (e.kind === "intro" && !e.phrase.exampleJa) alone.add(e.phrase.expression);
        if (e.kind === "intro") {
          // (or no example at all, while no sentence with the word can be read yet: 好き before its grammar)
          if (e.phrase.exampleJa) expect(e.phrase.mark && e.phrase.exampleJa.includes(e.phrase.mark)).toBeTruthy();
          else expect(e.phrase.exampleEn).toBe("");
        }
        if (e.kind === "choice" && e.promptJa && !alone.has(e.prompt)) expect(labels.has(e.prompt)).toBe(false);
        if (e.kind === "listen") expect(e.options.every((o) => !labels.has(o))).toBe(true);
        // (pictures, and matching pairs, are single words)
        if (e.kind === "picture") expect(labels.has(e.prompt)).toBe(true);
        if (e.kind === "match" || e.kind === "memory") expect(e.pairs.every((p) => labels.has(p.ja))).toBe(true);
        if (e.kind === "type") expect(e.before).toBeDefined();
        if (e.kind === "say") expect(e.unit).toBe("sentence");
      }
      expect(xs.some((e) => e.kind === "choice" && e.label === "Which one doesn't belong?")).toBe(false);
    }
  });

  it("matches a picture with the one sentence that names what it shows", () => {
    const xs = many(5).filter((e) => e.kind === "choice" && e.label.startsWith("Which sentence"));
    expect(xs.length).toBeGreaterThan(0);
    for (const x of xs) if (x.kind === "choice") expect(new Set(x.options).size).toBe(x.options.length);
  });

  it("lesson 3 hears the scene first, plays a memory game and says a line aloud", () => {
    const xs = late(3, 5);
    const kinds = xs.map((e) => e.kind);
    expect(kinds).toContain("comprehend");
    expect(kinds.indexOf("comprehend")).toBeLessThan(kinds.indexOf("story"));
    expect(kinds).toContain("memory");
    const says = xs.filter((e) => e.kind === "say");
    expect(says.some((e) => e.kind === "say" && e.unit === "sentence" && e.items.length >= 2)).toBe(true);
  });

  it("lessons 1 and 2 say a few sentences in a row", () => {
    for (const l of [1, 2] as const) {
      const says = late(l, 5).filter((e) => e.kind === "say");
      expect(says.some((e) => e.kind === "say" && e.unit === "sentence" && e.items.length >= 3)).toBe(true);
    }
  });

  it("says true or false about a picture, and types words heard once they are well known", () => {
    const kinds = many(6).map((e) => e.kind);
    expect(kinds).toContain("truefalse");
    expect(many(12).some((e) => e.kind === "type" && e.listen)).toBe(true);
  });
});

describe("a new word's card, the first time", () => {
  // 1-5 teaches 一, 二, 三 one after another. Give 一 the example 一、二、三。, which uses 二 before it is taught.
  it("shows no example with words still to come: the word, its reading and meaning only", async () => {
    const { tag, places } = await offlineTagger("n5");
    const place = places.find((p) => p.town === 1 && p.number === 5)!;
    const file = placeFiles("n5").find(([t, n]) => t === 1 && n === 5)![2];
    const content = (await buildPlace(place, file, tag, { explanations: notesFor("n5").explanations })).built;
    const ichi = content.words.find((w) => w.label === "一")!;
    const later = content.words.filter((w) => w.label === "二" || w.label === "三").map((w) => w.code);
    expect(later).toHaveLength(2);
    ichi.ja = "一、二、三。";
    ichi.uses = { words: [ichi.code, ...later], grammar: [] };
    const before15 = new Set(places.filter((p) => p.seq < place.seq).flatMap((p) => p.items.map((i) => i.code)));
    for (const seed of [1, 2, 3, 4]) {
      const { exercises } = buildPlaceLesson({ place: { seq: content.seq, content }, earlier: [], before: before15, seen: new Map(), lesson: ichi.lesson, firstTime: true, seed });
      const card = exercises.find((e) => e.kind === "intro" && e.phrase.code === ichi.code);
      expect(card?.kind === "intro" && card.phrase.exampleJa).not.toContain("二");
    }
  }, 60000);
});
