import { describe, expect, it } from "vitest";
import { soundOf } from "./sound";

describe("soundOf", () => {
  it("is the same for texts no one can tell apart by ear", () => {
    for (const [a, b] of [["この橋は小さいですね。", "この箸は小さいですね。"], ["誰", "だれ"], ["子ども", "子供"], ["雨", "飴"], ["早く", "速く"], ["暑いです", "熱いです"], ["を", "お"], ["ヲ", "お"], ["テレビ", "てれび"]])
      expect(soundOf(a), `${a} ${b}`).toBe(soundOf(b));
  });
  it("differs where the ear tells them apart", () => {
    for (const [a, b] of [["お", "う"], ["か", "が"], ["おばさん", "おばあさん"], ["来て", "来た"]]) expect(soundOf(a), `${a} ${b}`).not.toBe(soundOf(b));
  });
  it("reads a piece as it is read in its sentence", () => {
    const ja = "一人で行きます。";
    expect(soundOf(ja, 0, 2)).toBe("ひとり");
  });
});
