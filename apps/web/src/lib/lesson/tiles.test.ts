import { describe, expect, it } from "vitest";
import { buildAccepts, buildIsRight } from "./build";
import { plain, toTileReadings, toTiles } from "./tiles";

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

describe("a sentence built from what is heard", () => {
  const x = { kind: "build" as const, en: "I sent rice and miso.", tiles: ["米", "と", "味噌", "を", "送りました"], answer: "米と味噌を送りました。", accepted: ["米と味噌を送りました。", "味噌と米を送りました。"] };
  const other = ["味噌", "と", "米", "を", "送りました"];
  it("must be the one that was said; from its English, any way to say it is right", () => {
    expect(buildIsRight(other, buildAccepts({ ...x, say: x.answer }))).toBe(false);
    expect(buildIsRight(x.tiles, buildAccepts({ ...x, say: x.answer }))).toBe(true);
    expect(buildIsRight(other, buildAccepts(x))).toBe(true);
  });
});

describe("toTileReadings", () => {
  const t = (surface: string, reading: string, pos = "名詞", pos1 = "*") => ({ surface, reading, pos, pos1 });
  it("reads 何語 as なにご and 何です as なんです, whatever the dictionary says", () => {
    const desu = t("です", "デス", "助動詞");
    expect(toTileReadings([t("何", "ナン"), t("語", "ゴ", "名詞", "接尾"), desu]).join("")).toBe("なにごです");
    expect(toTileReadings([t("何", "ナニ"), desu]).join("")).toBe("なんです");
    expect(toTileReadings([t("何", "ナニ"), t("を", "ヲ", "助詞")]).join("")).toBe("なにを");
  });
});
