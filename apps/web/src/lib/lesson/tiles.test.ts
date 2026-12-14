import { describe, expect, it } from "vitest";
import { buildIsRight } from "./build";
import { plain, toTiles } from "./tiles";

describe("answers", () => {
  it("accepts the sentence or another accepted order, ignoring punctuation", () => {
    expect(buildIsRight(["ここ", "に", "住所", "を", "書いて", "ください"], ["ここに住所を書いてください。", "住所をここに書いてください。"])).toBe(true);
    expect(buildIsRight(["住所", "を", "ここ", "に", "書いて", "ください"], ["ここに住所を書いてください。", "住所をここに書いてください。"])).toBe(true);
    expect(buildIsRight(["ここ", "を", "住所", "に", "書いて", "ください"], ["ここに住所を書いてください。"])).toBe(false);
    expect(buildIsRight([], ["。"])).toBe(false);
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
