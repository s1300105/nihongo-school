import { describe, expect, it } from "vitest";
import { saidAloud, saidStart } from "./aloud";
import { placeFiles } from "@/lib/syllabus/offline";
import { bySound } from "./kana";

const sentence = (h: string, a: string) => saidAloud([h], [a], "sentence");

describe("saidAloud (the user, 2026-12-26: it passed while still speaking)", () => {
  it("does not pass the start of a sentence, and says that it is only the start", () => {
    for (const [h, a] of [
      ["りんごを三つ", "りんごを三つください。"],
      ["私は毎日", "私は毎日学校に行きます。"],
      ["私は毎日学校に", "私は毎日学校に行きます。"],
      ["これは私の", "これは私の本です。"],
      ["これは私の本", "これは私の本です。"],
    ]) {
      expect([h, sentence(h, a)]).toEqual([h, false]);
      expect([h, saidStart([h], [a])]).toEqual([h, true]);
    }
  });
  it("passes the whole sentence, in kanji or kana, a sound or two mistaken", () => {
    const a = "私は毎日学校に行きます。";
    for (const h of ["私は毎日学校に行きます", "わたしはまいにちがっこうにいきます", "私は毎日学校行きます", "わたしわまいにちがっこにいきます", "えーと私は毎日学校に行きます"]) {
      expect([h, sentence(h, a)]).toEqual([h, true]);
      expect([h, saidStart([h], [a])]).toEqual([h, false]);
    }
    expect(sentence("リンゴを3つください", "りんごを三つください。")).toBe(true);
  });
  it("does not pass another sentence of the same shape, or another number", () => {
    for (const [h, a] of [["猫が好きです", "魚が好きです。"], ["りんごを二つください", "りんごを三つください。"], ["本を読みます", "水を飲みます。"], ["", "水を飲みます。"]]) expect([h, sentence(h, a)]).toEqual([h, false]);
    expect(saidStart(["猫がいます"], ["水を飲みます。"])).toBe(false);
  });
  it("asks a word nearly to the sound", () => {
    const word = (h: string, ...a: string[]) => saidAloud([h], a, "word");
    expect([word("店", "店", "みせ"), word("みせです", "店", "みせ"), word("さかの", "魚", "さかな")]).toEqual([true, true, true]);
    expect([word("さか", "魚", "さかな"), word("いす", "犬", "いぬ")]).toEqual([true, false]);
  });
  it("takes every sentence of the content said whole, and none said to its middle", async () => {
    const missed: string[] = [];
    const early: string[] = [];
    let n = 0;
    for (const level of ["n5", "n4"] as const) {
      for (const [, , f] of placeFiles(level))
        for (const [ja] of (f as unknown as { sentences: [string][] }).sentences) {
          n++;
          if (!sentence(ja, ja)) missed.push(ja);
          const half = ja.slice(0, Math.ceil(ja.length / 2));
          if (bySound(ja).length - bySound(half).length >= 2 && sentence(half, ja)) early.push(ja);
        }
    }
    expect(n).toBeGreaterThan(1000);
    expect([missed, early]).toEqual([[], []]);
  }, 60000);
});
