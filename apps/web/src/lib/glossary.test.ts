import { describe, expect, it } from "vitest";
import { formsNotYet, type GlossEntry, glossSegments, wordForms } from "./glossary";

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

  it("finds a word in its other forms (買います for 買う)", () => {
    const buy: GlossEntry = { ...e("買う"), forms: ["買い"] };
    const segs = glossSegments("お茶を買います。", [buy, e("お茶")]);
    expect(segs.find((x) => x.text === "買います")?.entry?.label).toBe("買う");
    expect(segs.map((x) => x.text).join("")).toBe("お茶を買います。");
  });

  it("gives a verb's and an adjective's polite forms", () => {
    expect(wordForms({ label: "食べる", reading: "たべる", pos: "verb" }).map((f) => f[1])).toEqual(["食べる", "食べます", "食べません", "食べました", "食べませんでした"]);
    expect(wordForms({ label: "買う", pos: "verb", group: "u" })[1][1]).toBe("買います");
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
