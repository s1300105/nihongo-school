import { describe, expect, it } from "vitest";
import type { BuiltWord } from "@/lib/syllabus/content";
import { speedQuestions } from "./speed";

const word = (n: number, picture = false): BuiltWord => ({
  code: `V${n}`,
  label: `語${n}`,
  reading: `ご${n}`,
  meaning: `meaning ${n}`,
  tier: "use",
  lesson: 1,
  ja: "",
  en: "",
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
    expect(qs.some((q) => q.picture)).toBe(true);
    expect(speedQuestions(words, 7, 40)).toEqual(qs);
  });
});
