import { describe, expect, it } from "vitest";
import { buildIsRight, buildLesson, type Exercise, type LessonSource, isGraded, lessonXp } from "./build";
import { plain, toTiles } from "./tiles";

const phrases = Array.from({ length: 8 }, (_, i) => ({
  position: i + 1,
  expression: `表現${i + 1}`,
  reading: `ひょうげん${i + 1}`,
  meaning: `meaning ${i + 1}`,
  exampleJa: `例${i + 1}です。`,
  exampleEn: `Example ${i + 1}.`,
}));
const src: LessonSource = {
  phrases,
  lines: [
    { name: "受付", side: "b", ja: "今日はどうされましたか。", en: "What brings you in today?" },
    { name: "エマ", side: "a", ja: "熱があります。", en: "I have a fever." },
    { name: "受付", side: "b", ja: "保険証を見せてください。", en: "Please show me your insurance card." },
    { name: "エマ", side: "a", ja: "はい、これです。", en: "Yes, here it is." },
  ],
  sentences: [
    { en: "I have a fever.", ja: "熱があります。", tiles: ["熱", "が", "あります"], accepted: [], position: 2 },
    { en: "Please wait here.", ja: "ここで待ってください。", tiles: ["ここ", "で", "待って", "ください"], accepted: ["ここで待っていてください。"], position: 3 },
    { en: "Write your address here.", ja: "ここに住所を書いてください。", tiles: ["ここ", "に", "住所", "を", "書いて", "ください"], accepted: ["住所をここに書いてください。"], position: 6 },
  ],
  tip: { pattern: "〜てください", explanation: "Asking someone to do something.", examples: [] },
};

const kinds = (xs: Exercise[]) => xs.map((x) => x.kind);

describe("buildLesson", () => {
  it("part 1 teaches phrases 1–4 before asking about them", () => {
    const xs = buildLesson(src, 1, { firstTime: true, seed: 1 });
    expect(kinds(xs).slice(0, 8)).toEqual(["intro", "choice", "intro", "choice", "intro", "choice", "intro", "choice"]);
    expect(xs.filter((x) => x.kind === "intro").map((x) => (x as { phrase: { position: number } }).phrase.position)).toEqual([1, 2, 3, 4]);
    expect(kinds(xs)).toContain("match");
    expect(kinds(xs)).toContain("listen");
    // Only sentences that use its phrases.
    expect(xs.filter((x) => x.kind === "build").map((x) => (x as { en: string }).en).sort()).toEqual(["I have a fever.", "Please wait here."]);
  });

  it("part 2 covers phrases 5–8", () => {
    const xs = buildLesson(src, 2, { firstTime: true, seed: 1 });
    const intros = xs.filter((x) => x.kind === "intro").map((x) => (x as { phrase: { position: number } }).phrase.position);
    expect(intros).toEqual([5, 6, 7, 8]);
  });

  it("a replay asks without introducing", () => {
    const xs = buildLesson(src, 1, { firstTime: false, seed: 2 });
    expect(kinds(xs)).not.toContain("intro");
    expect(xs.filter(isGraded).length).toBeGreaterThanOrEqual(8);
  });

  it("part 3 opens with the story and asks about its lines", () => {
    const xs = buildLesson(src, 3, { firstTime: true, seed: 3 });
    expect(xs[0].kind).toBe("story");
    expect(xs.filter((x) => x.kind === "choice" && x.label.startsWith("What does")).length).toBe(2);
    expect(kinds(xs)).toContain("tip");
    expect(xs.filter((x) => x.kind === "build").length).toBe(3);
  });

  it("every choice has its answer among distinct options", () => {
    for (const part of [1, 2, 3] as const) {
      for (const x of buildLesson(src, part, { firstTime: true, seed: 7 })) {
        if (x.kind === "choice" || x.kind === "listen") {
          expect(new Set(x.options).size).toBe(x.options.length);
          expect(x.options.length).toBe(4);
          expect(x.answer).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it("a build offers the sentence's own tiles and a few others", () => {
    const b = buildLesson(src, 3, { firstTime: false, seed: 5 }).find((x) => x.kind === "build") as Extract<Exercise, { kind: "build" }>;
    const answerTiles = src.sentences.find((s) => s.en === b.en)!.tiles;
    for (const t of answerTiles) expect(b.tiles).toContain(t);
    expect(b.tiles.length).toBeGreaterThan(answerTiles.length);
  });

  it("is the same for the same seed", () => {
    expect(buildLesson(src, 1, { firstTime: true, seed: 9 })).toEqual(buildLesson(src, 1, { firstTime: true, seed: 9 }));
  });
});

describe("answers", () => {
  it("accepts the sentence or another accepted order, ignoring punctuation", () => {
    expect(buildIsRight(["ここ", "に", "住所", "を", "書いて", "ください"], ["ここに住所を書いてください。", "住所をここに書いてください。"])).toBe(true);
    expect(buildIsRight(["住所", "を", "ここ", "に", "書いて", "ください"], ["ここに住所を書いてください。", "住所をここに書いてください。"])).toBe(true);
    expect(buildIsRight(["ここ", "を", "住所", "に", "書いて", "ください"], ["ここに住所を書いてください。"])).toBe(false);
    expect(buildIsRight([], ["。"])).toBe(false);
  });

  it("XP: 10, and 15 without a slip", () => {
    expect(lessonXp(7, 8)).toBe(10);
    expect(lessonXp(8, 8)).toBe(15);
  });
});

describe("toTiles", () => {
  const t = (surface: string, pos: string, pos1 = "*") => ({ surface, pos, pos1 });
  it("keeps endings on their word and drops punctuation", () => {
    // 熱 が あり ます 。
    expect(toTiles([t("熱", "名詞", "一般"), t("が", "助詞", "格助詞"), t("あり", "動詞", "自立"), t("ます", "助動詞"), t("。", "記号", "句点")])).toEqual([
      "熱",
      "が",
      "あります",
    ]);
    // 書い て ください
    expect(toTiles([t("書い", "動詞", "自立"), t("て", "助詞", "接続助詞"), t("ください", "動詞", "非自立")])).toEqual(["書いて", "ください"]);
    // 田中 さん, 大 浴場
    expect(toTiles([t("田中", "名詞", "固有名詞"), t("さん", "名詞", "接尾")])).toEqual(["田中さん"]);
    expect(toTiles([t("大", "接頭詞", "名詞接続"), t("浴場", "名詞", "一般"), t("は", "助詞", "係助詞")])).toEqual(["大浴場", "は"]);
  });
  it("plain() ignores spaces and punctuation", () => {
    expect(plain("はい、これです。")).toBe("はいこれです");
  });
});
