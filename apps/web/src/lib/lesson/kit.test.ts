import { describe, expect, it } from "vitest";
import type { BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { makeKit, sameMeaning } from "./kit";
import { askForm, sentencesOf } from "./review";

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

  it("offers other sentences with the word when too few words can stand in", () => {
    const more = ["私の誕生日は六月の六日です。", "今日は先生の誕生日です。", "一日は長いです。"].map((ja, i) => sentence(ja, `meaning ${i}`, [i < 2 ? "V0351" : "V0058"]));
    for (const seed of [1, 2, 3, 4, 5]) {
      const x = kitFor([birthday, ...others], [kappa, ...more], seed).hear(birthday);
      expect(x.kind).toBe("listen");
      if (x.kind === "listen") expect([...x.options].sort()).toEqual([kappa.ja, more[0].ja, more[1].ja].sort());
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

  // review (2026-12-23, 2-2): パンは果物です is known to be wrong before anything is heard.
  it("says what kind a thing is only as the content does", () => {
    const food = "food (りんご, パン…)";
    const apple = w("V0200", "りんご", "apple", food);
    const known = [apple, w("V0201", "みかん", "mandarin", food), w("V0202", "パン", "bread", food), w("V0203", "野菜", "vegetable", food)];
    const fruit = sentence("りんごは果物です。", "Apples are fruit.", ["V0200"]);
    const more = ["りんごは百円です。", "りんごをください。"].map((ja, i) => sentence(ja, `meaning ${i}`, ["V0200"]));
    for (const seed of [1, 2, 3, 4, 5]) {
      const kit = kitFor(known, [fruit, ...more], seed);
      kit.focus(fruit.ja);
      const x = kit.hear(apple);
      expect(x.kind).toBe("listen");
      if (x.kind === "listen") expect([...x.options].sort()).toEqual([fruit.ja, ...more.map((m) => m.ja)].sort());
      const asked = kitFor(known, [more[1]], seed).hear(apple); // (what can be swapped still is)
      if (asked.kind === "listen") expect(asked.options).toHaveLength(4);
      expect(asked.kind).toBe("listen");
    }
  });
});

// review (2026-12-18, 5-2): a verb of the same kind may still not fit the sentence's subject (春に花が話します).
describe("hear a verb", () => {
  const v = (code: string, label: string, reading: string, meaning: string): BuiltWord => ({ ...w(code, label, meaning, "actions"), reading, pos: "verb" });
  const bloom = v("V0900", "咲く", "さく", "to bloom");
  const verbs = [bloom, v("V0901", "話す", "はなす", "to talk"), v("V0902", "会う", "あう", "to meet"), v("V0903", "聞く", "きく", "to listen")];
  const spring = sentence("春に花が咲きます。", "Flowers bloom in spring.", ["V0900"]);

  it("asks the meaning when no other sentence with another verb is in the content", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const x = kitFor(verbs, [spring], seed).hear(bloom);
      expect(x.kind).toBe("choice");
    }
  });

  it("uses other verbs only in sentences the content has", () => {
    const more = [sentence("春に花が咲きます。", "Flowers bloom in spring.", ["V0900"]), sentence("春に花が聞きます。", "x", ["V0903"]), sentence("春に花が会います。", "y", ["V0902"])];
    for (const seed of [1, 2, 3]) {
      const x = kitFor(verbs, more, seed).hear(bloom);
      if (x.kind === "listen") for (const o of x.options) expect(more.map((s) => s.ja)).toContain(o);
    }
  });
});

// The user's idea (2026-12-22): ask a kanji word's reading in its sentence with the same kanji's other reading as
// the wrong one (一人: ひとり, not いちにん as in 一日), and say once answered which is on'yomi and which kun'yomi.
describe("readingOf with the same kanji's other readings", () => {
  const read = (code: string, label: string, reading: string, meaning: string): BuiltWord => ({ ...w(code, label, meaning), reading });
  const hitori: BuiltWord = { ...read("V0001", "一人", "ひとり", "one person"), kanjiReading: { kind: "special", traps: [{ reading: "いちにん", kind: "on", from: "一日:いちにち" }] } };
  const ichinichi = read("V0002", "一日", "いちにち", "one day");
  const others = [read("V0003", "山", "やま", "mountain"), read("V0004", "川", "かわ", "river"), read("V0005", "店", "みせ", "shop")];
  const s = sentence("一人で行きます。", "I go alone.", ["V0001"]);

  it("offers the trap once its word is met, and names the kinds", () => {
    for (const seed of [1, 2, 3]) {
      const x = kitFor([hitori, ichinichi, ...others], [s], seed).readingOf(hitori);
      expect(x?.kind).toBe("choice");
      if (x?.kind !== "choice") continue;
      expect([...x.options].sort()).toEqual(["いちにん", "ひとり"]);
      expect(x.options[x.answer]).toBe("ひとり");
      expect(x.mark).toBe("一人");
      expect(x.asksReading).toBe(true); // no furigana on it until answered
      expect(x.note).toBe("ひとり is a special reading of the whole word. いちにん would be on'yomi, as in 一日 (いちにち).");
    }
  });

  it("asks as before (other words' readings) while the trap's word is not met", () => {
    const x = kitFor([hitori, ...others], [s]).readingOf(hitori);
    expect(x?.kind).toBe("choice");
    if (x?.kind !== "choice") return;
    expect(x.options).not.toContain("いちにん");
    expect(x.note).toBeUndefined();
    expect(x.asksReading).toBe(true);
  });
});

describe("sameMeaning", () => {
  it("takes the words for a place beside something as one: 財布は時計の＿にありました (review-60)", () => {
    const words = [["そば", "near"], ["近く", "nearby"], ["横", "side"], ["隣", "next door to"]].map(([label, meaning]) => ({ label, meaning }));
    for (const a of words) for (const b of words) expect(sameMeaning(a, b), `${a.label} ${b.label}`).toBe(true);
    expect(sameMeaning(words[2], { label: "上", meaning: "on top of" })).toBe(false);
  });
});

// (docs/依頼/app/2026-12-25_contentからapp_聞き取りで同じ音の選択肢を出さない.md, 余りの札のへと別解の取り込み.md)
describe("what sounds the same is never wrong when only heard", () => {
  const thing = "things";
  const seeds = Array.from({ length: 20 }, (_, i) => (i + 1) * 104729);

  it("hears a sentence with none that sounds the same among the options, nor that one's meaning", () => {
    const known = [w("A", "帽子", "hat", thing), w("B", "ぼうし", "HAT", thing), w("C", "シャツ", "shirt", thing), w("D", "靴下", "socks", thing), w("E", "セーター", "sweater", thing)];
    const all = known.map((k) => sentence(`かっぱさんの${k.label}は青いです。`, `Kappa's ${k.meaning} is blue.`, [k.code, "X"]));
    for (const seed of seeds) {
      const x = kitFor(known, all, seed).hear(known[0]);
      expect(x.kind).toBe("listen");
      if (x.kind === "listen") expect(x.options).not.toContain(all[1].ja);
      const m = kitFor(known, all, seed).heardMeaning(all[0]);
      expect(m?.kind).toBe("comprehend");
      if (m?.kind === "comprehend") expect(m.options).not.toContain(all[1].en);
    }
  });

  const tiled = (ja: string, tiles: string[]): BuiltSentence => ({ ...sentence(ja, ja, []), tiles });
  it("gives no spare tile that sounds like one of the sentence's own, when it is heard", () => {
    const s = tiled("誰が来ましたか。", ["誰", "が", "来ました", "か"]);
    const kit = (seed: number) => kitFor([], [s, tiled("だれも雨を見ません。", ["だれ", "も", "雨", "を", "見ません"])], seed);
    let read = 0;
    for (const seed of seeds) {
      const heard = kit(seed).build(s, true);
      if (heard.kind === "build") expect(heard.tiles).not.toContain("だれ");
      const x = kit(seed).build(s, false);
      if (x.kind === "build" && x.tiles.includes("だれ")) read++;
    }
    expect(read).toBeGreaterThan(0);
  });

  it("gives no へ beside に, nor に beside へ", () => {
    const to = tiled("町に行きます。", ["町", "に", "行きます"]);
    const toward = tiled("海へ行きます。", ["海", "へ", "行きます"]);
    for (const seed of seeds) {
      const [a, b] = [to, toward].map((s) => kitFor([], [to, toward], seed).build(s, false));
      if (a.kind === "build") expect(a.tiles).not.toContain("へ");
      if (b.kind === "build") expect(b.tiles).not.toContain("に");
    }
  });
});

// app-138 (2026-12-26): in 185 of the 3,968 questions on a meaning, the right answer was the only long one.
describe("options", () => {
  const answer = "After searching for a while, I found the lost item.";
  const short = ["It's hot.", "I'm Kappa.", "This is bread.", "Two, please.", "Good morning."];
  const long = "There are a lot of planes at the airfield this morning.";
  const optionsOf = (pool: string[], seed: number) => kitFor([], [], seed).options(answer, pool);

  it("never leaves the right answer as the only long one when another long one is there", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const o = optionsOf([...short, long], seed);
      expect(o.options).toHaveLength(4);
      expect(new Set(o.options).size).toBe(4);
      expect(o.options[o.answer]).toBe(answer);
      expect(o.options).toContain(long);
    }
  });

  it("keeps the short ones when there is no other long one", () => {
    const o = optionsOf(short, 1);
    expect(o.options).toHaveLength(4);
    expect(o.options[o.answer]).toBe(answer);
  });
});

// Review of #1084: 水[を]飲んだほうがいい graded 〜ほうがいい by its を.
describe("askForm", () => {
  const bus = { ...sentence("私はバスで駅に行きます。", "I go to the station by bus.", []), tiles: ["私", "は", "バス", "で", "駅", "に", "行きます"] };
  const water = { ...sentence("水を飲んだほうがいいです。", "You'd better drink water.", []), tiles: ["水", "を", "飲んだほうが", "いいです"] };
  const seeds = Array.from({ length: 20 }, (_, i) => i + 1);
  it.each([["で（手段）", "で"], ["に／へ（行き先）", "に"]])("asks %s by the gap at its own particle", (label, right) => {
    for (const seed of seeds) {
      const x = askForm(kitFor([], [bus], seed), bus, label);
      expect(x.kind).toBe("fill");
      if (x.kind === "fill") expect(x.options[x.answer]).toBe(right);
    }
  });
  it("has any other form put together with its sentence", () => {
    for (const seed of seeds) expect(askForm(kitFor([], [water], seed), water, "〜ほうがいい").kind).toBe("build");
  });
});

// Review of #1084: 一月八日[に]生まれました (a time) graded に（行き先）, 大学[で]英語を習います (a place) で（手段）.
describe("sentencesOf", () => {
  const s = (ja: string, ...grammar: string[][]): BuiltSentence => ({ ...sentence(ja, "", []), grammar });
  const g = (code: string, ...examples: string[]) => ({ code, label: code, lesson: 1 as const, explain: "", examples: examples.map((ja) => ({ ja, en: "" })) });
  const ni = ["G21", "G22", "G81", "G30"];
  const de = ["G23", "G24"];
  const all = [s("一月八日に生まれました。", ni), s("友達は国に帰ります。", ni), s("大学で英語を習います。", de), s("先週、バスで来ました。", de), s("友達とお茶を飲みます。", ["G25"]), s("パンと水を買います。", ["G26", "G25"])];
  const of = (x: ReturnType<typeof g>) => sentencesOf(x, all).map((y) => y.ja);
  it("takes the examples written for the point, not every sentence with the same particle", () => {
    expect(of(g("G22", "友達は国に帰ります。", "どこに行きますか。"))).toEqual(["友達は国に帰ります。"]);
  });
  it("else the sentences where it can be nothing else", () => {
    expect(of(g("G25", "誰と行きますか。"))).toEqual(["友達とお茶を飲みます。"]);
  });
  it("else, for で, those with the noun of an example; and none rather than another use", () => {
    expect(of(g("G24", "バスで行きます。"))).toEqual(["先週、バスで来ました。"]);
    expect(of(g("G21", "七時に帰ります。"))).toEqual([]);
  });
});
