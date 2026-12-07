import { describe, expect, it } from "vitest";
import { analyze, candidateForms, type Token, type VocabEntry } from "./analyze";

const tok = (surface: string, pos = "名詞", base = surface, pos1 = "一般", reading = ""): Token => ({ surface, base, reading, pos, pos1 });
const entry = (lemma: string, reading: string, jlpt: number | null, extra: Partial<VocabEntry> = {}): VocabEntry => ({
  id: lemma,
  lemma,
  reading,
  variants: [],
  jlpt,
  pos: null,
  meaning_en: null,
  common: true,
  frequency_rank: null,
  usually_kana: false,
  first_set_code: null,
  ...extra,
});

// 大浴場は二階です。荷物を預けて、炬燵に入る。
const tokens: Token[] = [
  tok("大", "接頭詞", "大", "名詞接続"),
  tok("浴場"),
  tok("は", "助詞"),
  tok("二", "名詞", "二", "数"),
  tok("階", "名詞", "階", "接尾"),
  tok("です", "助動詞"),
  tok("。", "記号"),
  tok("荷物"),
  tok("を", "助詞"),
  tok("預け", "動詞", "預ける", "自立"),
  tok("て", "助詞"),
  tok("、", "記号"),
  tok("炬燵"),
  tok("に", "助詞"),
  tok("入る", "動詞", "入る", "自立"),
  tok("。", "記号"),
];
const entries = [
  entry("大浴場", "だいよくじょう", null),
  entry("荷物", "にもつ", 4),
  entry("預ける", "あずける", 3, { variants: ["あずける"] }),
  entry("炬燵", "こたつ", 1),
  entry("入る", "はいる", 5),
];
const kanji = new Map([
  ["大", 5],
  ["階", 4],
  ["荷", 3],
  ["物", 4],
  ["預", 3],
  ["入", 5],
  ["二", 5],
]);

describe("level analysis", () => {
  it("looks up dictionary forms and compounds", () => {
    const forms = candidateForms(tokens);
    expect(forms).toContain("預ける");
    expect(forms).toContain("大浴場");
  });

  it("marks words above the level and words not in the list", () => {
    const a = analyze(tokens, entries, kanji, "beginner");
    const byLemma = Object.fromEntries(a.words.map((w) => [w.lemma, w]));
    expect(byLemma["大浴場"].status).toBe("unknown"); // matched as one word
    expect(byLemma["預ける"].status).toBe("above"); // N3 at beginner (N4)
    expect(byLemma["炬燵"].status).toBe("above");
    expect(byLemma["荷物"].status).toBe("ok");
    expect(byLemma["入る"].status).toBe("ok");
    expect(byLemma["二"]).toBeUndefined(); // numbers are skipped
    expect(a.words[0].status).toBe("above"); // problems first
    expect(a.summary.wordTokens).toBe(5);
    expect(a.summary.coverage).toBeCloseTo(2 / 5);
  });

  it("treats a level's own words as ok at a higher level", () => {
    const a = analyze(tokens, entries, kanji, "intermediate");
    expect(a.words.find((w) => w.lemma === "預ける")?.status).toBe("ok");
  });

  it("checks kanji levels", () => {
    const a = analyze(tokens, entries, kanji, "beginner");
    const k = Object.fromEntries(a.kanji.map((x) => [x.char, x]));
    expect(k["預"].above).toBe(true);
    expect(k["炬"].above).toBe(true); // not in the list
    expect(k["入"].above).toBe(false);
    expect(a.summary.kanjiAbove).toBeGreaterThan(0);
  });

  it("keeps the whole text in the segments", () => {
    const a = analyze(tokens, entries, kanji, "beginner");
    expect(a.segments.map((s) => s.text).join("")).toBe(tokens.map((t) => t.surface).join(""));
    expect(a.segments.find((s) => s.text === "大浴場")?.word).toBe("大浴場|だいよくじょう");
  });

  it("prefers the usual kana word for kana spellings", () => {
    const kana = [tok("かみ")];
    const list = [entry("紙", "かみ", 5, { variants: ["かみ"] }), entry("神", "かみ", 3, { variants: ["かみ"] })];
    const a = analyze(kana, list, new Map(), "intro");
    expect(a.words[0].lemma).toBe("紙");
    expect(a.words[0].ambiguous).toBe(true);
  });
});

describe("potential forms and punctuation", () => {
  it("finds a potential verb by its plain form", () => {
    const t = [tok("召し上がれ", "動詞", "召し上がれる", "自立"), tok("ます", "助動詞")];
    expect(candidateForms(t)).toContain("召し上がる");
    const a = analyze(t, [entry("召し上がる", "めしあがる", 4)], new Map(), "beginner");
    expect(a.words[0]).toMatchObject({ lemma: "召し上がる", status: "ok" });
  });
  it("does not build compounds across punctuation", () => {
    const t = [tok("すみません", "感動詞"), tok("、", "記号"), tok("今晩")];
    expect(candidateForms(t)).not.toContain("すみません、");
    expect(candidateForms(t)).not.toContain("すみません、今晩");
  });
});

describe("katakana loanwords", () => {
  it("treats a run of katakana tokens as one word", () => {
    const t = [tok("チェック"), tok("アウト"), tok("の", "助詞"), tok("後")];
    expect(candidateForms(t)).toContain("チェックアウト");
    const a = analyze(t, [entry("アウト", "アウト", 3), entry("後", "あと", 5)], new Map(), "beginner");
    expect(a.words.find((w) => w.form === "チェックアウト")).toMatchObject({ status: "unknown", katakana: true });
    expect(a.words.some((w) => w.lemma === "アウト")).toBe(false);
  });
});
