import { describe, expect, it } from "vitest";
import type { BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { makeKit } from "./kit";

const w = (code: string, label: string, meaning: string, category?: string): BuiltWord => ({
  code,
  label,
  reading: label,
  meaning,
  tier: "use",
  lesson: 1,
  ja: "",
  en: "",
  pos: "noun",
  ...(category ? { category } : {}),
});
const sentence = (ja: string, en: string, words: string[]): BuiltSentence => ({ ja, en, accepted: [], tiles: [], words, grammar: [] });

function kitFor(known: BuiltWord[], sentences: BuiltSentence[], seed = 1) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return makeKit({
    rand,
    known,
    wordByCode: new Map(known.map((k) => [k.code, k])),
    isCore: () => true,
    particles: new Set(["は", "の", "に"]),
    sentences,
    gated: false,
    koreKnown: true,
  });
}

// review-1 (2026-12-18): a heard sentence's wrong options put another known word in the word's place. A word of
// another kind gave the answer away before it was heard (かっぱさんの一日は七月七日です, 本に日本に来ました).
describe("hear", () => {
  const birthday = w("V0351", "誕生日", "birthday");
  const others = [w("V0058", "一日", "one day"), w("V0376", "六月", "June"), w("V0526", "本", "book", "things for writing and reading (本, 鉛筆…)")];
  const kappa = sentence("かっぱさんの誕生日は七月七日です。", "Kappa's birthday is the seventh of July.", ["V0351"]);

  it("falls back to the sentence's meaning when the word has no kind to swap within", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const x = kitFor([birthday, ...others], [kappa], seed).hear(birthday);
      expect(x.kind).toBe("choice");
      if (x.kind === "choice") expect(x.label).toBe("What does this mean?");
    }
  });

  it("puts in only words of the same kind", () => {
    const clothes = "clothes (服, シャツ…)";
    const hat = w("V0100", "帽子", "hat", clothes);
    const known = [hat, w("V0101", "シャツ", "shirt", clothes), w("V0102", "靴下", "socks", clothes), w("V0103", "セーター", "sweater", clothes), ...others];
    const s = sentence("かっぱさんの帽子は青いです。", "Kappa's hat is blue.", ["V0100"]);
    for (const seed of [1, 2, 3, 4, 5]) {
      const x = kitFor(known, [s], seed).hear(hat);
      expect(x.kind).toBe("listen");
      if (x.kind !== "listen") continue;
      expect(x.options).toContain(s.ja);
      for (const o of x.options) expect(o).toMatch(/^かっぱさんの(帽子|シャツ|靴下|セーター)は青いです。$/);
    }
  });
});
