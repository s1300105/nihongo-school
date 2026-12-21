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

// N4: what the tokenizer and the dictionary read otherwise than the syllabus means (docs/依頼/app/, N4 の教材の読み込み).
describe("the N4 check", async () => {
  const { offlineTagger } = await import("./offline");
  const { tag, places, syllabus } = await offlineTagger("n4");
  const last = Math.max(...places.map((p) => p.seq));
  const label = (code: string) => syllabus.items.find((x) => x.code === code)?.label;
  const words = async (text: string, seq = last) => (await tag(text, seq)).words.map(label);
  it.each([
    ["魚を輸出しています。", ["する", "いる"]],
    ["先生に本をいただきました。", ["いただく"]],
    ["家がない。", ["ある"]],
    ["届けに行く。", ["届ける"]],
    ["行くかどうか、わかりません。", ["どう"]],
    ["雨ですけれど、行きます。", ["けれど"]],
    ["暑いほどです。", ["ほど"]],
    ["書き方を教えてください。", ["書く"]],
    ["二階建ての家です。", ["二階建て"]],
    ["一度だけ行きました。", ["一度"]],
    ["何もしません。", ["する"]],
    ["木の下にいます。", ["木", "下"]],
    ["何もいないようです。", ["いる"]],
    ["お帰りになりました。", ["なる"]],
  ])("reads %s with no word outside the syllabus", async (text, want) => {
    const r = await tag(text, last);
    expect(r.problems).toEqual([]);
    expect(await words(text)).toEqual(expect.arrayContaining(want));
  }, 60000);
  it("reads 開く with を as ひらく, with が as あく", async () => {
    const reading = async (text: string) =>
      (await tag(text, last)).words.map((c) => syllabus.items.find((x) => x.code === c)).find((x) => x?.label === "開く")?.reading;
    expect(await reading("お祭りを開きます。")).toBe("ひらく");
    expect(await reading("ドアが開きます。")).toBe("あく");
  }, 60000);
  it("finds the volitional and the godan potential, which written words hid", async () => {
    for (const t of ["行こう。", "休もう。"]) expect((await tag(t, last)).grammar.flat()).toContain("G102");
    expect((await tag("泳げます。", last)).grammar.flat()).toContain("G111");
  }, 60000);
  it("lets こと in ことにする be the grammar's", async () => {
    const at = syllabus.items.find((x) => x.code === "G105")!.seq;
    expect((await tag("この家に残ることにしました。", at)).problems).toEqual([]);
  }, 60000);
  const at = (place: string) => {
    const [t, n] = place.split("-").map(Number);
    return places.find((p) => p.town === t && p.number === n)!.seq;
  };
  const problems = async (text: string, place: string) => (await tag(text, at(place))).problems.map((p) => p.code ?? p.text);
  it("counts only the こと of the grammar as the grammar's", async () => {
    expect(await problems("この家に残ることにしました。", "3-8")).toEqual([]);
    expect((await tag("この家に残ることにしました。", at("3-8"))).words.map(label)).not.toContain("こと");
    expect((await problems("そのことを話すことにしました。", "3-8")).map(label)).toContain("こと");
    expect(await problems("本を読んだことがあります。", "3-8")).toEqual([]);
    expect(await problems("旅行したことがあります。", "3-8")).toEqual([]);
  }, 60000);
  it("finds the potential where the same verb came first in its plain form", async () => {
    expect((await problems("昨日は泳ぎましたが、今日は泳げません。", "4-9")).map(label)).toContain(label("G111"));
  }, 60000);
  it("reads 開く with を before it in the same clause", async () => {
    const reading = async (text: string) => (await tag(text, last)).words.map((c) => syllabus.items.find((x) => x.code === c)).find((x) => x?.label === "開く")?.reading;
    expect(await reading("会議を明日開きます。")).toBe("ひらく");
  }, 60000);
  it("takes a place for a place, and bring in kana for bring", async () => {
    expect(await problems("ここは私が住んでいるところです。", "7-1")).toEqual([]);
    expect(await problems("学校は勉強するところです。", "7-1")).toEqual([]);
    // (before 8-8, where 〜ていく／〜てくる is taught)
    expect(await problems("お茶をもってきました。", "8-1")).toEqual([]);
    expect(await problems("子どもをつれていきます。", "8-1")).toEqual([]);
  }, 60000);
});

// N5 as before: kana words cut by the tokenizer, and words N5 does not teach the grammar of.
describe("the N5 check, with the N4 fixes", async () => {
  const { offlineTagger } = await import("./offline");
  const { tag, places, syllabus } = await offlineTagger("n5");
  const at = (t: number, n: number) => places.find((p) => p.town === t && p.number === n)!.seq;
  const label = (code: string) => syllabus.items.find((x) => x.code === code)?.label;
  it("keeps みず and ふね", async () => {
    expect((await tag("みずです。", at(2, 1))).words.map(label)).toContain("水");
    expect((await tag("ふねに乗ります。", at(3, 6))).problems.filter((p) => p.kind === "word")).toEqual([]);
  }, 60000);
  it("keeps 書き方 outside N5", async () => {
    expect((await tag("書き方がわかります。", at(8, 9))).problems.map((p) => p.why)).toContain("outside");
  }, 60000);
});
