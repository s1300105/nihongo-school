import { describe, expect, it } from "vitest";
import { speechLines, speechPath } from "./speech";
import type { BuiltPlace } from "./syllabus/content";
import { clampRate, nextUnheard, type TownPlace, townMadeUp, townRecordings } from "./town-audio";

const word = (label: string, reading: string, ja: string) => ({ code: label, label, reading, ja, en: label, pos: "noun", picture: "1F34E" });
const place = (town: number, number: number, content: object): TownPlace => ({
  town,
  number,
  content: { words: [], grammar: [], sentences: [], dialogue: [], ...content } as unknown as BuiltPlace,
});
const places = [
  place(1, 1, { words: [word("店", "みせ", "店です。")], kana: [{ label: "あ", rule: false, examples: [{ kana: "あき" }] }] }),
  place(1, 2, { words: [word("水", "みず", "水です。")], dialogue: [{ who: "tanuki", ja: "店です。" }] }),
  place(2, 1, { words: [word("本", "ほん", "本です。")] }),
];

describe("a town's recordings", () => {
  it("are each of its lines once, the kana letters and the word cards too, with where they are heard", () => {
    const list = townRecordings("n5", places, 1);
    expect(new Set(list.map((r) => r.path)).size).toBe(list.length);
    const at = (text: string, voice = "nanami") => list.find((r) => r.text === text && r.voice === voice);
    expect(at("あ")?.where).toBe(at("店")?.where);
    expect(at("店")).toMatchObject({ say: "みせ", path: speechPath("店") });
    expect(at("店です。", "keita")?.where).toBe(at("水")?.where);
    expect(at("店・みせ")?.where).toBe("単語カード");
    expect(at("本です。")).toBeUndefined();
  });

  it("leave none of the lessons' lines out over the towns", () => {
    const heard = new Set([1, 2, 3, 4, 5, 6, 7, 8].flatMap((t) => townRecordings("n5", places, t)).map((r) => r.path));
    const n4 = new Set([1, 2, 3, 4, 5, 6, 7, 8].flatMap((t) => townRecordings("n4", [], t)).map((r) => r.path));
    expect(speechLines(places.map((p) => p.content)).filter((l) => !heard.has(speechPath(l.text, l.voice)) && !n4.has(speechPath(l.text, l.voice)))).toEqual([]);
  });

  it("keep what the lessons make up apart, each under the first town that can make it", () => {
    const one = townMadeUp(places, 1).map((r) => r.path);
    const two = townMadeUp(places, 2).map((r) => r.path);
    expect(one).toContain(speechPath("みせ"));
    expect(two).toContain(speechPath("ほん"));
    expect(two.filter((p) => one.includes(p))).toEqual([]);
  });
});

it("finds the next one not answered, round to the start", () => {
  const a = { answer: { verdict: "ok" as const, issues: [], comment: "" } };
  expect(nextUnheard([{}, a, a], 1)).toBe(0);
  expect(nextUnheard([a, a], 0)).toBe(-1);
  expect(nextUnheard([], -1)).toBe(-1);
});

it("keeps the speed within bounds", () => {
  expect([0.1, 1.2000000000000002, 7, NaN].map(clampRate)).toEqual([0.5, 1.2, 2.5, 1]);
});
