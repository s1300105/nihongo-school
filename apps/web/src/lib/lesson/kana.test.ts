import { describe, expect, it } from "vitest";
import { bySound, numberReading, saidRight, toKana, typedIsRight, withNumbersRead } from "./kana";

describe("toKana", () => {
  it("turns romaji into hiragana", () => {
    expect(toKana("ringo")).toBe("りんご");
    expect(toKana("kudamono")).toBe("くだもの");
    expect(toKana("kitte")).toBe("きって");
    expect(toKana("shashin")).toBe("しゃしn");
    expect(toKana("shashin", true)).toBe("しゃしん");
    expect(toKana("konnichiha")).toBe("こんにちは");
    expect(toKana("kinyoubi")).toBe("きにょうび");
    expect(toKana("kin'youbi")).toBe("きんようび");
    expect(toKana("ocha")).toBe("おちゃ");
    expect(toKana("matcha")).toBe("まっちゃ");
    expect(toKana("ko-hi-")).toBe("こーひー");
    expect(toKana("senpai")).toBe("せんぱい");
    expect(toKana("tsukue")).toBe("つくえ");
    expect(toKana("fuku")).toBe("ふく");
  });

  it("leaves a syllable that is still being typed, and kana as it is", () => {
    expect(toKana("ky")).toBe("ky");
    expect(toKana("りんg")).toBe("りんg");
    expect(toKana("みせ")).toBe("みせ");
  });
});

describe("typedIsRight", () => {
  it("compares by sound", () => {
    expect(bySound("コーヒー")).toBe("こおひい");
    expect(typedIsRight("koohii", ["コーヒー", "コーヒー"])).toBe(true);
    expect(typedIsRight("ko-hi-", ["コーヒー"])).toBe(true);
    expect(typedIsRight("pan", ["パン"])).toBe(true);
    expect(typedIsRight("mise", ["店", "みせ"])).toBe(true);
    expect(typedIsRight("店", ["店", "みせ"])).toBe(true);
    expect(typedIsRight("ten", ["店", "みせ"])).toBe(false);
    expect(typedIsRight("", ["みせ"])).toBe(false);
  });
});

describe("saidRight", () => {
  it("accepts what speech recognition writes when it sounds close enough", () => {
    expect(saidRight(["りんごを三つください"], ["りんごを三つください。"])).toBe(true);
    expect(saidRight(["リンゴを3つください"], ["りんごを三つください。"])).toBe(true);
    expect(saidRight(["パン"], ["パン", "ぱん"])).toBe(true);
    expect(saidRight(["こんにちは"], ["りんごを三つください。"])).toBe(false);
    expect(saidRight(["ばん"], ["パン"])).toBe(false); // half the sounds is not enough (the user, 2026-12-26)
    expect(saidRight(["りんごを三つ"], ["りんごを三つください。"])).toBe(false); // nor the first half
    expect(saidRight(["えーと店です"], ["店", "みせ"])).toBe(true); // the word inside a longer phrase
    expect(saidRight(["くつ"], ["店", "みせ"])).toBe(false);
    expect(saidRight([], ["みせ"])).toBe(false);
  });
});

describe("numbers heard as digits", () => {
  it("reads numbers the Japanese way", () => {
    expect(numberReading(300)).toBe("さんびゃく");
    expect(numberReading(1500)).toBe("せんごひゃく");
    expect(numberReading(8600)).toBe("はっせんろっぴゃく");
    expect(numberReading(12)).toBe("じゅうに");
    expect(numberReading(10000)).toBe("いちまん");
    expect(numberReading(0)).toBe("ゼロ");
  });
  it("lets a phone number or a price said aloud match the answer", () => {
    expect(withNumbersRead("592ですか")).toContain("ごきゅうにですか");
    expect(withNumbersRead("5 9 2 ですか")).toContain("ごきゅうに ですか");
    expect(withNumbersRead("300円です")).toContain("さんびゃく円です");
    expect(saidRight(withNumbersRead("592ですか"), ["五、九、二ですか。", "ご、きゅう、にですか。"])).toBe(true);
    expect(saidRight(withNumbersRead("704ですか"), ["七、ゼロ、四ですか。", "なな、ぜろ、よんですか。"])).toBe(true);
    expect(withNumbersRead("こんにちは")).toEqual(["こんにちは"]);
  });
});
