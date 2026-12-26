import { describe, expect, it } from "vitest";
import type { Step } from "./admin-review";
import { foundRecordings, holds, markTerms, placeEntries, searchEntries, searchTerms, stepHits } from "./admin-search";
import type { Exercise } from "./lesson/build";
import type { BuiltPlace } from "./syllabus/content";

const marked = (text: string, q: string) =>
  markTerms(text, searchTerms(q))
    .map((p) => (p.hit ? `[${p.text}]` : p.text))
    .join("");

describe("the admins' search", () => {
  it("cuts what is typed into words, without case, punctuation or full-width letters", () => {
    expect(searchTerms("  何語ですか？ Ｗhich　LANGUAGE ")).toEqual(["何語ですか", "which", "language"]);
    expect(searchTerms(" 。？ ")).toEqual([]);
  });

  it("finds a text as it is written, in hiragana or katakana, and as its kanji are read", () => {
    expect(marked("きつねさんは何語の先生ですか。", "何語")).toBe("きつねさんは[何語]の先生ですか。");
    expect(marked("何語ですか。", "なにご")).toBe("[何語]ですか。");
    expect(marked("タイ語です。", "たい")).toBe("[タイ]語です。");
    expect(marked("Which language is it?", "LANGUAGE which")).toBe("[Which] [language] is it?");
    expect(marked("あ、水。", "あ水")).toBe("[あ、水]。");
    expect(marked("水です。", "お茶")).toBe("水です。");
  });

  it("needs every word, in any of the texts together", () => {
    const texts = ["何語ですか。", "Which language is it?"];
    expect(holds(texts, searchTerms("何語 language"))).toBe(true);
    expect(holds(texts, searchTerms("何語 teacher"))).toBe(false);
    expect(holds(texts, [])).toBe(false);
  });

  it("looks through every part of a place", () => {
    const place = {
      seq: 1,
      words: [{ code: "w", label: "〜語", reading: "ご", meaning: "language", tier: "use", lesson: 1, ja: "タイ語です。", en: "It's Thai.", note: "as 何語" }],
      grammar: [],
      sentences: [{ ja: "何語ですか。", en: "Which language is it?", accepted: [], tiles: [], words: [], grammar: [] }],
      dialogue: [{ who: "tanuki", ja: "何語の先生ですか。", en: "What do you teach?", words: [], grammar: [] }],
      call: { from: "kitsune", about: "Kitsune calls", new: [], lines: [{ who: "you", ja: "はい。", task: "Say yes", answers: ["はい。"], wrong: ["何語ですか。"] }] },
    } as unknown as BuiltPlace;
    const entries = placeEntries(place);
    expect(searchEntries(entries, searchTerms("何語")).map((e) => e.kind)).toEqual(["語", "例文", "会話", "電話（生徒の番）"]);
    // (who calls is a code, not a text)
    expect(searchEntries(entries, searchTerms("tanuki"))).toEqual([]);
  });

  it("tells which screens hold it: a sentence with a gap is read whole, and codes are not read", () => {
    const step = (x: Exercise): Step => ({ kind: "exercise", key: "k", part: "p", n: 1, x, lesson: 1, nth: 1, scope: "shared" });
    const steps: Step[] = [
      step({ kind: "fill", before: "何", after: "ですか。", en: "Which language is it?", options: ["人", "語"], answer: 1, say: "" }),
      step({ kind: "listen", say: "水です。", options: ["Water.", "Tea."], answer: 0, meaning: "Water." }),
      { kind: "call", key: "call", part: "電話", n: 1 },
    ];
    const call = { from: "kitsune" as const, about: "", new: [], lines: [{ who: "kitsune" as const, ja: "何語ですか。", en: "Which one?" }] };
    expect(stepHits(steps, { call }, searchTerms("何語ですか"))).toEqual([0, 2]);
    expect(stepHits(steps, { call }, searchTerms("listen"))).toEqual([]);
  });

  it("picks the recordings that say what is looked for, or a line that was found by its English", () => {
    const rec = (text: string, say?: string) => ({ path: text, text, voice: "nanami" as const, where: "", ...(say ? { say } : {}) });
    const list = [rec("何語ですか。"), rec("語", "ご"), rec("水です。"), rec("本です。")];
    expect(foundRecordings(list, searchTerms("何語"), new Set(["水です。"])).map((r) => r.text)).toEqual(["何語ですか。", "水です。"]);
  });
});
