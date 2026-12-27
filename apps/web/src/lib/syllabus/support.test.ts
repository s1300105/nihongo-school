import { describe, expect, it } from "vitest";
import { chance, isCommon, sentencesFor, supportRates } from "./support";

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
});
