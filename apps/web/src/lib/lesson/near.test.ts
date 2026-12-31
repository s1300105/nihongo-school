import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, type BuiltSentence, type BuiltWord } from "@/lib/syllabus/content";
import { offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { rng } from "./build";
import { makeKit, PARTICLES } from "./kit";
import { contrasts, kanaNear, otherForm, particleNear, piecesContrast, sameEnglish, toldApart } from "./near";
import { buildPlaceLesson, type PlaceData } from "./place";
import { readsSentence } from "./readable";
import { buildSetLesson } from "./set";

describe("what is mixed up with what", () => {
  it("knows the sets, the numbers and the letters that look alike", () => {
    expect(contrasts("これ", "それ") && contrasts("右", "左") && contrasts("乗る", "降りる")).toBe(true);
    // (these can both be right)
    expect(contrasts("晩", "夜") || contrasts("そば", "隣") || contrasts("安い", "低い")).toBe(false);
    expect(piecesContrast("何です", "誰です") && piecesContrast("三時", "四時") && piecesContrast("三時", "三時間") && piecesContrast("二枚", "二本")).toBe(true);
    expect(piecesContrast("二つ", "二個") || piecesContrast("何です", "誰")).toBe(false);
    expect(kanaNear("さ", "き") && kanaNear("シ", "ツ") && kanaNear("か", "が")).toBe(true);
    expect(kanaNear("あ", "か")).toBe(false);
    expect(particleNear("に", "で")).toBeGreaterThan(particleNear("に", "も"));
  });
  it("offers それ and あれ, 兄 and 弟 against each other only when the English tells them apart", () => {
    expect(toldApart("それ", "あれ", "What is that?")).toBe(false);
    expect(toldApart("あれ", "それ", "What is that over there?")).toBe(true);
    expect(toldApart("これ", "それ", "What is this?") && toldApart("それ", "これ", "What is that?") && toldApart("それ", "どれ", "How much is it?")).toBe(true);
    expect(toldApart("これ", "それ", "How much is it?")).toBe(false);
    expect(toldApart("兄", "弟", "My brother is tall.")).toBe(false);
    expect(toldApart("兄", "弟", "My older brother is tall.")).toBe(true);
    // (何か選びましょう, どれか選びましょう; review of #1089)
    expect(toldApart("何", "どれ", "Let's choose something.")).toBe(false);
    expect(toldApart("何", "どれ", "What is this?")).toBe(true);
    // (the user, 2026-12-29: お茶 is "tea, green tea")
    expect(toldApart("お茶", "紅茶", "I drink tea.")).toBe(false);
    expect(toldApart("お茶", "紅茶", "Is this green tea or black tea?")).toBe(true);
    expect(toldApart("紅茶", "お茶", "I drink black tea.") && toldApart("お茶", "コーヒー", "I drink tea.")).toBe(true);
  });
  it("offers another form of a verb only when the English shows which", () => {
    expect(otherForm("行きます", "行きました", "I go to the station.", false)).toBe(true);
    expect(otherForm("行きます", "行きません", "Will you go?", true)).toBe(false);
    expect(otherForm("わかりました", "わかります", "I understood.", false)).toBe(false);
    expect(otherForm("行きます", "来ます", "I go.", false)).toBe(false);
  });
});

describe("two English sentences for one Japanese one (review of #1089)", () => {
  it.each([
    ["Yesterday was rainy.", "Yesterday the weather was rainy."],
    ["The fireworks were beautiful but a little short.", "The fireworks were beautiful. But they were a little short."],
    ["I'll call my parents over.", "I'll call my parents."],
    ["Thank you for the bento, Kitsune.", "Kitsune, thank you for the bento meal."],
    ["Well then, see you tomorrow.", "See you tomorrow, then."],
    ["The village is near, isn't it?", "The village is near."],
    ["You're good at driving, aren't you?", "You're good at driving."],
    ["I found the old man's house!", "We found the old man's house."],
    ["Is it straight ahead?", "Do I go straight ahead?"],
    ["I'll be back by 5:00.", "I'll be home by 5:00."],
    ["I want to be a person like that.", "I want to become a person like that."],
  ])("%s / %s", (a, b) => expect(sameEnglish(a, b)).toBe(true));
  it.each([
    ["I go to the station.", "I don't go to the station."],
    ["Is it hot?", "It's hot."],
    ["It was hot.", "It's hot."],
    ["The toilet is there.", "The toilet is over there."],
    ["Which one is the water?", "Which one is my water?"],
    ["I go to the town.", "I go to the village."],
  ])("not %s / %s", (a, b) => expect(sameEnglish(a, b)).toBe(false));
});

describe("the wrong answers of a lesson", () => {
  // The market's places, as the database stores them.
  const market: PlaceData[] = [];
  let before: (seq: number) => Set<string>;
  beforeAll(async () => {
    const { tag, places } = await offlineTagger("n5");
    before = (seq) => new Set(places.filter((x) => x.seq < seq).flatMap((x) => x.items.map((i) => i.code)));
    for (const [t, n, f] of placeFiles("n5").filter(([t]) => t <= 2)) {
      const p = places.find((x) => x.town === t && x.number === n)!;
      market.push({ seq: p.seq, town: t, number: n, content: (await buildPlace(p, f, tag, { pictures: pictureCodes(), categories: wordCategories("n5") })).built } as PlaceData);
    }
  }, 60000);
  const at = (n: number) => market.findIndex((p) => (p as PlaceData & { town: number; number: number }).town === 2 && (p as PlaceData & { number: number }).number === n);
  const spares = (s: BuiltSentence, tiles: string[]) => {
    const left = [...tiles];
    for (const t of s.tiles) left.splice(left.indexOf(t), 1);
    return left;
  };

  it("puts the words mixed up with the sentence's own among the tiles: それ or どれ beside これ", () => {
    const places = market.slice(0, at(3) + 1);
    const words = new Map<string, BuiltWord>(places.flatMap((p) => p.content.words).map((w) => [w.code, w]));
    const taught = new Set([...before(places.at(-1)!.seq), ...[...places.at(-1)!.content.words, ...places.at(-1)!.content.grammar].map((x) => x.code)]);
    const sentences = places.flatMap((p) => p.content.sentences).filter((s) => readsSentence(s, taught));
    const asked = sentences.filter((s) => s.tiles.includes("これ") && /this|these/i.test(s.en));
    expect(asked.length).toBeGreaterThan(3);
    for (const heard of [false, true])
      for (const [i, s] of asked.entries()) {
        const kit = makeKit({ rand: rng(i + 1), known: [...words.values()], wordByCode: words, isCore: () => true, particles: new Set(sentences.flatMap((x) => x.tiles.filter((t) => PARTICLES.has(t)))), sentences, gated: false, koreKnown: true });
        const x = kit.build(s, heard);
        const spare = spares(s, x.kind === "build" ? x.tiles : []);
        expect(spare.length).toBe(3);
        // (これじゃないです。それをおねがいします。 has それ beside これ already, as one of its own tiles)
        expect([...s.tiles, ...spare].some((t) => ["それ", "あれ", "どれ"].includes(t)), `${s.ja} ${spare.join(" ")}`).toBe(true);
      }
  });

  const tiled = (ja: string, en: string, tiles: string[]): BuiltSentence => ({ ja, en, accepted: [], tiles, words: [], grammar: [] });
  const kitOf = (sentences: BuiltSentence[], seed: number) =>
    makeKit({ rand: rng(seed), known: [], wordByCode: new Map(), isCore: () => true, particles: new Set(), sentences, gated: false, koreKnown: true });

  it("never has the other way to thank, where the English does not say how politely (review of #1089)", () => {
    const thanks = tiled("ありがとう、きつねさん。", "Thanks, Kitsune.", ["ありがとう", "きつねさん"]);
    const others = [tiled("どうもありがとうございます。", "Thank you very much.", ["どうも", "ありがとうございます"]), tiled("水と魚です。", "Water and fish.", ["水", "と", "魚です"])];
    for (let seed = 1; seed <= 20; seed++) {
      const x = kitOf([thanks, ...others], seed).build(thanks, false);
      if (x.kind === "build") for (const t of ["どうも", "ありがとうございます"]) expect(x.tiles).not.toContain(t);
    }
  });

  it("never put 用意 beside 準備 in the sentence it stands in (review of #1089)", () => {
    const t = tiled("電灯を準備しておきましょう。", "Let's get the lamp ready.", ["電灯", "を", "準備しておきましょう"]);
    const rest = ["用意しておきましょう", "水", "魚", "パン"].map((x) => tiled(`${x}。`, x, [x]));
    for (let seed = 1; seed <= 10; seed++) {
      // (nor when it is heard: with the sound off, its English is shown instead)
      for (const heard of [false, true]) {
        const x = kitOf([t, ...rest], seed).build(t, heard);
        expect(x.kind === "build" && x.tiles.includes("用意しておきましょう")).toBe(false);
      }
    }
  });

  it("are not all mixed up with the answer twice in a row (review of #1089)", () => {
    const t = tiled("今日です。", "It's today.", ["今日です"]);
    const rest = ["明日です", "昨日です", "あさってです", "おとといです", "水です", "魚です", "パンです"].map((x) => tiled(`${x}。`, x, [x]));
    const days = (x: ReturnType<ReturnType<typeof makeKit>["build"]>) => (x.kind === "build" ? x.tiles.filter((y) => ["明日です", "昨日です", "あさってです", "おとといです"].includes(y)).length : 0);
    for (let seed = 1; seed <= 20; seed++) {
      const kit = kitOf([t, ...rest], seed);
      const first = kit.build(t, false);
      expect(days(first)).toBe(3);
      kit.shown(first);
      const second = kit.build(t, false);
      expect(days(second)).toBe(2);
      kit.shown(second);
      expect(days(kit.build(t, false))).toBe(3);
      // The same beside a question made by another kit (everyone's, before or after the student's own).
      const [after, between] = [kitOf([t, ...rest], seed), kitOf([t, ...rest], seed)];
      after.shown(first);
      expect(days(after.build(t, false))).toBe(2);
      between.ahead(first);
      expect(days(between.build(t, false))).toBe(2);
      between.ahead(undefined);
      expect(days(between.build(t, false))).toBe(3);
    }
  });

  it("are all of what has been learned by then", () => {
    // Every piece offered stands in a sentence that can be read by the end of the lesson.
    let seen = 0;
    for (const n of [2, 3, 6, 9]) {
      const i = at(n);
      const place = market[i];
      const earlier = market.slice(Math.max(0, i - 8), i);
      const known = before(place.seq);
      for (const lesson of [1, 2, 3, 4, 5, 8] as const) {
        const taught = new Set([...known, ...[...place.content.words, ...place.content.grammar].filter((x) => lesson > 2 || x.lesson <= lesson).map((x) => x.code)]);
        const readable = [...earlier, place].flatMap((p) => p.content.sentences).filter((s) => readsSentence(s, taught));
        const tiles = new Set(readable.flatMap((s) => s.tiles));
        const labels = new Set([...earlier, place].flatMap((p) => p.content.words).filter((w) => taught.has(w.code)).map((w) => w.label));
        const common = { place, earlier, before: known, seen: new Map(), firstTime: true, seed: 3 };
        const made = [
          ...(lesson <= 3 ? [buildPlaceLesson({ ...common, lesson: lesson as 1 | 2 | 3 } as Parameters<typeof buildPlaceLesson>[0])] : []),
          buildSetLesson({ ...common, waiting: new Map(), lesson } as Parameters<typeof buildSetLesson>[0]),
        ];
        for (const x of made.flatMap((m) => m.exercises)) {
          const offered = x.kind === "build" ? x.tiles : x.kind === "fill" && PARTICLES.has(x.options[x.answer]) ? x.options : [];
          for (const t of offered) expect(tiles.has(t), `2-${n}-${lesson}: ${t}`).toBe(true);
          if (x.kind === "choice" && x.optionsJa && x.picture) for (const o of x.options) expect(labels.has(o) || tiles.has(o) || readable.some((s) => s.ja === o), `2-${n}-${lesson}: ${o}`).toBe(true);
          seen += offered.length;
        }
      }
    }
    expect(seen).toBeGreaterThan(500);
  });
});
