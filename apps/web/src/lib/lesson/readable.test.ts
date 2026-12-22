import { describe, expect, it } from "vitest";
import { knowsGrammar, practised, readsSentence, TAG_ONLY_GRAMMAR } from "./readable";

// Tags as the N4 tagger gives them (lib/syllabus/check.ts tagText), for sentences of N4 1-2 and 1-6.
const todokeru = { words: ["w-todokeru", "w-nimotsu"], grammar: [["G01"], ["G20"], ["G17"], ["G128"]] }; // いったんさんは荷物を届けます。
const deteiru = { words: ["w-deru", "w-kaigi"], grammar: [["G05"], ["G01"], ["G21", "G22", "G81", "G30"], ["G48"], ["G52", "G53"], ["G17"], ["G128"], ["G129"]] }; // 船の人は今、会議に出ています。
const n5 = new Set(["G01", "G05", "G17", "G20", "G21", "G48", "G52"]);

describe("what a sentence needs to be read (docs/依頼/app/2026-12-21_reviewからapp_N4の復習候補と文法の印.md)", () => {
  it("does not wait for the pairs of verbs (G128) or the 〜ている of a state (G129)", () => {
    expect([...TAG_ONLY_GRAMMAR].sort()).toEqual(["G128", "G129"]);
    expect(readsSentence(todokeru, new Set([...n5, ...todokeru.words]))).toBe(true);
    expect(readsSentence(deteiru, new Set([...n5, ...deteiru.words]))).toBe(true);
  });

  it("still waits for the words, and for the 〜ている it reads with (N5)", () => {
    expect(readsSentence(todokeru, n5)).toBe(false);
    const noTeiru = new Set([...n5, ...deteiru.words].filter((c) => c !== "G52"));
    expect(readsSentence(deteiru, noTeiru)).toBe(false);
  });

  it("still waits for any other grammar not taught", () => {
    expect(knowsGrammar([["G170"]], n5)).toBe(false);
    expect(knowsGrammar([["G170", "G128"]], n5)).toBe(false);
    expect(knowsGrammar([["G128"], ["G129"]], new Set())).toBe(true);
  });

  it("counts only what is known as practised: the tag once its point is taught, and no sooner", () => {
    expect(practised(todokeru, n5)).toEqual(["w-todokeru", "w-nimotsu", "G01", "G20", "G17"]);
    expect(practised(todokeru, new Set([...n5, "G128"]))).toContain("G128");
    expect(practised(deteiru, n5)).toEqual(["w-deru", "w-kaigi", "G05", "G01", "G21", "G48", "G52", "G17"]);
  });
});
