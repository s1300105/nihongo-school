import { describe, expect, it } from "vitest";
import type { BuiltWord } from "@/lib/syllabus/content";
import { speedQuestions } from "./speed";

const word = (n: number, picture = false): BuiltWord => ({
  category: "things",
  pos: "noun",
  code: `V${n}`,
  label: `語${n}`,
  reading: `ご${n}`,
  meaning: ["apple", "bread", "water", "tea", "fish", "rice", "milk", "egg", "cake", "salt", "soup", "meat"][n],
  tier: "use",
  lesson: 1,
  ja: `これは語${n}です。`,
  en: `This is thing ${n}.`,
  ...(picture ? { picture: `/words/V${n}.webp` } : {}),
});

describe("speedQuestions", () => {
  it("needs enough words", () => {
    expect(speedQuestions([1, 2, 3].map((n) => word(n)), 1)).toEqual([]);
  });

  it("asks about the words, each question with one right answer among four, never the same word twice in a row", () => {
    const words = Array.from({ length: 10 }, (_, i) => word(i, i % 2 === 0));
    const qs = speedQuestions(words, 7, 40);
    expect(qs.length).toBe(40);
    qs.forEach((q, i) => {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      if (i > 0) expect(q.code).not.toBe(qs[i - 1].code);
    });
    // Words come in sentences: a Japanese prompt is a sentence with the word highlighted.
    for (const q of qs) if (q.promptJa) expect(q.mark && q.prompt.includes(q.mark) && q.prompt.length > q.mark.length).toBeTruthy();
    expect(qs.some((q) => !q.promptJa && q.optionsJa)).toBe(true);
    expect(speedQuestions(words, 7, 40)).toEqual(qs);
  });

  it("does not ask what was just answered again for another word of the same sentence", () => {
    // (three words in one sentence, as はい、そうです。 has)
    const words = Array.from({ length: 8 }, (_, i) => ({ ...word(i), ...(i < 3 ? { ja: "語0は語1の語2です。", en: "Thing 0 is." } : {}) }));
    for (let seed = 1; seed <= 50; seed++) {
      const pairs = speedQuestions(words, seed, 40).map((q) => [q.prompt, q.options[q.answer]].sort().join());
      expect(pairs).toHaveLength(40);
      expect(pairs.filter((p, i) => p === pairs[i - 1])).toEqual([]);
    }
  });

  it("asks as many as wanted even when all the words share a sentence", () => {
    const words = Array.from({ length: 8 }, (_, i) => ({ ...word(i), en: "Yes." }));
    expect(speedQuestions(words, 3, 40).length).toBe(speedQuestions(words.map((w, i) => ({ ...w, en: `Yes ${i}.` })), 3, 40).length);
  });
});
