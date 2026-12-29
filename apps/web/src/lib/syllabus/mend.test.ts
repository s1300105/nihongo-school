import { describe, expect, it } from "vitest";
import { rubyOf } from "@/lib/furigana";
import { detectGrammar } from "./check";
import { offlineTagger, tilesOf, tokenizer, toTokens } from "./offline";

const tk = tokenizer();
const cut = async (text: string) => {
  const { tiles, readings } = tilesOf(text, toTokens(await tk, text));
  return [tiles.join("/"), readings.join("/")];
};

describe("words the dictionary cuts in the wrong place", () => {
  it("keeps a word written in kana whole", async () => {
    expect(await cut("その大きいちゃわんは高いです。")).toEqual(["その/大きい/ちゃわん/は/高いです", "その/おおきい/ちゃわん/は/たかいです"]);
    expect((await cut("荷物がじゃまで、不便じゃありませんか。"))[0]).toBe("荷物/が/じゃまで/不便/じゃありません/か");
    expect((await cut("紙の表に書いてあるねだんを払いました。"))[0]).toBe("紙/の/表/に/書いて/ある/ねだん/を/払いました");
    expect((await cut("はい、しつれいします。"))[0]).toBe("はい/しつれい/します");
    expect((await cut("とこやでひげをそってもらいました。"))[0]).toBe("とこや/で/ひげ/を/そって/もらいました");
    expect((await cut("日曜日は家にだいたいいます。"))[0]).toBe("日曜日/は/家/に/だいたい/います");
    expect((await cut("今日、古いお宅でワラシさんに会いました。"))[0]).toBe("今日/古い/お宅/で/ワラシさん/に/会いました");
  });

  it("leaves the same letters alone where they are not that word", async () => {
    expect((await cut("それじゃ、また明日。"))[0]).toBe("それ/じゃ/また/明日");
    expect((await cut("不便じゃありませんか。"))[0]).toBe("不便/じゃありません/か");
    expect((await cut("それじゃまだよく分かりません。"))[0]).toMatch(/^それ\/じゃ\/まだ\/よく/);
    expect((await cut("それじゃまっすぐ帰ります。"))[0]).toMatch(/^それ\/じゃ\/まっすぐ/);
    expect((await cut("それじゃまず電話をします。"))[0]).toMatch(/^それ\/じゃ\/まず/);
    expect((await cut("それじゃまにあいません。"))[0]).not.toContain("じゃま");
    expect((await cut("いとこや友達と遊びます。"))[0]).toMatch(/^いとこ\/や\/友達/);
    expect((await cut("昨日、いとこや友達と遊びました。"))[0]).toContain("いとこ/や/友達");
    expect((await cut("駅に近いとこやへ行きます。"))[0]).toContain("近い/とこや/へ");
    expect((await cut("先生にいただいたいすです。"))[0]).not.toContain("だいたい");
    expect(await cut("来週、町に行きます。")).toEqual(["来週/町/に/行きます", "らいしゅう/まち/に/いきます"]);
    expect((await cut("この山の高さ、来週はかります。"))[0]).toMatch(/^この\/山\/の\/高さ\/来週/);
  });

  it("cuts 一杯 as a number and its counter", async () => {
    const words = async (text: string) => toTokens(await tk, text).map((t) => t.surface);
    expect(await words("お茶を一杯ください。")).toEqual(["お茶", "を", "一", "杯", "ください", "。"]);
    expect(await words("このお茶は一杯いくらですか。")).toContain("杯");
    expect(await cut("お茶を一杯ください。")).toEqual(["お茶/を/一杯/ください", "おちゃ/を/いっぱい/ください"]);
    const codes = detectGrammar(toTokens(await tk, "お茶を一杯ください。")).flatMap((h) => h.codes);
    expect(codes).toContain("G12");
    expect(codes).not.toContain("G20");
  });

  it("reads the words with a reading of their own as one", async () => {
    expect(await cut("おばあさんの誕生日は六月二十日です。")).toEqual(["おばあさん/の/誕生日/は/六月/二十日です", "おばあさん/の/たんじょうび/は/ろくがつ/はつかです"]);
    expect(await cut("お兄さんは二十歳です。")).toEqual(["お兄さん/は/二十歳です", "おにいさん/は/はたちです"]);
    expect(await cut("さ来週、町に行きます。")).toEqual(["さ来週/町/に/行きます", "さらいしゅう/まち/に/いきます"]);
    expect((await cut("二十一日です。"))[0]).not.toContain("二十日");
  });

  it("does not stick a noun to the word of time before it", async () => {
    expect(await cut("友達は九時ごろ駅に来ます。")).toEqual(["友達/は/九時ごろ/駅/に/来ます", "ともだち/は/くじごろ/えき/に/きます"]);
    expect((await cut("かっぱさんは来週村に帰ります。"))[0]).toBe("かっぱさん/は/来週/村/に/帰ります");
    expect(await cut("かっぱさんは毎日魚を食べます。")).toEqual(["かっぱさん/は/毎日/魚/を/食べます", "かっぱさん/は/まいにち/さかな/を/たべます"]);
    expect((await cut("先生は日本人です。"))[0]).toBe("先生/は/日本人です");
  });

  it("reads a tile as the furigana does", async () => {
    expect((await cut("かっぱさんは十歳です。"))[1]).toBe("かっぱさん/は/じゅっさいです");
    expect((await cut("いいえ、八歳です。"))[1]).toBe("いいえ/はっさいです");
    const ruby = (t: string) => rubyOf(t).map((p) => p.ruby ?? p.text).join("");
    expect(ruby("だいたいの歴史は分かりました。")).toBe("だいたいのれきしはわかりました。");
    expect(ruby("五分です。")).toBe("ごふんです。");
  });

  it("counts them for the sentence", async () => {
    const { tag, syllabus } = await offlineTagger("n4");
    const code = (label: string) => syllabus.items.find((i) => i.kind === "word" && i.label === label)!.code;
    const last = Math.max(...syllabus.items.map((i) => i.seq));
    expect((await tag("紙の表に書いてあるねだんを払いました。", last)).words).toContain(code("ねだん"));
    expect((await tag("客のじゃまをしないで、廊下を歩きます。", last)).grammar.flat()).not.toContain("G34");
    expect((await tag("その荷物はじゃまですね。", last)).grammar.flat()).toContain("G34");
    expect((await tag("かっぱさんは来週村に帰ります。", last)).words).toContain(code("村"));
    const cup = await tag("お茶を一杯ください。", syllabus.items.find((i) => i.label === "〜杯")!.seq);
    expect(cup.problems).toEqual([]);
    expect(cup.words).toContain(code("〜杯"));
    expect(cup.words).not.toContain(code("一杯"));
    expect(cup.grammar.flat()).toContain("G13");
    expect((await tag("箱がいっぱいです。", last)).words).toContain(code("一杯"));
  });
});
