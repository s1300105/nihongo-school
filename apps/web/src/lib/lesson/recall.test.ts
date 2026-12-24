import { beforeAll, describe, expect, it } from "vitest";
import type { BuiltWord } from "@/lib/syllabus/content";
import { buildPlace } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { buildPlaceLesson, type PlaceData } from "./place";
import { buildPracticeLesson } from "./practice";
import { canRecall, RECALL_EACH, RECALL_MIN, recallItem, recallRun, saidWord } from "./recall";

let n = 0;
const word = (label: string, reading: string, meaning: string, pos = "noun", more: Partial<BuiltWord> = {}): BuiltWord => ({ code: `T${n++}`, label, reading, meaning, pos, tier: "use", lesson: 1, ja: "", en: "", ...more });
const dog = word("犬", "いぬ", "dog");
const chair = word("いす", "いす", "chair");
const aunt = word("おばさん", "おばさん", "Aunt");
const grandma = word("おばあさん", "おばあさん", "grandmother");
const blue = word("青", "あお", "blue");
const isBlue = word("青い", "あおい", "blue", "i-adjective");
const buy = word("買う", "かう", "to buy", "verb", { group: "u" });
const study = word("勉強", "べんきょう", "to study");
const five = word("五つ", "いつつ", "five", "numeric");
const hospital = word("病院", "びょういん", "hospital");
const all = [dog, chair, aunt, grandma, blue, isBlue, buy, study, five, hospital];
const said = (w: BuiltWord, ...heard: string[]) => saidWord(heard, recallItem(w, all));

describe("saidWord", () => {
  it("takes the word in kanji, in kana, in katakana, and inside what people say around it", () => {
    for (const h of ["犬", "いぬ", "イヌ", "犬です。", "えーと、犬", "いぬだよ"]) expect([h, said(dog, h)]).toEqual([h, true]);
    expect(said(dog, "絵", "犬")).toBe(true); // (any of the recognizer's candidates)
  });
  it("does not take another word, silence, or the English", () => {
    for (const h of ["いす", "椅子", "猫", "", "dog"]) expect([h, said(dog, h)]).toEqual([h, false]);
    expect(said(dog)).toBe(false);
  });
  it("tells words that sound nearly alike apart, and forgives one sound in a long word", () => {
    expect(said(aunt, "おばあさん")).toBe(false);
    expect(said(grandma, "おばさん")).toBe(false);
    expect(said(hospital, "びょおいん")).toBe(true);
    const fish = word("魚", "さかな", "fish");
    expect([said(fish, "さかの"), said(fish, "ひなた"), said(fish, "大きいさかなを")]).toEqual([true, false, true]);
  });
  it("takes any known word with that meaning, a verb's polite form, する, and a number in digits", () => {
    expect([said(blue, "青い"), said(isBlue, "青")]).toEqual([true, true]);
    expect([said(buy, "買います"), said(buy, "かいます"), said(buy, "会います"), said(buy, "あいます")]).toEqual([true, true, false, false]);
    const take = word("取る", "とる", "to take", "verb", { group: "u" });
    const photo = word("撮る", "とる", "to take (a photo)", "verb", { group: "u" });
    const time = word("かかる", "かかる", "to take (time)", "verb", { group: "u" });
    expect(recallItem(photo, [take, photo, time]).answers).toEqual(["撮る", "とる", "撮ります", "とります"]);
    expect([said(study, "勉強する"), said(study, "勉強")]).toEqual([true, true]);
    expect([said(five, "5つ"), said(five, "六つ")]).toEqual([true, false]);
  });
});

describe("recallRun", () => {
  it("asks only words whose English is enough to tell them, each English once", () => {
    expect(canRecall(word("これ", "これ", "this", "interjection"))).toBe(false);
    expect(canRecall(word("〜個", "こ", "pieces"))).toBe(false);
    expect(canRecall({ ...dog, tier: "know" })).toBe(false);
    const run = recallRun(all, all)!;
    const en = run.x.kind === "recall" ? run.x.items.map((i) => i.en) : [];
    expect(en).toEqual(["dog", "chair", "Aunt", "grandmother", "blue"]);
    expect(recallRun([dog, chair], all)).toBeNull();
  });
});

describe("in the lessons", () => {
  const places: PlaceData[] = [];
  beforeAll(async () => {
    const { tag, places: rows } = await offlineTagger("n5");
    const opts = { pictures: pictureCodes(), categories: wordCategories("n5"), ...notesFor("n5") };
    for (const [t, k, f] of placeFiles("n5").filter(([t]) => t <= 3)) {
      const p = rows.find((x) => x.town === t && x.number === k)!;
      places.push({ seq: p.seq, content: (await buildPlace(p, f, tag, { ...opts, kanaBefore: kanaBefore(rows, p.seq) })).built });
    }
    places.sort((a, b) => a.seq - b.seq);
  }, 60000);

  it("asks words already taught, from the second lesson on", () => {
    let runs = 0;
    places.forEach((place, i) => {
      const earlier = places.slice(Math.max(0, i - 8), i);
      const before = new Set(places.slice(0, i).flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => x.code)));
      const taught = new Set(places.slice(0, i + 1).flatMap((p) => p.content.words.map((w) => w.label)));
      const practice = place.content.practice ?? 0;
      const lessons = [
        ...([1, 2, 3] as const).map((lesson) => buildPlaceLesson({ place, earlier, before, seen: new Map(), lesson, firstTime: true, seed: 1 })),
        ...Array.from({ length: practice }, (_, k) => buildPracticeLesson({ place, earlier, before, seen: new Map(), waiting: new Map(), index: k + 1, practice, firstTime: true, seed: 1 })),
      ];
      lessons.forEach(({ exercises, tested }, k) =>
        exercises.forEach((x, j) => {
          if (x.kind !== "recall") return;
          runs++;
          expect(k).toBeGreaterThan(0);
          expect(tested[j]).toEqual([]);
          expect(x.items.length).toBeGreaterThanOrEqual(RECALL_MIN);
          expect(x.items.length).toBeLessThanOrEqual(RECALL_EACH);
          for (const w of x.items) {
            expect(taught.has(w.text)).toBe(true);
            expect(saidWord([w.text], w) && saidWord([w.reading], w)).toBe(true);
            for (const other of w.near) expect([w.text, other, saidWord([other], w)]).toEqual([w.text, other, false]);
          }
        }),
      );
    });
    expect(runs).toBeGreaterThan(places.length);
  }, 30000);
});
