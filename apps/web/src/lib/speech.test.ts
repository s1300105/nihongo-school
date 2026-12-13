import { describe, expect, it } from "vitest";
import { speechKey, speechLines, speechPath, speechUrl, voiceOfSpeaker } from "./speech";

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
    expect(find("は")?.say).toBe("わ");
    expect(find("店はどこですか。")?.say).toBe("店はどこですか。");
  });

  it("has each line once, dialogue in the speaker's voice, and the cheers", () => {
    expect(lines.filter((l) => l.text === "これは何ですか。")).toHaveLength(1);
    expect(find("いらっしゃいませ。", "keita")).toBeTruthy();
    expect(find("これをください。", "keita")).toBeUndefined();
    expect(lines.filter((l) => l.voice === "aoi").length).toBeGreaterThan(0);
  });
});
