import path from "node:path";
import { createRequire } from "node:module";
import kuromoji, { type IpadicFeatures, type Tokenizer } from "kuromoji";
import { beforeAll, describe, expect, it } from "vitest";
import { analyze, type Token, type VocabEntry } from "@/lib/levels/analyze";
import { checkSyllabus, detectGrammar, type Syllabus, type SyllabusItem } from "./check";

let tk: Tokenizer<IpadicFeatures>;
beforeAll(async () => {
  const dir = path.join(path.dirname(createRequire(import.meta.url).resolve("kuromoji/package.json")), "dict");
  tk = await new Promise((ok, fail) => kuromoji.builder({ dicPath: dir }).build((e, t) => (e ? fail(e) : ok(t))));
}, 30000);

const tokens = (text: string): Token[] =>
  tk.tokenize(text).map((x) => ({ surface: x.surface_form, base: x.basic_form, reading: x.reading ?? "", pos: x.pos, pos1: x.pos_detail_1, cform: x.conjugated_form }));
const codes = (text: string) => [...new Set(detectGrammar(tokens(text)).flatMap((h) => h.codes))].sort();

describe("detectGrammar", () => {
  it.each([
    ["お酒は飲みません。", ["G17", "G18"]],
    ["昨日行きませんでした。", ["G19"]],
    ["一緒に行きませんか。", ["G43"]],
    ["行きましょうか。", ["G45"]],
    ["待ってください。", ["G48", "G49"]],
    ["本を読んでいます。", ["G52"]],
    ["高くないです。", ["G32"]],
    ["おいしかったです。", ["G33"]],
    ["食べないでください。", ["G57"]],
    ["毎日歩く。", ["G58"]],
    ["泳ぐのが好きです。", ["G59"]],
    ["寝る前に歯を磨きます。", ["G62"]],
    ["温泉に入ったことがあります。", ["G65"]],
    ["歌ったり踊ったりします。", ["G66"]],
    ["暖かくなりました。", ["G70"]],
    ["あしたは雨でしょう。", ["G72"]],
    ["頭が痛いんです。", ["G73"]],
    ["食べすぎました。", ["G74"]],
    ["雨なので行きません。", ["G75"]],
    ["帰らなくちゃいけない。", ["G76"]],
    ["写真を撮ってもいいですか。", ["G54"]],
    ["ここで泳いではいけません。", ["G55"]],
    ["私は学生じゃないです。", ["G02"]],
    ["静かな町です。", ["G34"]],
  ])("%s", (text, expected) => {
    expect(codes(text)).toEqual(expect.arrayContaining(expected));
  });

  it("takes を before a verb of crossing or leaving as G82 (or the object, G20)", () => {
    const hit = detectGrammar(tokens("橋を渡ります。")).find((h) => h.at.includes("を"));
    expect(hit?.codes).toEqual(["G82", "G20"]);
    expect(codes("パンを食べます。")).not.toContain("G82");
  });

  it("does not take 好き for a na-adjective lesson", () => {
    expect(codes("魚が好きです。")).not.toContain("G34");
    expect(codes("その財布は黄色ですか。")).not.toContain("G35");
  });

  it("takes と between two nouns as and, also when the tokenizer cuts the second one", () => {
    expect(detectGrammar(tokens("スプーンとちゃわんをください。")).find((h) => h.at.includes("と"))?.codes).toContain("G26");
    expect(codes("友達と行きます。")).toContain("G25");
    expect(codes("友達と行きます。")).not.toContain("G26");
  });
});

const item = (kind: SyllabusItem["kind"], code: string, label: string, seq: number, extra: Partial<SyllabusItem> = {}): SyllabusItem => ({
  kind,
  code,
  label,
  reading: null,
  tier: "use",
  seq,
  place: `町 ${seq}`,
  vocab: null,
  ...extra,
});
const word = (code: string, label: string, reading: string, seq: number) => item("word", code, label, seq, { reading, vocab: { lemma: label, reading } });
const entry = (lemma: string, reading: string): VocabEntry => ({
  id: lemma, lemma, reading, variants: [], jlpt: 5, pos: null, meaning_en: null, common: true, frequency_rank: null, usually_kana: false, first_set_code: null,
});

const syllabus: Syllabus = {
  items: [
    word("V1", "私", "わたし", 1),
    word("V2", "学生", "がくせい", 1),
    word("V3", "水", "みず", 2),
    word("V4", "飲む", "のむ", 3),
    item("word", "V5", "いらっしゃいませ", 1, { reading: "いらっしゃいませ" }),
    word("V6", "名前", "なまえ", 1),
    item("word", "V7", "三", 1, { reading: "さん" }),
    item("word", "V8", "〜時", 1, { reading: "じ" }),
    item("word", "V9", "半", 4, { reading: "はん" }),
    word("V10", "いい", "いい", 1),
    item("grammar", "G01", "N は N です", 1),
    item("grammar", "G17", "〜ます", 3),
    item("grammar", "G20", "を", 3),
    item("kana", "K1", "あ", 1, { script: "hiragana" }),
    item("kana", "K2", "か", 1, { script: "hiragana" }),
    item("kana", "K3", "゛", 2, { script: "hiragana", rule: true }),
  ],
  exceptions: ["かっぱ"],
};
const entries = [entry("私", "わたし"), entry("学生", "がくせい"), entry("水", "みず"), entry("飲む", "のむ"), entry("先生", "せんせい"), entry("いい", "いい"), entry("良い", "よい")];
const check = (text: string, seq: number) => {
  const t = tokens(text);
  return checkSyllabus(text, t, analyze(t, entries, new Map(), "n5"), syllabus, seq);
};

describe("checkSyllabus", () => {
  it("passes a text that uses only what is taught", () => {
    expect(check("私は学生です。", 1).filter((x) => x.kind !== "kana")).toEqual([]);
  });

  it("finds a word taught in a later place", () => {
    const p = check("水です。", 1).filter((x) => x.kind !== "kana");
    expect(p).toEqual([expect.objectContaining({ kind: "word", text: "水", why: "later", code: "V3", place: "町 2" })]);
  });

  it("finds a word outside the syllabus, but not an exception", () => {
    expect(check("先生です。", 3).filter((x) => x.kind !== "kana").map((p) => [p.text, p.why])).toEqual([["先生", "outside"]]);
    expect(check("かっぱです。", 3).filter((x) => x.kind !== "kana")).toEqual([]);
  });

  it("finds grammar taught later", () => {
    const p = check("水を飲みます。", 2).filter((x) => x.kind !== "kana");
    expect(p.map((x) => [x.kind, x.code]).sort()).toEqual([
      ["grammar", "G17"],
      ["grammar", "G20"],
      ["word", "V4"],
    ]);
    expect(check("水を飲みます。", 3).filter((x) => x.kind !== "kana")).toEqual([]);
  });

  it("takes set phrases and kana words as written, not as the tokenizer cuts them", () => {
    expect(check("いらっしゃいませ。", 1).filter((x) => x.kind !== "kana")).toEqual([]);
    expect(check("なまえです。", 1).filter((x) => x.kind !== "kana")).toEqual([]);
  });

  it("takes よかった as the past of いい", () => {
    expect(check("よかったです。", 1).filter((x) => x.kind === "word")).toEqual([]);
  });

  it("reads 時半 as 〜時 and 半", () => {
    expect(check("三時半です。", 3).filter((x) => x.kind === "word").map((x) => [x.text, x.code])).toEqual([["半", "V9"]]);
    expect(check("三時半です。", 4).filter((x) => x.kind === "word")).toEqual([]);
  });

  it("finds kana and kana rules not learned yet", () => {
    const p = check("かが", 1).filter((x) => x.kind === "kana");
    expect(p).toEqual([expect.objectContaining({ text: "が", code: "K3" })]);
  });
});
