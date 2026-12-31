import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { chance, isCommon, personIsPlace, sentencesFor, supportRates, totalWithoutDe } from "./support";

const word = (code: string, label = code, pos = "noun") => ({ code, label, pos });
const sentence = (...words: string[]) => ({ words });

describe("supporting words", () => {
  it("does not count what everyday Japanese uses all the time", () => {
    for (const w of [word("a", "私", "pronoun"), word("b", "三", "number"), word("c", "行く", "verb"), word("d", "好き", "な-adjective")]) expect(isCommon(w)).toBe(true);
    for (const w of [word("e", "店"), word("f", "友達"), word("g", "先生")]) expect(isCommon(w)).toBe(false);
  });

  it("counts a word in the sentences of the places after its own, once a sentence, for each place since", () => {
    const rates = supportRates([
      { words: [word("shop"), word("tea"), word("go", "行く", "verb")], sentences: [sentence("shop"), sentence("tea", "shop")] },
      { words: [word("rain")], sentences: [sentence("rain", "shop", "shop"), sentence("rain", "shop", "go"), sentence("rain")] },
      { words: [], sentences: [sentence("rain", "shop")] },
    ]);
    expect(rates.get("shop")).toEqual({ uses: 3, places: 2, rate: 1.5 });
    expect(rates.get("tea")).toEqual({ uses: 0, places: 2, rate: 0 });
    expect(rates.get("rain")).toEqual({ uses: 1, places: 1, rate: 1 });
    expect(rates.has("go")).toBe(false);
  });

  it("makes a word less likely the more it was met, but never leaves it out", () => {
    expect([0, 5 / 15, 1, 2].map((x) => Number(chance(x).toFixed(2)))).toEqual([1, 0.56, 0.25, 0.11]);
  });

  it("asks for as many sentences as the root of the words before, from 5 to 15", () => {
    expect([0, 9, 121, 440, 2000].map(sentencesFor)).toEqual([5, 5, 11, 15, 15]);
  });

  it("finds sentences that say someone is a place, and no others", () => {
    for (const ja of ["友達はトイレです。", "先生はここです。", "先生はトイレですか。", "いいえ、かっぱさんは橋の上です。", "先生は入口です。友達は出口です。", "友達は店の前でした。"]) expect(personIsPlace(ja), ja).toBe(true);
    for (const ja of ["先生はどこですか。", "トイレはあそこです。", "先生のお茶はそこです。", "あそこの人は英語の先生です。", "そこも友達の店です。", "先生は店の中にいます。", "ここは先生のお手洗いです。", "子供は十歳以下です。"]) expect(personIsPlace(ja), ja).toBe(false);
  });

  it("has none in the drafts", () => {
    const dir = path.resolve(__dirname, "../../../../../content/drafts");
    const drafts = readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith(".json"));
    const [talks, lists] = [drafts.filter((f) => f.startsWith("talks")), drafts.filter((f) => !f.startsWith("talks"))];
    const said = talks.flatMap((f) => (JSON.parse(readFileSync(path.join(dir, f), "utf8")) as { talks: { turns: string[][]; end: string[] }[] }).talks).flatMap((t) => [...t.turns, t.end].map(([ja]) => ja));
    expect(said.filter((ja) => personIsPlace(ja) || totalWithoutDe(ja))).toEqual([]);
    const texts = lists.flatMap((f) => Object.values(JSON.parse(readFileSync(path.join(dir, f), "utf8")) as Record<string, [string, string][]>).flat().map(([ja]) => ja));
    expect(texts.filter(personIsPlace)).toEqual([]);
    expect(texts.filter(totalWithoutDe)).toEqual([]);
  });

  it("finds the price of several things said without で, and no others", () => {
    for (const ja of ["りんごは三つ三百円です。", "三つ、三百円です。", "これは五つ千円ですか。", "みかんは十個五百円です。", "全部三百円です。", "お皿は二枚いくらですか。"]) expect(totalWithoutDe(ja), ja).toBe(true);
    for (const ja of ["りんごは一つ百円です。", "みかんは一個いくらですか。", "三つで三百円です。", "全部で千百円です。", "切符はひとり五百円です。", "三つください。三百円です。", "お皿は一枚百円です。"]) expect(totalWithoutDe(ja), ja).toBe(false);
  });
});
