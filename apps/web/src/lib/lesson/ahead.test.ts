import { describe, expect, it } from "vitest";
import { saysFirst, saysOnTap } from "./ahead";
import type { Exercise } from "./build";

const choice = { kind: "choice", label: "", prompt: "", promptJa: true, options: [], optionsJa: false, answer: 0 } as const satisfies Exercise;

describe("what an exercise says as it opens", () => {
  it("is what is read out at the start, in its voice", () => {
    expect(saysFirst({ ...choice, say: "店です。", voice: "keita" })).toEqual({ text: "店です。", voice: "keita" });
    expect(saysFirst({ kind: "listen", say: "駅です。", options: [], answer: 0, meaning: "" })).toEqual({ text: "駅です。", voice: "nanami" });
  });

  it("is nothing when the sound waits for the answer or a tap", () => {
    expect(saysFirst({ ...choice, sayAfter: "店です。" })).toBeNull();
    expect(saysFirst({ kind: "type", prompt: "shop", answers: ["みせ"], show: "店", say: "店" })).toBeNull();
    expect(saysFirst({ kind: "kana", char: "゛", romaji: "", rule: true, examples: [] })).toBeNull();
  });

  it("is the word itself when a word is typed by ear", () => {
    expect(saysFirst({ kind: "type", prompt: "shop", answers: ["みせ"], show: "店", say: "店", listen: true })).toEqual({ text: "店", voice: "nanami" });
  });

  it("is a scene's first line, in its speaker's voice", () => {
    const lines = [{ name: "Kitsune", ja: "いらっしゃい。", en: "Welcome." }];
    expect(saysFirst({ kind: "comprehend", lines, question: "", options: [], answer: 0 } as unknown as Exercise)).toEqual({ text: "いらっしゃい。", voice: "keita" });
  });
});

describe("what a tap on an exercise can say", () => {
  it("has every sentence to say aloud, so that each is read at once as it comes up", () => {
    const items = ["店です。", "駅です。", "水です。"].map((text) => ({ text, en: "", answers: [text] }));
    expect(saysOnTap({ kind: "say", unit: "sentence", items }).map((l) => l.text)).toEqual(["店です。", "駅です。", "水です。"]);
  });
  it("is each tile, as its sentence reads it", () => {
    const build = { kind: "build", en: "", tiles: ["六月", "一日", "から"], answer: "六月一日から", accepted: [] } as const;
    expect(saysOnTap(build as unknown as Exercise).map((l) => l.text)).toEqual(["六月", "一日・ついたち", "から"]);
  });

  it("is the question and the Japanese options, each once", () => {
    expect(saysOnTap({ ...choice, say: "店", options: ["店", "駅"], optionsJa: true }).map((l) => l.text)).toEqual(["店", "駅"]);
    expect(saysOnTap({ ...choice, options: ["shop", "station"] })).toEqual([]);
  });
});
