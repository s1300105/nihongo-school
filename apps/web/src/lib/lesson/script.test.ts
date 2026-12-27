import { describe, expect, it } from "vitest";
import { canRead, gateLoose, gateMarked, gateText, knownFrom, romajiOf, type ScriptGate } from "./script";

const chars = (s: string) => [...s].map((label) => ({ label }));

describe("romajiOf", () => {
  it("writes Hepburn romaji", () => {
    expect(romajiOf("こんにちは")).toBe("konnichiwa");
    expect(romajiOf("ほんは")).toBe("honha");
    expect(romajiOf("きって")).toBe("kitte");
    expect(romajiOf("しゃしん")).toBe("shashin");
    expect(romajiOf("コーヒー")).toBe("koohii");
    expect(romajiOf("は", true)).toBe("wa");
    expect(romajiOf("ほんや")).toBe("hon'ya");
  });
});

describe("canRead", () => {
  it("needs every letter, and the rule for marks and small letters", () => {
    const k = knownFrom(chars("あいうえおかきくけこ"));
    expect(canRead("あい", k)).toBe(true);
    expect(canRead("かお", k)).toBe(true);
    expect(canRead("かさ", k)).toBe(false);
    expect(canRead("かぎ", k)).toBe(false);
    const k2 = knownFrom([...chars("あいうえおかきくけこ"), { label: "゛", rule: true, script: "hiragana" }]);
    expect(canRead("かぎ", k2)).toBe(true);
    expect(canRead("カキ", k2)).toBe(false); // katakana not learned yet
  });
});

describe("gateText", () => {
  const gate = (known: string): ScriptGate => ({
    known: knownFrom(chars(known)),
    readings: new Map([["私は かっぱです。".replace(" ", ""), [["私", "わたし"], ["は", "は"], ["かっぱ", "かっぱ"], ["です", "です"]]]]),
    words: new Map([["私", "わたし"]]),
  });
  it("shows what cannot be read yet in romaji, and the rest in kana", () => {
    expect(gateText("私はかっぱです。", gate("あいうえおかきくけこ"))).toBe("watashi wa kappa desu.");
    expect(gateText("私", gate("あいうえおかきくけこさしすせそたちつてとわ"))).toBe("わたし");
  });
  // 2026-12-26: two sentences in one text ran together (sou desu ka kitsune desu.).
  it("keeps the stops inside a text, in romaji and in kana", () => {
    const g = (known: string): ScriptGate => ({
      known: knownFrom(chars(known)),
      readings: new Map([["そうですか。猫、いますか？", [["そう", "そう"], ["ですか", "ですか"], ["猫", "ねこ"], ["いますか", "いますか"]]]]),
      words: new Map(),
    });
    expect(gateText("そうですか。猫、いますか？", g("あいうえお"))).toBe("sou desuka. neko, imasuka?");
    const kana = { ...g(""), known: knownFrom([{ label: "゛", rule: true, script: "hiragana" }, ...chars("あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめも")]) };
    expect(gateText("そうですか。猫、いますか？", kana)).toBe("そうですか。ねこ、いますか？");
  });
  it("keeps the words the readings leave out, each stop by its own word", () => {
    const text = "はい。そうです。はい、そうです。";
    const g: ScriptGate = { known: knownFrom([]), readings: new Map([[text, [["はい", "はい"], ["はい", "はい"], ["そう", "そう"], ["です", "です"]]]]), words: new Map([["そう", "そう"], ["です", "です"]]) };
    expect(gateText(text, g)).toBe("hai. sou desu. hai, sou desu.");
  });
  it("leaves text as written without a gate", () => {
    expect(gateText("私はかっぱです。", null)).toBe("私はかっぱです。");
  });
});

describe("gateLoose", () => {
  const gate: ScriptGate = {
    known: knownFrom(chars("あいうえおかきくけこ")),
    readings: new Map([["私はかっぱです。", [["私", "わたし"], ["は", "は"], ["かっぱ", "かっぱ"], ["です", "です"]]]]),
    words: new Map([["私", "わたし"], ["かっぱ", "かっぱ"], ["です", "です"], ["こんにちは", "こんにちは"]]),
  };
  it("uses the sentence's readings even without its full stop", () => {
    expect(gateLoose("私はかっぱです", gate)).toBe("watashi wa kappa desu");
  });
  it("cuts a text it has no readings for into the words it knows", () => {
    expect(gateLoose("こんにちは、かっぱです。", gate)).toBe("konnichiwa, kappa desu.");
    expect(gateLoose("です", gate)).toBe("desu");
  });
});

// review-2 (2026-12-18): the highlighted word was shown apart from the rest, which lost the spaces between them
// (konnichiwa.yoroshikuonegaishimasu。) and ran off a phone's screen.
describe("gateMarked", () => {
  const text = "こんにちは。よろしくおねがいします。";
  const gate: ScriptGate = {
    known: knownFrom(chars("あいうえおかきくけこ")),
    readings: new Map([[text, [["こんにちは", "こんにちは"], ["よろしく", "よろしく"], ["おねがい", "おねがい"], ["します", "します"]]]]),
    words: new Map(),
  };
  it("cuts the whole text's reading at the word, keeping its spaces and stop", () => {
    const m = gateMarked(text, text.indexOf("よろしくおねがいします"), "よろしくおねがいします", gate)!;
    expect(m).toEqual({ before: "konnichiwa. ", mark: "yoroshiku onegai shimasu", after: "." });
    expect(m.before + m.mark + m.after).toBe(gateText(text, gate));
  });
  it("marks a word at the start", () => {
    const m = gateMarked(text, 0, "こんにちは", gate)!;
    expect(m.before + m.mark + m.after).toBe(gateText(text, gate));
    expect(m.mark).toBe("konnichiwa");
  });
  it("gives the text as written once it can all be read", () => {
    const all: ScriptGate = { ...gate, known: knownFrom([{ label: "゛", rule: true, script: "hiragana" }, { label: "゛", rule: true, script: "katakana" }, ...chars("あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン")]) };
    expect(gateMarked(text, 6, "よろしく", all)).toEqual({ before: "こんにちは。", mark: "よろしく", after: "おねがいします。" });
  });
  it("has nothing for a text without readings", () => {
    expect(gateMarked("ほかの文。", 0, "ほか", gate)).toBeNull();
  });
});
