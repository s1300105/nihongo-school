import { describe, expect, it } from "vitest";
import { diffChars, sameAnswer } from "./diff";

describe("diffChars", () => {
  it("marks what the correction changes", () => {
    expect(diffChars("大浴場がどこ", "大浴場はどこですか")).toEqual([
      { text: "大浴場", kind: "same" },
      { text: "が", kind: "del" },
      { text: "は", kind: "add" },
      { text: "どこ", kind: "same" },
      { text: "ですか", kind: "add" },
    ]);
  });
  it("compares typed answers without spaces and punctuation", () => {
    expect(sameAnswer(" 大浴場は どこですか？", "大浴場はどこですか")).toBe(true);
    expect(sameAnswer("", "")).toBe(false);
    expect(sameAnswer("大浴場がどこですか", "大浴場はどこですか")).toBe(false);
  });
});
