import { describe, expect, it } from "vitest";
import { answerOf, draftTalks, draftWords, isSentenceItem, placeWords, shownOfSentence, tally } from "./sentence-check";

const word = (code: string, label: string, ja: string) => ({ code, label, reading: label, meaning: "m", tier: "use" as const, lesson: 1, ja, en: "card" });
const line = (ja: string, words: string[]) => ({ ja, en: "en", accepted: [], words, grammar: [], tiles: [] });

describe("the sentences to check", () => {
  it("are the draft's, word by word in its order, with the word's meaning where the place teaches it", () => {
    const out = draftWords({ ここ: [["ここです。", "Here."]], 店: [["店です。", "A shop."]] }, [{ label: "店", reading: "みせ", meaning: "shop" }]);
    expect(out).toEqual([
      { word: "ここ", sentences: [{ item: "draft:ここです。", ja: "ここです。", en: "Here." }] },
      { word: "店", reading: "みせ", meaning: "shop", sentences: [{ item: "draft:店です。", ja: "店です。", en: "A shop." }] },
    ]);
  });
  it("are all of a place's, the card's example once and those with none of its words at the end", () => {
    const out = placeWords({ words: [word("V1", "ここ", "a"), word("V2", "そこ", "b")], sentences: [line("a", ["V1"]), line("c", ["V1", "V2"]), line("d", ["V9"])] as never });
    expect(out.map((w) => [w.word, w.sentences.map((x) => x.ja)])).toEqual([
      ["ここ", ["a", "c"]],
      ["そこ", ["b", "c"]],
      ["そのほかの文", ["d"]],
    ]);
    // (c is under two words, and is one sentence to check)
    expect(tally(out, (x) => (x.ja === "c" ? { verdict: "problem", issues: [], comment: "" } : null))).toEqual({ all: 4, left: 3, wrong: 1, ok: 0 });
  });
});

describe("the talks to check", () => {
  const file = { talks: [{ scene: "At the hut.", who: "kappa", turns: [["水ですか。", "Water?", "水をください。", "Ask for water."], ["はい。", "Yes.", "パンもください。", "Ask for bread too.", "It is lunch."]] as never, end: ["はい、パンです。", "Here is bread."] as [string, string] }] };
  const [t] = draftTalks(file, () => "Kappa", new Map([["水をください。", "Water, please."]]));
  it("are each one, its lines in the order they are met, with the scene, the hints and the English", () => {
    expect([t.word, t.meaning, t.sentences.length]).toEqual(["会話 1", "Kappa", 1]);
    expect(t.sentences[0].talk).toEqual([
      { who: "Kappa", ja: "水ですか。", en: "Water?", scene: "At the hut." },
      { who: "You", ja: "水をください。", hint: "Ask for water.", en: "Water, please." },
      { who: "Kappa", ja: "はい。", en: "Yes.", scene: "It is lunch." },
      { who: "You", ja: "パンもください。", hint: "Ask for bread too." },
      { who: "Kappa", ja: "はい、パンです。", en: "Here is bread." },
    ]);
    expect(isSentenceItem(t.sentences[0].item)).toBe(true);
  });
  it("are to be checked again once a hint or a scene changed", () => {
    const r = { verdict: "ok" as const, issues: [], comment: "", resolved: false, shown: shownOfSentence(t.sentences[0]) };
    expect(answerOf(t.sentences[0], r)?.verdict).toBe("ok");
    const changed = draftTalks({ talks: [{ ...file.talks[0], scene: "At home." }] }, () => "Kappa")[0].sentences[0];
    expect(changed.item).toBe(t.sentences[0].item);
    expect(answerOf(changed, r)).toBeNull();
  });
});

describe("an answer", () => {
  const x = draftWords({ ここ: [["ここです。", "Here."]] })[0].sentences[0];
  const r = { verdict: "ok" as const, issues: [], comment: "", resolved: false, shown: shownOfSentence(x) };
  it("holds while the sentence is as it was", () => {
    expect(answerOf(x, r)?.verdict).toBe("ok");
    expect(answerOf(x, undefined)).toBeNull();
  });
  it("is asked for again once the English changed or the problem was dealt with", () => {
    expect(answerOf({ ...x, en: "It's here." }, r)).toBeNull();
    expect(answerOf(x, { ...r, verdict: "problem", resolved: true })).toBeNull();
  });
});
