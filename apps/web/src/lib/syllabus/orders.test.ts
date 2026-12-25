import { beforeAll, describe, expect, it } from "vitest";
import type { IpadicFeatures } from "kuromoji";
import { tokenizer } from "./offline";
import { missingAnswers } from "./orders";

let tokenize: (ja: string) => readonly IpadicFeatures[];
beforeAll(async () => {
  const tk = await tokenizer();
  tokenize = (ja) => tk.tokenize(ja);
}, 60000);
const near = (ja: string, en = "", accepted: string[] = []) => missingAnswers({ ja, en, accepted }, tokenize).filter((m) => m.near).map((m) => m.ja);

// Those the reviews of #932 and #941 found by hand.
describe("answers a build-the-sentence question may be missing (app-125)", () => {
  it("finds the pieces before the verb in another order", () => {
    expect(near("お皿が棚から落ちます。")).toEqual(["棚からお皿が落ちます。"]);
    expect(near("時々、ラジオでニュースを聞きます。")).toContain("ラジオで時々ニュースを聞きます。");
    expect(near("妻が晩ご飯の支度をします。")).toEqual([]);
  });
  it("leaves out what is accepted already, however it is punctuated", () => {
    expect(near("お皿が棚から落ちます。", "", ["棚から、お皿が落ちます。"])).toEqual([]);
  });
  it("puts a time before the topic, and nothing else", () => {
    expect(near("この花は冬に咲きません。")).toEqual(["冬にこの花は咲きません。"]);
    expect(near("かっぱさんは角を曲がりました。")).toEqual([]);
  });
  it("leaves out what docs/教材の書き方.md does: a bare number before its noun, を before が, and where nothing is", () => {
    expect(near("みかんを三つ買いました。")).toEqual([]);
    expect(near("私がお金を払いました。")).toEqual([]);
    expect(near("島に駐車場はありません。")).toEqual([]);
  });
  it("keeps together what belongs together", () => {
    expect(near("この神社に来たことがあります。")).toEqual([]);
    expect(near("大きい鳥がいるかどうか、わかりません。")).toEqual([]);
    expect(near("お祭りが盛んな町に行きます。")).toEqual([]);
    expect(near("いったんという妖怪に会いました。")).toEqual([]);
  });
  it("offers the sentence without a 私は or a よ its English does not show", () => {
    expect(near("私はバスに乗りません。", "I don't take the bus.")).toEqual(["バスに乗りません。"]);
    expect(near("お皿が落ちますよ。", "The plates will fall.")).toEqual(["お皿が落ちます。"]);
    expect(near("寒いですね。", "It's cold, isn't it?")).toEqual([]);
  });
});
