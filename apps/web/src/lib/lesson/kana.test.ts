import { describe, expect, it } from "vitest";
import { bySound, saidRight, toKana, typedIsRight } from "./kana";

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
    expect(saidRight(["ばん"], ["パン"])).toBe(true); // lenient: about half the sounds is enough
    expect(saidRight(["えーと店です"], ["店", "みせ"])).toBe(true); // the word inside a longer phrase
    expect(saidRight(["くつ"], ["店", "みせ"])).toBe(false);
    expect(saidRight([], ["みせ"])).toBe(false);
  });
});
