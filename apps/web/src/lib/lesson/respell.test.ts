import { describe, expect, it } from "vitest";
import { placeFiles } from "@/lib/syllabus/offline";
import { saidAloud } from "./aloud";
import { bySound, saidLine } from "./kana";
import { saidWord } from "./recall";
import { respell } from "./respell";
import WORDS from "./said-words.json";

const word = (h: string, ...answers: string[]) => saidWord([h], { answers, near: [] });
const sentence = (h: string, a: string) => saidAloud([h], [a], "sentence");

describe("respell (the user, 2026-12-27: said right and marked wrong)", () => {
  it("takes a word heard in other kanji of the same sound", () => {
    for (const [h, ...a] of [["面白い", "おもしろい"], ["醤油", "しょうゆ"], ["温かい", "暖かい", "あたたかい"], ["鶏肉", "とり肉", "とりにく"], ["入り口", "入口", "いりぐち"], ["葵", "青い", "あおい"], ["飼う", "買う", "かう"]])
      expect([h, word(h, ...a)]).toEqual([h, true]);
  });
  it("takes a sentence with such a word, in any form of it", () => {
    for (const [h, a] of [["醤油はどこですか", "しょうゆはどこですか。"], ["どの景観ですか", "どの警官ですか。"], ["その本は面白かったです", "その本はおもしろかったです。"], ["パンを飼いました", "パンを買いました。"], ["花火が一番好きでした", "花火がいちばん好きでした。"], ["花火が1番好きでした", "花火がいちばん好きでした。"]])
      expect([h, sentence(h, a), saidLine([h], [a], [])]).toEqual([h, true, true]);
  });
  it("does not take another word", () => {
    for (const [h, ...a] of [["椅子", "犬", "いぬ"], ["前", "先", "さき"]]) expect([h, word(h, ...a)]).toEqual([h, false]);
    for (const h of ["お婆さん", "お祖母さん", "おばあさん"]) expect([h, saidWord([h], { answers: ["おばさん"], near: ["おばあさん"] })]).toEqual([h, false]);
    expect(word("会います", "買います", "かいます")).toBe(false);
  });
  it("leaves what the answers and the wrong answers write, and pieces of longer words", () => {
    expect(respell("橋です", ["箸です"], ["橋です"])).toBe("橋です");
    expect(respell("日曜日", ["火"])).toBe("日曜日");
    expect(respell("おもしろい", ["おもしろい"])).toBe("おもしろい");
  });
  it("only changes a word into one of the same sound: no spelling passes for a word that sounds otherwise", () => {
    const answers = [...new Set(Object.values(WORDS).flatMap((r) => r.split("|")))];
    const bad: string[] = [];
    for (const [w, r] of Object.entries(WORDS)) {
      const sounds = r.split("|").map(bySound);
      for (const a of answers.filter((_, i) => i % 7 === w.length % 7)) {
        const as = respell(w, [a]);
        if (as !== w && bySound(as) === bySound(a) && !sounds.includes(bySound(a))) bad.push(`${w} ${a}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it("changes nothing in the sentences of the content", () => {
    for (const level of ["n5", "n4"] as const)
      for (const [, , f] of placeFiles(level)) for (const [ja] of (f as unknown as { sentences: [string][] }).sentences) expect(respell(ja, [ja])).toBe(ja);
  });
});
