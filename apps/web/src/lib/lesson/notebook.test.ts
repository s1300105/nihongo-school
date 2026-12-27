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
/** Only this item in the boxes (as missed, so that it is asked once). */
const one = (...codes: string[]): NotebookInput["boxes"] => (can) => ({ missed: codes.filter(can), recent: [], past: [] });
const made = (over: Partial<BuiltPlace>, met: string[], more: Partial<NotebookInput> = {}) =>
  makeNotebook({
    places: [{ seq: 1, content: { words, grammar: [], sentences: [], dialogue: [], ...over } as unknown as BuiltPlace }],
    met: new Set(met),
    boxes: one("TUE"),
    due: new Set(["TUE"]),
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
    const [p] = made({ translate: [other] }, met, { rand: () => 0.1, boxes: one("SUN"), due: new Set(["SUN"]) });
    expect(p.tested).toEqual(["THU"]);
    expect(JSON.stringify(p.x)).toContain("木曜日");
  });
});

// review-80: 増える came back 28 times in the same page, 割合 23 times in the shortest of its four sentences.
describe("an item that keeps coming back", () => {
  const met = ["TUE", "THU", "SUN", "GO"];
  const sentence = (ja: string) => ({ ja, en: ja, tiles: ["火曜日", ja.slice(3, -1)], accepted: [], words: ["TUE"], grammar: [] });
  const sentences = ["火曜日です。", "火曜日は雨です。", "火曜日は休みです。"].map(sentence) as unknown as BuiltPlace["sentences"];
  const says = (over: Partial<BuiltPlace>, n: number) => made(over, met, { times: new Map([["TUE", n]]) }).filter((p) => p.target).map((p) => (p.x as { say: string }).say);
  it("meets its page and each of its sentences by turns", () => {
    const first = "火曜日に行きます。";
    const others = [1, 2, 4].map((n) => says({ translate: [page("日曜日")], sentences }, n));
    expect(others).toEqual(sentences.map((x) => [x.ja]));
    for (const n of [0, 3]) expect(says({ translate: [page("日曜日")], sentences }, n)).toEqual([first]);
  });
  it("meets a page with its mistake elsewhere before a sentence with nothing to correct", () => {
    const other = { ...page("日曜日"), ja: "火曜日に行きますね。", parts: ["火曜日", "へは", "行きますね", "。"].map((text) => ({ text, tile: text !== "。" })), wrong: 1, fix: "に", codes: ["GO"] };
    const all = { translate: [page("日曜日"), other], sentences };
    expect([0, 1, 2].map((n) => says(all, n))).toEqual([["火曜日に行きます。"], ["火曜日に行きますね。"], ["火曜日に行きますね。"]]);
  });
  it("meets another sentence each time when no page has it", () => {
    expect(new Set([0, 1, 2].map((n) => says({ sentences }, n)[0])).size).toBe(3);
  });
});

// app-129: over 90 days of lessons and one review a day, more was due every week than ten items took off.
describe("what else is due", () => {
  const met = ["TUE", "THU", "SUN", "GO"];
  const sentence = (ja: string, words: string[]) => ({ ja, en: ja, tiles: ["火曜日", ja.slice(3, -1)], accepted: [], words, grammar: [] });
  const sentences = [sentence("火曜日です。", ["TUE"]), sentence("火曜日に行きますね。", ["TUE", "GO"])] as unknown as BuiltPlace["sentences"];
  it("is tested by the pages that use it, which are not about it", () => {
    const [p] = made({ translate: [page("日曜日")] }, met, { due: new Set(["TUE", "GO", "SUN"]) });
    expect(p).toMatchObject({ target: "TUE", tested: ["TUE", "GO"], about: ["TUE"], used: ["GO"] });
    const [about] = made({ translate: [{ ...page("日曜日"), codes: ["TUE", "GO"] }] }, met, { due: new Set(["TUE", "GO"]) });
    expect(about).toMatchObject({ tested: ["TUE", "GO"], about: ["TUE", "GO"], used: [] });
    expect(made({ translate: [page("日曜日")] }, met)[0].used).toEqual([]);
  });
  it("is not tested by them when it was answered wrong last: a page must ask about it", () => {
    const [p] = made({ translate: [page("日曜日")] }, met, { due: new Set(["TUE", "GO", "SUN"]), unsure: new Set(["GO"]) });
    expect(p).toMatchObject({ tested: ["TUE"], used: [] });
  });
  it("decides which sentence an item without a page meets", () => {
    const say = (due: string[]) => (made({ sentences }, met, { due: new Set(due) }).find((p) => p.target)!.x as { say: string }).say;
    expect([say(["TUE"]), say(["TUE", "GO"])]).toEqual(["火曜日です。", "火曜日に行きますね。"]);
  });
});

describe("what a wrong answer is a mistake in", () => {
  it("is the particle itself, not every grammar point of its sentence", () => {
    const grammar = [["G1", "です"], ["G2", "を"], ["G3", "ます"]].map(([code, label]) => ({ code, label })) as unknown as BuiltPlace["grammar"];
    const parts = ["りんご", "が", "買います", "。"].map((text) => ({ text, tile: text !== "。" }));
    const about = (codes: string[]) => {
      const h = { ...page("に"), ja: "りんごを買います。", parts, wrong: 1, fix: "を", words: ["GO"], codes };
      return made({ homework: [h], grammar }, ["TUE", "GO"], { boxes: one(codes[0]), due: new Set(codes) })[0];
    };
    expect(about(["G1", "G2", "G3"])).toMatchObject({ tested: ["G1", "G2", "G3"], about: ["G2"] });
    expect(about(["G1", "G3"]).about).toEqual(["G1", "G3"]); // (no name tells: all of them)
  });
});

describe("a kana", () => {
  const kanaLabels = new Map([["K1", "ヌ"], ["K2", "日"]]);
  const askKana = (code: string) => ({ kind: "choice", say: code }) as unknown as ReturnType<NonNullable<NotebookInput["askKana"]>>;
  const kinds = (code: string, more: Partial<NotebookInput> = {}) =>
    made({ translate: [page("日曜日")] }, ["TUE", "THU", "SUN", "GO"], { kanaLabels, askKana, boxes: one(code), due: new Set([code]), ...more }).filter((p) => p.target).map((p) => p.x.kind);
  it("is asked by itself when no page has it, or when it was missed; else on a page that has it", () => {
    expect(kinds("K1")).toEqual(["choice"]);
    expect(kinds("K2")).toEqual(["mark"]);
    expect(kinds("K2", { missed: new Set(["K2"]) })).toEqual(["choice"]);
  });
});
