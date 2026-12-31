import { describe, expect, it } from "vitest";
import { speechKey, speechLines, speechPath, speechUrl, voiceOfSpeaker, wordLines, wordSpeechText } from "./speech";

describe("speech names", () => {
  it("are stable, depend on voice and text, and ignore outer spaces", () => {
    expect(speechKey("これ", "nanami")).toMatch(/^[0-9a-f]{16}$/);
    expect(speechKey(" これ ", "nanami")).toBe(speechKey("これ", "nanami"));
    expect(speechKey("これ", "keita")).not.toBe(speechKey("これ", "nanami"));
    expect(speechPath("これ")).toBe(`nanami/${speechKey("これ", "nanami")}.mp3`);
    expect(speechUrl("https://x.supabase.co", "これ", "aoi")).toBe(`https://x.supabase.co/storage/v1/object/public/speech/aoi/${speechKey("これ", "aoi")}.mp3`);
  });

  it("gives you the default voice and everyone else the other", () => {
    expect(voiceOfSpeaker("You")).toBe("nanami");
    expect(voiceOfSpeaker("Tanuki")).toBe("keita");
  });
});

describe("speechLines", () => {
  const place = {
    words: [
      { label: "店", reading: "みせ", ja: "店は大きいです。" },
      { label: "これ", reading: "これ", ja: "これは何ですか。" },
    ],
    grammar: [{ examples: [{ ja: "これは何ですか。" }] }],
    sentences: [{ ja: "店はどこですか。", tiles: ["店", "は", "どこ", "ですか"] }],
    dialogue: [
      { who: "tanuki", ja: "いらっしゃいませ。" },
      { who: "you", ja: "これをください。" },
    ],
  };
  const lines = speechLines([place]);
  const find = (text: string, voice = "nanami") => lines.find((l) => l.text === text && l.voice === voice);

  it("reads kanji words by their reading and a lone は as わ", () => {
    expect(find("店")?.say).toBe("みせ");
    expect(find("は・わ")?.say).toBe("わ"); // the tile, not the letter は
    expect(find("は")).toBeUndefined();
    expect(find("店はどこですか。")?.say).toBe("店はどこですか。");
  });

  it("has each line once, dialogue in the speaker's voice, and the cheers", () => {
    expect(lines.filter((l) => l.text === "これは何ですか。")).toHaveLength(1);
    expect(find("いらっしゃいませ。", "keita")).toBeTruthy();
    expect(find("これをください。", "keita")).toBeUndefined();
    expect(lines.filter((l) => l.voice === "aoi").length).toBeGreaterThan(0);
  });
});

describe("speechLines for Kappa's notebook", () => {
  it("has the right sentence of each homework and translation page, which has a Listen button", () => {
    const said = speechLines([
      { words: [], grammar: [], sentences: [], dialogue: [], homework: [{ ja: "あそこの店は安いです。" }], translate: [{ ja: "これは百円です。" }] },
    ]).map((l) => `${l.voice}|${l.text}`);
    expect(said).toContain("nanami|あそこの店は安いです。");
    expect(said).toContain("nanami|これは百円です。");
  });
});

describe("speechLines under a picture", () => {
  it("says これは X です only for things (as lib/lesson/kit.ts asks it: nouns, or words with no part of speech)", () => {
    const lines = speechLines([
      {
        words: [
          { label: "犬", reading: "いぬ", ja: "犬です。", picture: "dog", pos: "noun" },
          { label: "本", reading: "ほん", ja: "本です。", picture: "book" },
          { label: "飛ぶ", reading: "とぶ", ja: "鳥が飛びます。", picture: "fly", pos: "verb" },
          { label: "暑い", reading: "あつい", ja: "暑いです。", picture: "hot", pos: "i-adjective" },
        ],
        grammar: [],
        sentences: [],
        dialogue: [],
      },
    ]);
    const said = lines.map((l) => l.text).filter((t) => t.startsWith("これは"));
    expect(said.sort()).toEqual(["これは本です。", "これは犬です。"].sort());
  });
});

describe("wordLines", () => {
  it("names a word's recording by writing and reading, so homographs differ, and reads the reading", () => {
    const lines = wordLines([
      { label: "店", reading: "みせ" },
      { label: "店", reading: "てん" },
      { label: "パン", reading: "パン" },
      { label: "〜本", reading: "ほん" },
      { label: "店", reading: "みせ" },
    ]);
    expect(lines.map((l) => [l.text, l.say])).toEqual([
      ["店・みせ", "みせ"],
      ["店・てん", "てん"],
      ["パン", "パン"],
      ["本・ほん", "ほん"],
    ]);
    expect(wordSpeechText("店", "みせ")).toBe("店・みせ");
  });
});
