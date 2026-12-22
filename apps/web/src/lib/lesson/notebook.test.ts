import { describe, expect, it } from "vitest";
import type { BuiltHomework, BuiltPlace, BuiltWord } from "@/lib/syllabus/content";
import { makeNotebook } from "./notebook";

const word = (code: string, label: string): BuiltWord => ({ code, label, reading: label, meaning: code, tier: "use", lesson: 1, ja: "", en: "", pos: "noun" });
/** 火曜日に行きます。 with Kappa's 木曜日 in its place, and another way to correct it. */
const page = (alt: string): BuiltHomework => ({
  ja: "火曜日に行きます。",
  parts: ["木曜日", "に", "行きます", "。"].map((text) => ({ text, tile: text !== "。" })),
  wrong: 0,
  fix: "火曜日",
  alt,
  en: "I'll go on Tuesday.",
  why: "The teacher wrote Tuesday.",
  words: ["TUE", "GO"],
  grammar: [],
  codes: ["TUE"],
});
const words = [word("TUE", "火曜日"), word("THU", "木曜日"), word("FRI", "金曜日"), word("SUN", "日曜日"), word("GO", "行きます")];
const pages = (over: Partial<BuiltPlace>, met: string[]) =>
  makeNotebook({
    places: [{ seq: 1, content: { words, grammar: [], sentences: [], dialogue: [], ...over } as unknown as BuiltPlace }],
    met: new Set(met),
    weight: new Map([["TUE", 3]]),
    strong: new Set(),
    kanaLabels: new Map(),
    rand: () => 0.9,
  }).length;

// review of #469: a page's right sentence could be read, but the other correction was a word of the next lesson.
describe("a word not met yet in a wrong answer", () => {
  const met = ["TUE", "THU", "SUN", "GO"];
  it("keeps the page back until it is met", () => {
    for (const kind of ["translate", "homework"] as const) {
      expect(pages({ [kind]: [page("金曜日")] }, met)).toBe(0);
      expect(pages({ [kind]: [page("金曜日")] }, [...met, "FRI"])).toBe(1);
      expect(pages({ [kind]: [page("日曜日")] }, met)).toBe(1);
    }
  });
  it("also when Kappa wrote it himself", () => {
    expect(pages({ translate: [page("日曜日")] }, ["TUE", "SUN", "GO"])).toBe(0);
  });
  it("does not hold back a wrong form or particle", () => {
    expect(pages({ translate: [page("火曜日で")] }, met)).toBe(1);
  });
});
