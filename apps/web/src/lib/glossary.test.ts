import { describe, expect, it } from "vitest";
import { type GlossEntry, glossSegments } from "./glossary";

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
});
