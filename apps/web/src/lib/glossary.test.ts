import { describe, expect, it } from "vitest";
import { standsAlone } from "./furigana";
import { entriesIn, formsNotYet, type GlossEntry, glossSegments, wordForms } from "./glossary";

const e = (label: string): GlossEntry => ({ code: label, label, reading: label, meaning: label });

describe("glossSegments", () => {
  it("marks known words, longest first, and leaves the rest plain", () => {
    const segs = glossSegments("この食べ物は物です。", [e("物"), e("食べ物"), e("この"), e("は")]);
    expect(segs.map((s) => [s.text, !!s.entry])).toEqual([
      ["この", true],
      ["食べ物", true],
      ["は", false],
      ["物", true],
      ["です。", false],
    ]);
  });

  it("keeps the text whole", () => {
    const text = "すみません、りんごを三つください。";
    expect(glossSegments(text, [e("りんご"), e("三つ"), e("ください")]).map((s) => s.text).join("")).toBe(text);
  });

  it("does not find a short word inside a longer one it is not read as", () => {
    const words = [e("朝"), e("車"), e("時間"), e("日本"), e("人")];
    const text = "朝の電車は一時間かかります。車です。日本人の人。";
    const segs = glossSegments(text, words, (from, to) => standsAlone(text, from, to));
    expect(segs.filter((s) => s.entry).map((s) => s.text)).toEqual(["朝", "時間", "車", "日本", "人"]);
    expect(segs.map((s) => s.text).join("")).toBe(text);
  });

  it("finds a word in its other forms (買います for 買う)", () => {
    const buy: GlossEntry = { ...e("買う"), forms: ["買い"] };
    const segs = glossSegments("お茶を買います。", [buy, e("お茶")]);
    expect(segs.find((x) => x.text === "買います")?.entry?.label).toBe("買う");
    expect(segs.map((x) => x.text).join("")).toBe("お茶を買います。");
  });

  it("gives a verb's and an adjective's polite forms", () => {
    expect(wordForms({ label: "食べる", reading: "たべる", pos: "verb" }).map((f) => f[1])).toEqual(["食べる", "食べます", "食べません", "食べました", "食べませんでした"]);
    expect(wordForms({ label: "買う", pos: "verb", group: "u" })[1][1]).toBe("買います");
    // honorific verbs: い before ます (review of #365)
    for (const [w, polite] of [["くださる", "くださ"], ["いらっしゃる", "いらっしゃ"], ["おっしゃる", "おっしゃ"], ["なさる", "なさ"]])
      expect(wordForms({ label: w, pos: "verb", group: "u" }).map((f) => f[1])).toEqual([w, `${polite}います`, `${polite}いません`, `${polite}いました`, `${polite}いませんでした`]);
    // the others as before
    expect(wordForms({ label: "参る", pos: "verb", group: "u" })[1][1]).toBe("参ります");
    expect(wordForms({ label: "召し上がる", pos: "verb", group: "u" })[1][1]).toBe("召し上がります");
    expect(wordForms({ label: "滑る", pos: "verb", group: "u" })[1][1]).toBe("滑ります");
    expect(wordForms({ label: "くれる", pos: "verb", group: "ru" })[1][1]).toBe("くれます");
    expect(wordForms({ label: "飲む", pos: "verb" })[1][1]).toBe("飲みます");
    expect(wordForms({ label: "帰る", reading: "かえる", pos: "verb" })[1][1]).toBe("帰ります");
    expect(wordForms({ label: "勉強する", pos: "verb" })[1][1]).toBe("勉強します");
    expect(wordForms({ label: "高い", pos: "i-adjective" })[1][1]).toBe("高くないです");
    expect(wordForms({ label: "好き", pos: "な-adjective" })[1][1]).toBe("好きじゃないです");
    expect(wordForms({ label: "店", pos: "noun" })).toEqual([]);
  });
});

describe("formsNotYet", () => {
  it("leaves off the rows whose grammar is not taught yet, and none when nothing is said", () => {
    const takai = { label: "高い", pos: "i-adjective" };
    expect(formsNotYet(takai)).toEqual([]);
    expect(formsNotYet(takai, new Set(["G31"]))).toEqual(["Is not", "Was"]);
    expect(formsNotYet(takai, new Set(["G31", "G32", "G33"]))).toEqual([]);
    expect(formsNotYet({ label: "飲む", pos: "verb", group: "u" }, new Set(["G17", "G18"]))).toEqual(["Did", "Didn't"]);
    expect(formsNotYet({ label: "本", pos: "noun" }, new Set())).toEqual([]);
  });
});

describe("entriesIn", () => {
  const all = [e("物"), e("食べ物"), e("電車"), e("車"), { ...e("買う"), forms: ["買い"] }, { ...e("犬"), picture: "/words/V9.webp" }, e("猫")];
  const labels = (shown: unknown) => entriesIn(shown, all).map((x) => x.label);

  it("keeps the words a page shows, however deep, by their label, a form or their picture", () => {
    expect(labels({ x: [{ ja: "食べ物を買います。" }], picture: "/words/V9.webp" })).toEqual(["物", "食べ物", "買う", "犬"]);
  });
  it("keeps a word cut over the pieces of a sentence", () => {
    expect(labels({ tiles: ["電", "車", "で"] })).toEqual(["電車", "車"]);
  });
  it("cuts a text just as all the entries would", () => {
    const text = "電車で食べ物を買いました。";
    expect(glossSegments(text, entriesIn([text], all))).toEqual(glossSegments(text, all));
  });
});
