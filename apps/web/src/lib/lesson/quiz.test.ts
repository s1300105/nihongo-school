import { describe, expect, it } from "vitest";
import type { GlossEntry } from "@/lib/glossary";
import { quizExercises, shortMeaning } from "./quiz";

const w = (n: number, extra: Partial<GlossEntry> = {}): GlossEntry => ({ code: `c${n}`, label: `語${n}`, reading: `ご${n}`, meaning: `meaning ${n}`, ...extra });

describe("word quiz", () => {
  it("cuts a dictionary meaning to its first sense", () => {
    expect(shortMeaning("1. (abbr) puncture,  bursting,  2. punk")).toBe("puncture,  bursting,");
    expect(shortMeaning("to meet; to encounter")).toBe("to meet");
    expect(shortMeaning("shop")).toBe("shop");
  });

  it("asks ten questions with four different choices, one of them right", () => {
    const words = Array.from({ length: 20 }, (_, i) => w(i, i % 4 === 0 ? { picture: `/words/V${i}.webp` } : {}));
    const { exercises, items } = quizExercises(words, 3);
    expect(exercises).toHaveLength(10);
    expect(new Set(items).size).toBe(10);
    for (const x of exercises) {
      if (x.kind !== "choice") throw new Error("not a choice");
      expect(x.options).toHaveLength(4);
      expect(new Set(x.options).size).toBe(4);
      expect(x.options[x.answer]).toBeTruthy();
    }
  });

  it("needs enough words", () => {
    expect(quizExercises([w(1), w(2)], 1).exercises).toEqual([]);
  });
});
