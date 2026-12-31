import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, type BuiltPlace } from "@/lib/syllabus/content";
import { earlierPlaces, kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import type { Exercise } from "./build";
import { answers, buildPlaceLesson, shownWrong, SPEAKER, standardSeen, type PlaceLessonInput } from "./place";

// The first market place (content/syllabus/n5/places/2-1.json), built as the database stores it.
let built: BuiltPlace;
let before: Set<string>;
let market: { seq: number; content: BuiltPlace }[] = [];
let syllabusPlaces: Awaited<ReturnType<typeof offlineTagger>>["places"] = [];
beforeAll(async () => {
  const { tag, places } = await offlineTagger("n5");
  syllabusPlaces = places;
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
        if (["intro", "tip", "story", "kana", "match", "memory", "say", "recall"].includes(e.kind)) expect(tested[i]).toEqual([]);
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
    const count = (seen: Map<string, number>) => buildPlaceLesson(input(3, { seen, firstTime: false })).items.filter((c) => c === pan).length;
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
      // (and everything the syllabus teaches before, as in the app: town 1's です and は)
      before: new Set([...known.flatMap((p) => [...p.content.words.map((w) => w.code), ...p.content.grammar.map((g) => g.code)]), ...syllabusPlaces.filter((p) => p.seq < place.seq).flatMap((p) => p.items.map((i) => i.code))]),
      seen,
      lesson,
      firstTime: true,
      seed,
    }).exercises;
  };

  it("asks harder about words met more often: written from memory once well known", () => {
    const written = (meets: number) => [1, 2, 3, 4, 5].flatMap((seed) => ([1, 2, 3] as const).flatMap((l) => late(l, meets, seed))).filter((e) => e.kind === "type").length;
    // (a new word is written once in its lesson, however little the others were met)
    expect(written(0)).toBeLessThanOrEqual(10);
    expect(written(12)).toBeGreaterThan(written(0));
  });

  it("never asks to fill a gap in the sentence just read (review-38)", () => {
    market.forEach((place, i) => {
      for (const lesson of [1, 2, 3] as const)
        for (const seed of [1, 2, 3]) {
          const { exercises } = buildPlaceLesson(input(lesson, { place, earlier: market.slice(0, i), before: new Set(syllabusPlaces.filter((p) => p.seq < place.seq).flatMap((p) => p.items.map((x) => x.code))), seed }));
          exercises.forEach((x, j) => {
            const last = exercises[j - 1];
            if (x.kind === "fill" && last?.kind === "choice") expect(x.say).not.toBe(last.prompt);
            if (x.kind !== "fill") return;
            // (review-60) nor the same gap twice in a lesson, nor beside against next to: 財布はコップの横／隣にあります
            expect(exercises.slice(0, j).some((o) => o.kind === "fill" && o.before === x.before && o.after === x.after)).toBe(false);
            expect(x.options.filter((o) => ["そば", "近く", "横", "隣"].includes(o)).length).toBeLessThanOrEqual(1);
          });
        }
    });
  });

  it("never asks the meaning just shown by the question before (review-47)", () => {
    // (under a gap to fill, or after a wrong answer by ear. Each place of the market town after the ones before it)
    let gaps = 0;
    let heard = 0;
    market.forEach((place, i) => {
      const codes = new Set([...before, ...market.slice(0, i).flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => x.code))]);
      for (const lesson of [1, 2, 3] as const)
        for (let seed = 1; seed <= 2; seed++) {
          const { exercises } = buildPlaceLesson(input(lesson, { place, earlier: market.slice(0, i), before: codes, seed }));
          exercises.forEach((x, j) => {
            const last = exercises[j - 1];
            if (last?.kind === "listen") {
              heard++;
              if (x.kind === "choice") expect(x.prompt).not.toBe(last.say);
            }
            if (last?.kind !== "fill") return;
            gaps++;
            if (x.kind === "choice" && !x.optionsJa) expect(x.options[x.answer]).not.toBe(last.en);
          });
        }
    });
    expect(gaps).toBeGreaterThan(10);
    expect(heard).toBeGreaterThan(10);
  });

  it("does not go on with one form of question over and over in the last lesson (review-70)", () => {
    market.forEach((place, i) => {
      const earlier = market.slice(0, i);
      const seen = new Map([...earlier, place].flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => [x.code, 2] as [string, number])));
      const codes = new Set([...before, ...earlier.flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => x.code))]);
      const { exercises } = buildPlaceLesson(input(3, { place, earlier, before: codes, seen }));
      let run = 0;
      exercises.forEach((x, j) => {
        const last = exercises[j - 1];
        run = x.kind === "choice" && last?.kind === "choice" && last.label === x.label ? run + 1 : 1;
        expect(run).toBeLessThanOrEqual(3);
      });
    });
  });

  it("asks every new word three times or more in the place's three lessons (review-70)", () => {
    market.forEach((place, i) => {
      const earlier = market.slice(0, i);
      const codes = new Set([...before, ...earlier.flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => x.code))]);
      const seen = new Map([...codes].map((c) => [c, 8] as [string, number]));
      const asked = new Map<string, number>();
      for (const lesson of [1, 2, 3] as const) {
        const { items, tested } = buildPlaceLesson(input(lesson, { place, earlier, before: codes, seen }));
        for (const c of tested.flat()) asked.set(c, (asked.get(c) ?? 0) + 1);
        for (const c of items) seen.set(c, (seen.get(c) ?? 0) + 1);
      }
      expect(place.content.words.filter((w) => (asked.get(w.code) ?? 0) < 3).map((w) => w.code)).toEqual([]);
    });
  });

  it("never asks the meaning of a new word's card right after the card (review-50)", () => {
    // (with no other sentence to read yet: the word before is asked in between, or the word alone)
    let cards = 0;
    market.forEach((place, i) => {
      const codes = new Set([...before, ...market.slice(0, i).flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => x.code))]);
      // (each sentence with one word new to it only: nothing else to read right after a card)
      const words = place.content.words;
      const bare = { ...place, content: { ...place.content, sentences: place.content.sentences.filter((x) => x.words.filter((c) => words.some((w) => w.code === c)).length > 1) } };
      for (const p of [place, bare])
        for (const lesson of [1, 2] as const) {
          const { exercises } = buildPlaceLesson(input(lesson, { place: p, earlier: [], before: codes, seed: 1 }));
          exercises.forEach((x, j) => {
            const card = exercises[j - 1];
            if (card?.kind !== "intro" || !card.phrase.exampleJa || card.phrase.exampleJa === card.phrase.expression) return;
            cards++;
            if (x.kind === "choice") expect(x.prompt).not.toBe(card.phrase.exampleJa);
          });
        }
    });
    expect(cards).toBeGreaterThan(20);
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
    const replies = [1, 2, 3].flatMap((seed) => late(3, 5, seed)).filter((e) => e.kind === "choice" && e.label.endsWith("What did you answer?"));
    expect(replies.length).toBeGreaterThan(0);
    const scene = new Set(market[4].content.dialogue.map((l) => l.ja));
    for (const r of replies) if (r.kind === "choice") expect(r.options.filter((o) => scene.has(o))).toEqual([r.options[r.answer]]);
  });

  it("takes wrong replies from other stories, and never one that fits almost any line", () => {
    const [place, near, ...far] = [market[4], market[3], market[2], market[1], market[0]];
    const lines = (ps: typeof market) => new Set(ps.flatMap((p) => p.content.dialogue.filter((l) => l.who === "you").map((l) => l.ja)));
    const farLines = lines(far);
    const replies = [1, 2, 3].flatMap((seed) =>
      buildPlaceLesson({ place, earlier: [near], far, before, seen: new Map(), lesson: 3, firstTime: false, seed }).exercises,
    ).filter((e) => e.kind === "choice" && e.label.endsWith("What did you answer?"));
    expect(replies.length).toBeGreaterThan(0);
    for (const r of replies)
      if (r.kind === "choice")
        for (const [i, o] of r.options.entries()) {
          if (i === r.answer) continue;
          expect(farLines.has(o), o).toBe(true);
          expect(o).not.toMatch(/^(どうも)?ありがとうございます。$/);
        }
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
      // New words no sentence can ask yet (none readable, or only ones with the lesson's grammar, explained after
      // the new words): asked on their own.
      const alone = new Set<string>();
      for (const e of xs) {
        if (e.kind === "intro") alone.add(e.phrase.expression);
        if (e.kind === "intro") {
          // (or no example at all, while no sentence with the word can be read yet: 好き before its grammar)
          if (e.phrase.exampleJa) expect(e.phrase.mark && e.phrase.exampleJa.includes(e.phrase.mark)).toBeTruthy();
          else expect(e.phrase.exampleEn).toBe("");
        }
        if (e.kind === "choice" && e.promptJa && !alone.has(e.prompt)) expect([e.prompt, labels.has(e.prompt)]).toEqual([e.prompt, false]);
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
      const { exercises } = buildPlaceLesson({ place: { seq: content.seq, content }, earlier: [], before: before15, seen: new Map(), lesson: ichi.lesson as 1 | 2, firstTime: true, seed });
      const card = exercises.find((e) => e.kind === "intro" && e.phrase.code === ichi.code);
      expect(card?.kind === "intro" && card.phrase.exampleJa).not.toContain("二");
    }
  }, 60000);
});

describe("what review found across N5 (docs/依頼/app/2026-12-19_reviewからapp_N5全町再点検.md)", () => {
  const built = new Map<string, { seq: number; content: BuiltPlace }>();
  let places: Awaited<ReturnType<typeof offlineTagger>>["places"];
  beforeAll(async () => {
    const t = await offlineTagger("n5");
    places = t.places;
    const pictures = pictureCodes();
    for (const [town, n, f] of placeFiles("n5").filter(([town]) => town <= 3 || town === 6)) {
      const p = places.find((x) => x.town === town && x.number === n)!;
      built.set(`${town}-${n}`, { seq: p.seq, content: (await buildPlace(p, f, t.tag, { pictures, categories: wordCategories("n5"), ...notesFor("n5") })).built });
    }
  }, 120000);
  const lessonAt = (name: string, lesson: 1 | 2 | 3, meets: number, seed: number) => {
    const p = built.get(name)!;
    const earlier = [...built.values()].filter((q) => q.seq < p.seq).sort((a, b) => a.seq - b.seq).slice(-8);
    const before = new Set(places.filter((q) => q.seq < p.seq).flatMap((q) => q.items.map((i) => i.code)));
    const seen = new Map<string, number>();
    for (const q of [...earlier, p]) for (const w of q.content.words) seen.set(w.code, q === p ? Math.floor(meets / 2) : meets);
    return buildPlaceLesson({ place: p, earlier, before, seen, lesson, firstTime: true, seed }).exercises;
  };

  it("never marks wrong a word that also names the picture (果物 under りんご, 車 under タクシー)", () => {
    const apple = built.get("2-2")!.content.words.find((w) => w.label === "りんご")!.picture!;
    const taxi = built.get("3-6")!.content.words.find((w) => w.label === "タクシー")!.picture!;
    for (const [name, lesson, meets] of [["2-2", 3, 12], ["2-2", 2, 12], ["2-2", 1, 0], ["3-6", 1, 6], ["3-6", 3, 12]] as const)
      for (const seed of [1, 2, 3, 4]) {
        for (const x of lessonAt(name, lesson, meets, seed)) {
          if (x.kind === "truefalse" && !x.answer) expect([x.picture, x.statement]).not.toEqual([apple, "これは果物です。"]);
          if (x.kind === "truefalse" && !x.answer) expect([x.picture, x.statement]).not.toEqual([taxi, "これは車です。"]);
          if (x.kind === "picture" && x.prompt === "果物") expect(x.options).not.toContain(apple);
          if (x.kind === "choice" && x.picture === apple) expect(x.options).not.toContain("果物");
          if (x.kind === "choice" && x.label === "What is this?" && x.options.includes("大きい")) expect(x.options).not.toContain("大きな");
        }
      }
  });

  it("asks you to answer only lines you answer: not a turn to someone else, nor a mistake the scene corrects", () => {
    const d = (name: string) => built.get(name)!.content.dialogue;
    expect(answers(d("1-2"), 2)).toBe(false); // (たぬきさんですか, after Kappa's こんにちは)
    expect(answers(d("1-2"), 4)).toBe(true); // (そうですか。はじめまして。 to Kitsune)
    expect(answers(d("1-3"), 5)).toBe(false); // (おやすみなさい、かっぱさん, after Tanuki)
    // 6-3: since #257 the student no longer says the mistake (Kitsune names it), so no answer of yours holds it
    const sixThree = d("6-3");
    expect(sixThree.some((l) => l.who === "you" && l.ja.includes("私のお兄さん"))).toBe(false);
    expect(sixThree.some((l) => l.who !== "you" && l.ja.includes("私のお兄さん"))).toBe(true);
    for (const seed of [1, 2, 3, 4])
      for (const x of lessonAt("6-3", 3, 6, seed)) {
        if (x.kind === "say") expect(x.items.some((i) => i.text.includes("私のお兄さん"))).toBe(false);
        if (x.kind === "choice" && x.optionsJa && x.label.endsWith("What did you answer?")) expect(x.options[x.answer]).not.toContain("私のお兄さん");
      }
  });

  it("the first time, shows no new word before its card: not in the review, nor in an option", () => {
    for (const [name, lesson, meets, word] of [["1-1", 2, 0, "私"], ["2-1", 2, 0, "店"], ["3-1", 2, 0, "村"], ["6-5", 2, 0, "靴"]] as const) {
      const xs = lessonAt(name, lesson, meets, 1);
      const card = xs.findIndex((x) => x.kind === "intro" && x.phrase.expression === word);
      expect(card).toBeGreaterThanOrEqual(0);
      // (靴 is in 靴下, another of the lesson's words: look for it alone)
      const has = (x: (typeof xs)[number]) => JSON.stringify(x).replace(/靴下/g, "").includes(word);
      expect(xs.slice(0, card).filter(has)).toEqual([]);
    }
  });
});

describe("the speakers' names (docs/依頼/app/2026-12-21_reviewからapp_N4の太鼓の先生と旅館の客の表示.md)", () => {
  it("names every speaker of every place's talk", () => {
    for (const rank of ["n5", "n4"])
      for (const [t, n, f] of placeFiles(rank))
        for (const line of (f as { dialogue?: unknown[][] }).dialogue ?? []) expect(SPEAKER[line[0] as string], `${rank} ${t}-${n}: ${line[0]}`).toBeDefined();
  });

  it("has a teacher and a guest of their own, and keeps the fisherman and the clerk", () => {
    expect(SPEAKER.teacher).toBe("Teacher");
    expect(SPEAKER.guest).toBe("Guest");
    expect(SPEAKER.ojiisan).toBe("Old fisherman");
    expect(SPEAKER.clerk).toBe("Clerk");
    expect(SPEAKER.shop).toBe("Shopkeeper");
  });
});

describe("N4 lessons practise sentences (docs/依頼/app/2026-12-22_reviewからapp_N4通常レッスンの練習文が全町で消える.md)", () => {
  it("with N5 known, the first place's cards show examples and its sentences are built and filled", async () => {
    const { tag, places } = await offlineTagger("n4");
    const [t, n, file] = placeFiles("n4")[0];
    const place = places.find((p) => p.town === t && p.number === n)!;
    const content = (await buildPlace(place, file, tag, { explanations: notesFor("n4").explanations })).built;
    const n5 = new Set(earlierPlaces("n4").places.flatMap((p) => p.items.map((i) => i.code)));
    const lessons = ([1, 2, 3] as const).map((lesson) =>
      buildPlaceLesson({ place: { seq: content.seq, content }, earlier: [], before: n5, seen: new Map(), lesson, firstTime: true, seed: 1 }).exercises,
    );
    for (const x of lessons.flat()) if (x.kind === "intro") expect(x.phrase.exampleJa).not.toBe("");
    for (const exercises of lessons) expect(exercises.some((x) => x.kind === "build" || x.kind === "fill" || x.kind === "spot")).toBe(true);
  }, 60000);

  // (no later place brings back what the last town teaches)
  it("meets each grammar point of the last town's places four times or more in their three lessons (app-123)", async () => {
    const { tag, places } = await offlineTagger("n4");
    const town: { seq: number; content: BuiltPlace }[] = [];
    for (const [t, n, file] of placeFiles("n4").filter(([t]) => t === 8)) {
      const place = places.find((p) => p.town === t && p.number === n)!;
      town.push({ seq: place.seq, content: (await buildPlace(place, file, tag, { explanations: notesFor("n4").explanations })).built });
    }
    const n5 = earlierPlaces("n4").places.flatMap((p) => p.items.map((i) => i.code));
    const few: string[] = [];
    town.forEach((place, i) => {
      const codes = new Set([...n5, ...places.filter((p) => p.seq < place.seq).flatMap((p) => p.items.map((x) => x.code))]);
      const met = new Map<string, number>();
      for (const lesson of [1, 2, 3] as const)
        for (const c of buildPlaceLesson({ place, earlier: town.slice(0, i), before: codes, seen: met, lesson, firstTime: true, seed: 1 }).items) met.set(c, (met.get(c) ?? 0) + 1);
      for (const g of place.content.grammar) if ((met.get(g.code) ?? 0) < 4) few.push(`${g.label} ${met.get(g.code) ?? 0}`);
    });
    expect(few).toEqual([]);
  }, 60000);

  // docs/依頼/app/2026-12-22_reviewからapp_N4の聞き取りで名詞とするが合わない選択肢.md
  it("puts before する only nouns that go with it (never 答します, 地図で道を原因しました)", async () => {
    const { tag, places } = await offlineTagger("n4");
    const files = placeFiles("n4").filter(([t]) => t === 2 || t === 3);
    const categories = wordCategories("n4");
    const built: { town: number; number: number; seq: number; content: BuiltPlace }[] = [];
    for (const [t, n, f] of files) {
      const p = places.find((x) => x.town === t && x.number === n)!;
      built.push({ town: t, number: n, seq: p.seq, content: (await buildPlace(p, f, tag, { categories, explanations: notesFor("n4").explanations })).built });
    }
    const n5 = earlierPlaces("n4").places.flatMap((p) => p.items.map((i) => i.code));
    const said: string[] = [];
    built.forEach((p, i) => {
      if (![[2, 7], [2, 9], [3, 2], [3, 8]].some(([t, n]) => t === p.town && n === p.number)) return;
      const before = new Set([...n5, ...places.filter((x) => x.seq < p.seq).flatMap((x) => x.items.map((it) => it.code))]);
      const earlier = built.slice(Math.max(0, i - 8), i);
      for (const lesson of [1, 2, 3] as const)
        for (const seed of [1, 2, 3])
          for (const meets of [0, 6]) {
            const seen = new Map([...earlier, p].flatMap((q) => q.content.words.map((w) => [w.code, q === p ? meets / 2 : meets] as const)));
            for (const x of buildPlaceLesson({ place: p, earlier, before, seen, lesson, firstTime: true, seed }).exercises) {
              if (x.kind === "listen") said.push(...x.options);
              if (x.kind === "fill") said.push(...x.options.map((o) => x.before + o + x.after));
            }
          }
    });
    expect(said.length).toBeGreaterThan(50);
    expect(said.filter((x) => /(答|原因|理由|訳|熱|具合)を?し(ま|て|た)/.test(x))).toEqual([]);
  }, 60000);
});

describe("the first town's lessons (docs/依頼/app/2026-12-22_reviewからapp_町1の1択と同じ形が続く練習.md)", () => {
  it("never asks a question with one option, and never the same form more than six times in a row", async () => {
    const { tag, places } = await offlineTagger("n5");
    const town: { seq: number; content: BuiltPlace }[] = [];
    for (const [t, n, f] of placeFiles("n5").filter(([t]) => t === 1)) {
      const p = places.find((x) => x.town === t && x.number === n)!;
      town.push({ seq: p.seq, content: (await buildPlace(p, f, tag, { explanations: notesFor("n5").explanations, kanaBefore: kanaBefore(places, p.seq) })).built });
    }
    const seen = new Map<string, number>();
    town.forEach((p, i) => {
      const before = new Set(places.filter((x) => x.seq < p.seq).flatMap((x) => x.items.map((it) => it.code)));
      for (const lesson of [1, 2, 3] as const) {
        const { exercises, items, tested } = buildPlaceLesson({ place: p, earlier: town.slice(Math.max(0, i - 8), i), before, seen: new Map(seen), lesson, firstTime: true, seed: 1 });
        for (const c of items) seen.set(c, (seen.get(c) ?? 0) + 1);
        expect(tested).toHaveLength(exercises.length);
        // (review-38: lessons with many letters and new words had up to 59)
        expect(exercises.length).toBeLessThanOrEqual(50);
        let row = 0;
        for (const [j, x] of exercises.entries()) {
          const last = exercises[j - 1];
          if (x.kind === "choice" && last?.kind === "choice" && last.label === x.label) expect(x.prompt).not.toBe(last.prompt);
          if ("options" in x) expect(x.options.length).toBeGreaterThan(1);
          row = x.kind === "choice" ? row + 1 : 0;
          expect(row).toBeLessThanOrEqual(6);
        }
        // the first word of all counts as met only where it was really shown (its one-option questions are left out)
        if (i === 0 && lesson === 1) {
          const first = p.content.words.find((w) => w.label.startsWith("こんにちは"))!;
          expect(items.filter((c) => c === first.code).length).toBeLessThanOrEqual(exercises.filter((x) => JSON.stringify(x).includes("こんにちは")).length);
          const next = exercises.findIndex((x) => x.kind === "intro" && x.phrase.code !== first.code);
          expect(exercises.slice(0, next).filter((x) => JSON.stringify(x).includes(first.label))).toHaveLength(1);
        }
        // every new letter is shown, heard and asked
        for (const k of lesson === 3 ? [] : (p.content.kana ?? []).filter((k) => k.lesson === lesson && !k.rule)) {
          expect(exercises.some((x) => x.kind === "kana" && x.char === k.label)).toBe(true);
          expect(exercises.some((x) => x.kind === "listen" && x.say === k.label)).toBe(true);
          expect(exercises.some((x) => x.kind === "choice" && x.prompt === k.label)).toBe(true);
        }
      }
    });
  }, 60000);
});

// review of #469: words moved to a place the student had already played were asked without ever being shown.
describe("Kappa's Pond", () => {
  it("brings every letter back in a lesson other than its own, and keeps the lessons short (review-43)", async () => {
    const { tag, places } = await offlineTagger("n5");
    const pond: { seq: number; content: BuiltPlace }[] = [];
    for (const [, n, f] of placeFiles("n5").filter(([t]) => t === 1)) {
      const p = places.find((x) => x.town === 1 && x.number === n)!;
      pond.push({ seq: p.seq, content: (await buildPlace(p, f, tag, { categories: wordCategories("n5"), explanations: notesFor("n5").explanations, kanaBefore: kanaBefore(places, p.seq) })).built });
    }
    const letters = pond.flatMap((p, i) => (p.content.kana ?? []).filter((k) => !k.rule).map((k) => ({ ...k, own: `${i}-${k.lesson}` })));
    const seen = new Map<string, number>();
    const back = new Set<string>();
    const asked = new Set<string>();
    const reads: string[][] = [];
    pond.forEach((place, i) => {
      for (const lesson of [1, 2, 3] as const) {
        const { exercises, items, tested } = buildPlaceLesson({ place, earlier: pond.slice(0, i), before: new Set(), seen: new Map(seen), lesson, firstTime: true, seed: i * 3 + lesson });
        for (const c of items) seen.set(c, (seen.get(c) ?? 0) + 1);
        const matched = exercises.flatMap((e) => (e.kind === "match" ? e.pairs.map((x) => x.ja) : []));
        for (const k of letters) if (k.own !== `${i}-${lesson}` && (tested.some((t) => t.includes(k.code)) || matched.includes(k.label))) back.add(k.label);
        for (const k of letters) if (k.own !== `${i}-${lesson}` && tested.some((t) => t.includes(k.code))) asked.add(k.label);
        expect(exercises.length).toBeLessThanOrEqual(52);
        reads.push(exercises.flatMap((e) => (e.kind === "choice" && e.label === "How do you read this?" ? [e.prompt] : [])));
      }
    });
    // (the words to read take turns: カカオ was read in four lessons running; from the sixth place on there are plenty)
    expect(reads.slice(16).flatMap((r, i) => r.filter((w) => reads[15 + i].includes(w)))).toEqual([]);
    expect(letters.filter((k) => !back.has(k.label)).length).toBeLessThanOrEqual(2); // (of 92; the last ones taught have few lessons left)
    // (and not only in a match, which asks nothing of one letter: heard, or in a word to read)
    expect(letters.filter((k) => !asked.has(k.label)).length).toBeLessThanOrEqual(6);
  });
});

// (docs/依頼/app/2026-12-25_reviewからapp_新しい語の練習で同じ文の英訳が繰り返される.md)
describe("the practice of new words", () => {
  it("does not ask what a sentence means three times in a row, nor of the same sentence again at once", () => {
    let asked = 0;
    let dull = 0;
    market.forEach((place, k) => {
      const earlier = market.slice(0, k);
      const codes = new Set([...before, ...earlier.flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => x.code))]);
      for (const lesson of [1, 2] as const) {
        const { exercises } = buildPlaceLesson(input(lesson, { place, earlier, before: codes }));
        const meaning = exercises.map((x) => (x.kind === "choice" && x.label === "What does this mean?" ? x.prompt : null));
        meaning.forEach((ja, i) => {
          if (!ja) return;
          asked++;
          if ((meaning[i - 1] && meaning[i - 2]) || meaning.slice(Math.max(0, i - 2), i).includes(ja)) dull++;
        });
      }
    });
    expect(asked).toBeGreaterThan(30);
    expect(dull).toBeLessThanOrEqual(1);
  });
});

describe("what a lesson opens with (the user, 2026-12-25)", () => {
  const each = (f: (place: (typeof market)[number], codes: Set<string>, run: (lesson: 1 | 2 | 3, firstTime?: boolean) => ReturnType<typeof buildPlaceLesson>) => void) =>
    market.forEach((place, i) => {
      if (!i) return; // (nothing before it to go over)
      const earlier = market.slice(0, i);
      const old = earlier.flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => x.code));
      const waiting = new Map(old.map((c) => [c, 1] as const));
      const run = (lesson: 1 | 2 | 3, firstTime = true) => {
        const seen = new Map([...old.map((c) => [c, 8] as const), ...place.content.words.filter((w) => w.lesson < lesson).map((w) => [w.code, 4] as const)]);
        return buildPlaceLesson(input(lesson, { place, earlier, before: new Set([...before, ...old]), seen, firstTime, back: { places: [], waiting } }));
      };
      f(place, new Set(place.content.words.map((w) => w.code)), run);
    });

  it("its new words, all of them, before any review", () => {
    each((place, _codes, run) => {
      for (const lesson of [1, 2] as const) {
        const { exercises, shared } = run(lesson);
        expect(exercises[0].kind).toBe("intro");
        const review = shared.indexOf(false);
        expect(review).toBeGreaterThan(0);
        // (the review is one block, at the end)
        expect(shared.slice(review)).not.toContain(true);
        expect(exercises.slice(0, review).filter((x) => x.kind === "intro")).toHaveLength(place.content.words.filter((w) => w.lesson === lesson).length);
      }
    });
  });

  it("played again too, the lesson's own words come first", () => {
    each((place, _codes, run) => {
      const { tested } = run(1, false);
      const fresh = new Set(place.content.words.filter((w) => w.lesson === 1).map((w) => w.code));
      expect(tested[0].some((c) => fresh.has(c))).toBe(true);
    });
  });

  it("the last one: this place's words, and earlier places' only after them, before the scene", () => {
    each((_place, codes, run) => {
      for (const firstTime of [true, false]) {
        const { exercises, tested } = run(3, firstTime);
        expect(tested[0].some((c) => codes.has(c))).toBe(true);
        const scene = exercises.findIndex((x) => x.kind === "comprehend" || x.kind === "story");
        const lastOld = tested.slice(0, scene).reduce((at, t, i) => (t.length && !t.some((c) => codes.has(c)) ? i : at), -1);
        expect(lastOld).toBeGreaterThan(0);
        expect(tested.slice(scene).flat().some((c) => codes.has(c))).toBe(true);
      }
    });
  });
});

describe("where the review meets the rest of the lesson (review of #970)", () => {
  it("asks no sentence just said aloud, moves a question with what it tests, and drops none", async () => {
    const t = await offlineTagger("n5");
    const pictures = pictureCodes();
    const all = await Promise.all(
      placeFiles("n5").map(async ([town, n, f]) => {
        const p = t.places.find((x) => x.town === town && x.number === n)!;
        return { name: `${town}-${n}`, seq: p.seq, content: (await buildPlace(p, f, t.tag, { pictures, categories: wordCategories("n5"), ...notesFor("n5") })).built };
      }),
    );
    let seams = 0;
    let pairs = 0;
    all.forEach((place, i) => {
      const earlier = all.slice(Math.max(0, i - 8), i);
      const known = new Set(t.places.filter((p) => p.seq < place.seq).flatMap((p) => p.items.map((x) => x.code)));
      const waiting = new Map(earlier.flatMap((p) => p.content.words.map((w) => [w.code, 1] as const)));
      const seen = new Map([...earlier, place].flatMap((p) => [...p.content.words, ...p.content.grammar, ...(p.content.kana ?? [])].map((x) => [x.code, 8] as [string, number])));
      for (const lesson of [1, 2, 3] as const) {
        const { exercises, tested, shared } = buildPlaceLesson({ place, earlier, before: known, seen, lesson, firstTime: false, seed: 2, back: { places: [], waiting } });
        expect([tested.length, shared.length]).toEqual([exercises.length, exercises.length]);
        exercises.forEach((x, j) => {
          const last = exercises[j - 1];
          // (the words tested are in the sentence asked about: they were moved together)
          const shown = x.kind === "choice" ? x.prompt : x.kind === "fill" ? x.say : x.kind === "build" ? x.answer : undefined;
          const s = [...earlier, place].flatMap((p) => p.content.sentences).find((o) => o.ja === shown);
          if (s && !(x.kind === "choice" && x.label.endsWith("What did you answer?"))) {
            pairs++;
            expect(tested[j].filter((c) => c.startsWith("V") && !s.words.includes(c))).toEqual([]);
          }
          if (last?.kind !== "say") return;
          seams++;
          const said = last.items.map((o) => o.text);
          if ("say" in x && x.say) expect([place.name, lesson, said.includes(x.say)]).toEqual([place.name, lesson, false]);
          if (x.kind === "choice") expect([place.name, lesson, said.includes(x.prompt)]).toEqual([place.name, lesson, false]);
          if (x.kind === "build") expect([place.name, lesson, said.includes(x.answer)]).toEqual([place.name, lesson, false]);
        });
      }
    });
    expect(seams).toBeGreaterThan(100);
    expect(pairs).toBeGreaterThan(1000);
  }, 60_000);
});

describe("words gone past without meeting them", () => {
  const codes = (ws: { code: string }[]) => ws.map((w) => w.code);
  /** A student at the second place of the market who has met everything before it but `skip` words of the first. */
  const at = (skip: number, lesson: 1 | 2 | 3 = 1) => {
    const [first, second] = market;
    const missing = codes(first.content.words).slice(-skip);
    const seen = new Map(codes(first.content.words).filter((c) => !missing.includes(c)).map((c) => [c, 5]));
    const known = new Set(syllabusPlaces.filter((p) => p.seq < second.seq).flatMap((p) => p.items.map((i) => i.code)));
    return { missing, ...buildPlaceLesson(input(lesson, { place: second, earlier: [first], before: known, seen })) };
  };
  const intros = (exercises: ReturnType<typeof at>["exercises"]) => exercises.flatMap((x, i) => (x.kind === "intro" ? [{ code: x.phrase.code, at: i }] : []));

  it("introduces them first, before anything tests them", () => {
    const { missing, exercises, tested } = at(2);
    expect(intros(exercises).slice(0, 2).map((x) => x.code)).toEqual(missing);
    for (const code of missing) expect(tested.findIndex((t) => t.includes(code))).toBeGreaterThan(intros(exercises).find((x) => x.code === code)!.at);
  });

  it("takes four at a time, and does not use the rest yet", () => {
    const [first, second, third] = market;
    const missing = [first, second].flatMap((p) => codes(p.content.words).slice(-3));
    const seen = new Map([first, second].flatMap((p) => codes(p.content.words)).filter((c) => !missing.includes(c)).map((c) => [c, 5]));
    const known = new Set(syllabusPlaces.filter((p) => p.seq < third.seq).flatMap((p) => p.items.map((i) => i.code)));
    const { exercises, tested } = buildPlaceLesson(input(1, { place: third, earlier: [first, second], before: known, seen }));
    // (those the rest of the lesson uses, as it is the same for everyone; then others up to four)
    const fresh = codes(third.content.words.filter((w) => w.lesson === 1));
    const caught = intros(exercises).map((x) => x.code).filter((c) => !fresh.includes(c!));
    expect(caught.length).toBeGreaterThanOrEqual(4);
    for (const code of missing.filter((c) => !caught.includes(c))) expect(tested.flat()).not.toContain(code);
    for (const code of caught) expect(tested.findIndex((t) => t.includes(code!))).toBeGreaterThan(intros(exercises).find((x) => x.code === code)!.at);
  });

  it("adds nothing for a student who has met them all, or never played that place", () => {
    const [first, second] = market;
    const fresh = codes(second.content.words.filter((w) => w.lesson === 1));
    for (const seen of [new Map(codes(first.content.words).map((c) => [c, 5])), new Map<string, number>()]) {
      const { exercises } = buildPlaceLesson(input(1, { place: second, earlier: [first], seen }));
      expect(intros(exercises).map((x) => x.code)).toEqual(fresh);
    }
  });
});

// The user, 2026-12-31: one kind of question went on for long, and nothing was made until all the reading was done.
describe("the order of the kinds of question", () => {
  it.each(["n5", "n4"] as const)("takes turns, with something to make early and all through (%s)", async (rank) => {
    const { tag, places } = await offlineTagger(rank);
    const below = rank === "n4" ? earlierPlaces("n4").places.flatMap((p) => p.items.map((i) => i.code)) : [];
    const all: { town: number; name: string; seq: number; content: BuiltPlace }[] = [];
    for (const [town, n, f] of placeFiles(rank).filter(([t]) => t !== 2 || rank === "n4")) {
      const p = places.find((x) => x.town === town && x.number === n)!;
      all.push({ town, name: `${rank}-${town}-${n}`, seq: p.seq, content: (await buildPlace(p, f, tag, { pictures: pictureCodes(), categories: wordCategories(rank), ...notesFor(rank), kanaBefore: kanaBefore(places, p.seq) })).built });
    }
    const made = (x: Exercise) => ["build", "type", "say", "recall"].includes(x.kind);
    const form = (x: Exercise) => (x.kind === "choice" ? x.label : x.kind === "build" ? `build ${!!x.say}` : x.kind);
    const [firsts, dull]: [number[], string[]] = [[], []];
    all.forEach((place, i) => {
      const earlier = all.slice(Math.max(0, i - 8), i);
      const known = new Set([...below, ...places.filter((p) => p.seq < place.seq).flatMap((p) => p.items.map((x) => x.code))]);
      const waiting = new Map(earlier.flatMap((p) => p.content.words.map((w) => [w.code, 1] as const)));
      for (const lesson of [1, 2, 3] as const) {
        const { exercises: xs } = buildPlaceLesson({ place, earlier, before: known, seen: standardSeen(earlier, place.seq), lesson, firstTime: true, seed: 1, back: { places: [], waiting } });
        const at = `${place.name}-${lesson}`;
        const again = buildPlaceLesson({ place, earlier, before: known, seen: standardSeen([...earlier, place], place.seq + 1), lesson, firstTime: false, seed: 2, back: { places: [], waiting } }).exercises;
        again.forEach((x, k) => k > 2 && [1, 2, 3].every((n) => form(again[k - n]) === form(x)) && dull.push(`${at} again`));
        xs.forEach((x, k) => k > 2 && [1, 2, 3].every((n) => form(xs[k - n]) === form(x)) && dull.push(at));
        if (place.content.kana?.length) continue; // (letters are shown and heard before anything can be made)
        firsts.push(xs.findIndex(made) + 1);
        let still = 0;
        for (const x of xs) {
          still = made(x) ? 0 : still + 1;
          expect(still, at).toBeLessThanOrEqual(14);
        }
      }
    });
    expect(dull).toEqual([]);
    expect(firsts.length).toBeGreaterThan(100);
    // (17 screens on the average before)
    expect(firsts.reduce((a, b) => a + b, 0) / firsts.length).toBeLessThan(8);
  }, 60_000);
});
