import { describe, expect, it } from "vitest";
import type { GlossEntry } from "@/lib/glossary";
import { quizExercises, shortMeaning } from "./quiz";

const w = (n: number, extra: Partial<GlossEntry> = {}): GlossEntry => ({ code: `c${n}`, label: `語${n}`, reading: `ご${n}`, meaning: `meaning ${n}`, ...extra });

describe("word quiz", () => {
  it("cuts a dictionary meaning to its first sense", () => {
    expect(shortMeaning("1. (abbr) puncture,  bursting,  2. punk")).toBe("puncture,  bursting,");
    expect(shortMeaning("to meet; to encounter")).toBe("to meet");
    expect(shortMeaning("what (なに; なん before です)")).toBe("what");
    expect(shortMeaning("shop")).toBe("shop");
  });

  it("keeps a short note that tells two words apart (review-76)", () => {
    expect(shortMeaning("to stand (something) up")).toBe("to stand (something) up");
    expect(shortMeaning("that (over there); yonder")).toBe("that (over there)");
  });

  it("plays the word's own recording after a picture (review-76)", () => {
    const words = Array.from({ length: 12 }, (_, i) => w(i, { picture: `/words/V${i}.webp` }));
    const asked = quizExercises(words, 3).exercises.flatMap((x) => (x.kind === "choice" && x.picture ? [x] : []));
    expect(asked.length).toBeGreaterThan(0);
    for (const x of asked) expect([x.sayAfter, x.spoken]).toEqual([`${x.options[x.answer]}・${x.spoken}`, x.options[x.answer].replace("語", "ご")]);
  });

  it("asks ten questions with four different choices, one of them right", () => {
    const words = Array.from({ length: 20 }, (_, i) => w(i, i % 4 === 0 ? { picture: `/words/V${i}.webp` } : {}));
    const { exercises, items } = quizExercises(words, 3);
    expect(exercises).toHaveLength(10);
    expect(new Set(items).size).toBe(10);
    // (words of any level: their furigana comes from the dictionary's own reading)
    for (const x of exercises) if (x.kind === "choice") for (const t of [x.prompt, ...x.options]) if (/^語/.test(t)) expect(x.readings?.[t]).toBe(t.replace("語", "ご"));
    for (const x of exercises) {
      if (x.kind !== "choice") throw new Error("not a choice");
      expect(x.options).toHaveLength(4);
      expect(new Set(x.options).size).toBe(4);
      expect(x.options[x.answer]).toBeTruthy();
    }
  });

  it("never offers a second right answer, nor two choices that read the same", () => {
    const d = (label: string, meaning: string) => ({ code: label, label, reading: label, meaning });
    const words = [
      d("それ", "that (near you)"), d("その", "that (near you)"), d("あれ", "that (over there)"), d("はい", "yes"), d("ええ", "yes; yeah"),
      d("おはよう", "good morning"), d("おはようございます", "good morning (polite)"), d("作る", "to make"), d("する", "to do, to make"), d("ノート", "notebook"),
      d("ねこ", "cat"), d("いぬ", "dog"), d("水", "water"),
    ];
    const same = [["それ", "その", "あれ"], ["はい", "ええ"], ["おはよう", "おはようございます"], ["作る", "する"]];
    for (let seed = 1; seed <= 300; seed++) {
      const { exercises, items } = quizExercises(words, seed);
      expect(exercises).toHaveLength(10);
      exercises.forEach((x, i) => {
        if (x.kind !== "choice") throw new Error("not a choice");
        expect(new Set(x.options).size).toBe(4);
        const twins = same.find((g) => g.includes(items[i])) ?? [];
        if (x.optionsJa) expect(x.options.filter((o) => twins.includes(o))).toEqual(twins.length ? [items[i]] : []);
        if (items[i] === "あれ") expect(x.optionsJa ? x.prompt : x.options[x.answer]).toBe("that (over there)");
      });
    }
  });

  it("needs enough words", () => {
    expect(quizExercises([w(1), w(2)], 1).exercises).toEqual([]);
  });
});
