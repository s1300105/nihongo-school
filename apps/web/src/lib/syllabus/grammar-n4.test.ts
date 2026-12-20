import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { detectN4Grammar } from "./grammar-n4";
import { parseCsv, ROOT, tokenizer, toTokens } from "./offline";

// Judged by hand (see detectN4Grammar): the godan potential, transitive and intransitive pairs, 〜ている for a state.
const BY_HAND = new Set(["G111", "G128", "G129"]);

describe("the N4 grammar", () => {
  it("finds each point in its example (content/syllabus/n4/grammar.csv)", async () => {
    const tk = await tokenizer();
    const rows = parseCsv(readFileSync(`${ROOT}/content/syllabus/n4/grammar.csv`, "utf8"));
    expect(rows.length).toBeGreaterThan(60);
    const missed: string[] = [];
    for (const r of rows) {
      if (BY_HAND.has(r.id)) continue;
      const codes = detectN4Grammar(toTokens(tk, r.example_ja.replace(/ /g, ""))).flatMap((h) => h.codes);
      if (!codes.includes(r.id)) missed.push(`${r.id} ${r.example_ja}`);
    }
    expect(missed).toEqual([]);
  }, 60000);

  it("finds no N4 point in plain N5 sentences", async () => {
    const tk = await tokenizer();
    for (const s of ["わたしは学生です。", "お茶を飲みませんか。", "駅はどこですか。", "パンを三つください。", "きのう、本を読みました。"]) {
      expect(detectN4Grammar(toTokens(tk, s)).map((h) => `${s} ${h.codes}`)).toEqual([]);
    }
  }, 60000);

  const found = async (text: string) => {
    const tk = await tokenizer();
    return [...new Set(detectN4Grammar(toTokens(tk, text)).flatMap((h) => h.codes))].sort();
  };
  it.each([
    // G169〜G179
    ["だんだん寒くなってきました。", "G169"],
    ["これからも勉強していきます。", "G169"],
    ["雨が降りだしました。", "G170"],
    ["魚を食べおわって、帰ります。", "G170"],
    ["弟はゲームばかりしています。", "G171"],
    ["窓を開けたまま寝ました。", "G172"],
    ["今、着いたところです。", "G173"],
    ["今からするところです。", "G173"],
    ["今、ご飯を食べているところです。", "G173"],
    ["あの店は閉まるらしいです。", "G174"],
    ["寝ようとしましたが、眠れませんでした。", "G175"],
    ["朝ご飯を食べないことがあります。", "G176"],
    ["早く来るように言いました。", "G177"],
    ["焼きすぎないように頼みました。", "G177"],
    ["予約する必要があります。", "G178"],
    ["謝る必要はありません。", "G178"],
    ["あした晴れるかな。", "G179"],
    ["もう終わるのかしら。", "G179"],
    // forms the tokenizer cuts otherwise
    ["行くかどうか、わかりません。", "G155"],
    ["歩き方を教えてください。", "G153"],
    ["三つも食べました。", "G159"],
    ["お待ちになってください。", "G165"],
    ["全部食べちゃった。", "G127"],
    ["会えて、よかった。", "G137"],
  ])("finds %s as %s", async (text, code) => expect(await found(text)).toContain(code), 60000);
  it.each([
    ["駅に来ます。", "G169"],
    ["かばんを持ってきました。", "G169"],
    ["急いで来ました。", "G169"],
    ["行ったことがあります。", "G176"],
    ["静かなところです。", "G173"],
    ["ここは私が住んでいるところです。", "G173"],
    ["学校は勉強するところです。", "G173"],
    ["お茶をもってきました。", "G169"],
    ["本を読んだことがあります。", "G176"],
    ["急がないでください。", "G141"],
    ["一つもありません。", "G159"],
  ])("does not take %s for %s", async (text, code) => expect(await found(text)).not.toContain(code), 60000);
  it("tells the passive from the potential where the form does", async () => {
    expect(await found("手紙が書かれました。")).toContain("G162");
    const tk = await tokenizer();
    const codes = (t: string) => detectN4Grammar(toTokens(tk, t)).map((h) => h.codes.join("|"));
    expect(codes("パーティーに招待されました。")).toContain("G162");
    expect(codes("先生に叱られました。")).toContain("G162");
    expect(codes("これは食べられます。")).toContain("G162|G111");
  }, 60000);
});
