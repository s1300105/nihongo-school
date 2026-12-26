import { describe, expect, it } from "vitest";
import type { BuiltHomework, BuiltPlace, BuiltWord } from "@/lib/syllabus/content";
import { makeNotebook, type NotebookInput } from "./notebook";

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
const made = (over: Partial<BuiltPlace>, met: string[], more: Partial<NotebookInput> = {}) =>
  makeNotebook({
    places: [{ seq: 1, content: { words, grammar: [], sentences: [], dialogue: [], ...over } as unknown as BuiltPlace }],
    met: new Set(met),
    weight: new Map([["TUE", 3]]),
    strong: new Set(),
    kanaLabels: new Map(),
    rand: () => 0.9,
    ...more,
  });
const pages = (over: Partial<BuiltPlace>, met: string[]) => made(over, met).length;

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

// review-80: 暮れる was graded by a page that had only 揺れる, as its mistake had been left out.
describe("a mistake Kappa did not make this time", () => {
  const met = ["TUE", "THU", "SUN", "GO"];
  const mixed = { ...page("日曜日"), codes: ["TUE", "THU"] };
  it("does not grade the word that was only in it", () => {
    const right = made({ translate: [mixed] }, met, { rand: () => 0.1 });
    expect(right[0].x).toMatchObject({ lines: [{ right: mixed.ja }] });
    expect(JSON.stringify(right[0].x)).not.toContain("木曜日");
    expect(right[0].tested).toEqual(["TUE"]);
    const wrong = made({ translate: [mixed] }, met);
    expect(wrong[0].tested).toEqual(["TUE", "THU"]);
  });
  it("nor when his homework is handed in right", () => {
    const strong = new Set(["TUE", "THU"]);
    expect(made({ homework: [mixed] }, met, { strong, rand: () => 0.1 })[0].tested).toEqual(["TUE"]);
    expect(made({ homework: [mixed] }, met, { strong })[0].tested).toEqual(["TUE", "THU"]);
  });
  it("grades in an essay only the words of the mistakes that are there, and those of its lines", () => {
    const line = { ja: mixed.ja, en: mixed.en, words: mixed.words, grammar: [], parts: mixed.parts, mistake: { wrong: 0, fix: mixed.fix, alt: mixed.alt, why: mixed.why, codes: mixed.codes } };
    const essay = [{ title: "My week", lines: [line] }] as unknown as BuiltPlace["essay"];
    const rolls = [0.5, 0.1, 0.9]; // (luck, then whether the mistake stays)
    let n = 0;
    expect(made({ essay }, met, { rand: () => rolls[Math.min(n++, 2)] })[0].tested).toEqual(["TUE", "THU"]);
    expect(made({ essay }, met, { rand: () => 0.9 })[0].tested).toEqual(["TUE"]);
  });
  it("is made all the same when the page would test nothing without it", () => {
    const other = { ...mixed, codes: ["THU"] };
    const [p] = made({ translate: [other] }, met, { rand: () => 0.1, weight: new Map([["SUN", 1]]) });
    expect(p.tested).toEqual(["THU"]);
    expect(JSON.stringify(p.x)).toContain("木曜日");
  });
});

// review-80: 増える came back 28 times in the same page, 割合 23 times in the shortest of its four sentences.
describe("an item that keeps coming back", () => {
  const met = ["TUE", "THU", "SUN", "GO"];
  const sentence = (ja: string) => ({ ja, en: ja, tiles: ["火曜日", ja.slice(3, -1)], accepted: [], words: ["TUE"], grammar: [] });
  const sentences = ["火曜日です。", "火曜日は雨です。", "火曜日は休みです。"].map(sentence) as unknown as BuiltPlace["sentences"];
  const says = (over: Partial<BuiltPlace>, n: number) => made(over, met, { times: new Map([["TUE", n]]) }).map((p) => (p.x as { say: string }).say);
  it("meets its page and each of its sentences by turns", () => {
    const first = "火曜日に行きます。";
    const others = [1, 2, 4].map((n) => says({ translate: [page("日曜日")], sentences }, n).filter((x) => x !== first));
    expect(others).toEqual(sentences.map((x) => [x.ja]));
    for (const n of [0, 3]) expect(says({ translate: [page("日曜日")], sentences }, n)).toEqual([first]);
  });
  it("meets another sentence each time when no page has it", () => {
    expect(new Set([0, 1, 2].map((n) => says({ sentences }, n)[0])).size).toBe(3);
  });
  // review of #997: 承知する got a second sentence while 割合 had none.
  it("gives the room to what no page has first, and a second meeting only what is left", () => {
    const many = Array.from({ length: 12 }, (_, i) => word(`W${i}`, `語${i}`));
    const one = many.map((w) => ({ ja: `${w.label}です。`, en: w.label, tiles: [w.label], accepted: [], words: [w.code], grammar: [] }));
    const again = ["火曜日です。", "火曜日は雨です。"].map(sentence);
    const all = { translate: [page("日曜日")], words: [...words, ...many], sentences: [...again, ...one] } as unknown as Partial<BuiltPlace>;
    const run = (n: number) =>
      made(all, [...met, ...many.map((w) => w.code)], { times: new Map([["TUE", 1]]), weight: new Map([["TUE", 9], ...many.slice(0, n).map((w) => [w.code, 1] as [string, number])]) });
    const full = run(12).flatMap((p) => p.tested);
    expect(full.filter((c) => c === "TUE")).toHaveLength(1);
    expect(full.filter((c) => c.startsWith("W"))).toHaveLength(9);
    expect(run(3).flatMap((p) => p.tested).filter((c) => c === "TUE")).toHaveLength(2);
  });
});

// app-129: over 90 days of lessons and one review a day, more was due every week than ten items took off.
describe("what else is due", () => {
  const met = ["TUE", "THU", "SUN", "GO"];
  const sentence = (ja: string, words: string[]) => ({ ja, en: ja, tiles: ["火曜日", ja.slice(3, -1)], accepted: [], words, grammar: [] });
  const sentences = [sentence("火曜日です。", ["TUE"]), sentence("火曜日に行きますね。", ["TUE", "GO"])] as unknown as BuiltPlace["sentences"];
  it("is tested by the pages that use it, which are not about it", () => {
    const [p] = made({ translate: [page("日曜日")] }, met, { also: new Set(["GO", "SUN"]) });
    expect(p).toMatchObject({ tested: ["TUE", "GO"], covers: ["TUE"], used: ["GO"] });
    const [about] = made({ translate: [{ ...page("日曜日"), codes: ["TUE", "GO"] }] }, met, { also: new Set(["GO"]) });
    expect(about).toMatchObject({ tested: ["TUE", "GO"], used: [] });
    expect(made({ translate: [page("日曜日")] }, met)[0].used).toEqual([]);
  });
  it("decides which sentence an item without a page meets", () => {
    const say = (also: string[]) => (made({ sentences }, met, { also: new Set(also) })[0].x as { say: string }).say;
    expect([say([]), say(["GO"])]).toEqual(["火曜日です。", "火曜日に行きますね。"]);
  });
});
