import { describe, expect, it } from "vitest";
import { findMarks, formsOf, markHtml, markText, type MarkRule } from "./highlight";

const rules: MarkRule[] = [
  { kind: "expr", forms: formsOf("予約している", "よやくしている"), title: "to have a reservation" },
  { kind: "expr", forms: formsOf("預ける"), title: "to leave with someone" },
  { kind: "expr", forms: formsOf("〜でお願いします"), title: "…, please" },
  { kind: "grammar", forms: formsOf("〜てもいいですか"), title: "〜てもいいですか" },
];

describe("formsOf", () => {
  it("takes parts around 〜, drops polite endings and adds the stem of a dictionary form", () => {
    expect(formsOf("預ける")).toEqual(["預ける", "預け"]);
    expect(formsOf("〜でお願いします")).toEqual(["でお願いします", "でお願いし"]);
    expect(formsOf("これ・それ・あれ")).toEqual(["これ", "それ", "あれ"]);
    expect(formsOf("〜て")).toEqual([]); // too short to find safely
  });
});

describe("marks", () => {
  it("finds conjugated expressions and the grammar point, longest first", () => {
    const text = "田中で予約しているんですが、荷物を預けてもいいですか。カードでお願いします。";
    expect(findMarks(text, rules).map((m) => [text.slice(m.start, m.end), m.kind])).toEqual([
      ["予約している", "expr"],
      ["預け", "expr"],
      ["てもいいですか", "grammar"],
      ["でお願いします", "expr"],
    ]);
    expect(markText("預けます", rules)).toEqual([{ text: "預け", mark: expect.objectContaining({ kind: "expr" }) }, { text: "ます" }]);
  });

  it("marks only the base text of furigana, across ruby, and keeps the readings", () => {
    const html = "<ruby>予約<rp>(</rp><rt>よやく</rt><rp>)</rp></ruby>しています &amp; OK";
    const out = markHtml(html, rules, (k) => k);
    expect(out).toBe(
      '<ruby><mark class="expr" title="to have a reservation">予約</mark><rp>(</rp><rt>よやく</rt><rp>)</rp></ruby><mark class="expr" title="to have a reservation">してい</mark>ます &amp; OK',
    );
    expect(markHtml("ありません", rules, (k) => k)).toBe("ありません");
  });
});
