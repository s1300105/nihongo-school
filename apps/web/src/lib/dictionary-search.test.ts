import { describe, expect, it } from "vitest";
import { bestFirst, dictionaryForms, fit, type Search } from "./dictionary-search";
import { wordForms } from "./glossary";

const forms = (typed: string) => dictionaryForms(typed).map((f) => f.form);

describe("dictionaryForms", () => {
  it("finds the word a polite form comes from", () => {
    const verbs: [string, "ru" | "u"][] = [["食べる", "ru"], ["たべる", "ru"], ["見る", "ru"], ["行く", "u"], ["いく", "u"], ["買う", "u"], ["はなす", "u"], ["まつ", "u"], ["のむ", "u"], ["あそぶ", "u"], ["およぐ", "u"], ["かえる", "u"], ["する", "u"], ["べんきょうする", "u"], ["くる", "u"], ["来る", "u"], ["くださる", "u"]];
    for (const [w, group] of verbs)
      for (const [name, form] of wordForms({ label: w, pos: "verb", group })) if (name !== "Dictionary form") expect(forms(form), form).toContain(w);
    for (const [name, form] of wordForms({ label: "たかい", pos: "i-adjective" })) if (name !== "Before a noun") expect(forms(form), form).toContain("たかい");
  });
  it("finds the word of the other forms taught", () => {
    const of: [string, string][] = [
      ["食べて", "食べる"], ["食べた", "食べる"], ["食べない", "食べる"], ["食べています", "食べる"], ["食べたい", "食べる"],
      ["行って", "行く"], ["いった", "いく"], ["買って", "買う"], ["待たない", "待つ"], ["飲んで", "飲む"], ["泳いだ", "泳ぐ"], ["書いて", "書く"], ["話した", "話す"], ["買わない", "買う"],
      ["した", "する"], ["しない", "する"], ["きて", "くる"], ["こない", "くる"], ["よくない", "いい"], ["高かった", "高い"], ["高くて", "高い"], ["すくなかったです", "すくない"], ["学生です", "学生"],
      ["水です", "水"], ["花じゃないです", "花"], ["花じゃありませんでした", "花"], ["嫌です", "嫌"], ["変じゃないです", "変"],
      ["着いていません", "着く"], ["食べていません", "食べる"], ["食べていませんでした", "食べる"], ["食べていない", "食べる"], ["食べていなかった", "食べる"], ["来ています", "来る"],
    ];
    for (const [form, w] of of) expect(forms(form), form).toContain(w);
  });
  it("leaves a word that is no form alone", () => {
    expect(forms("りんご")).toEqual([]);
    expect(forms("ねこ")).toEqual([]);
  });
});

describe("fit", () => {
  const w = (label: string, reading: string, meaning: string) => ({ label, reading, meaning });
  const best = (x: Search, words: ReturnType<typeof w>[]) =>
    bestFirst(
      words.flatMap((e) => {
        const n = fit(x, e);
        return n === null ? [] : [{ e, fit: n }];
      }),
      () => 0,
    ).map((r) => r.e.label);
  it("puts the word that means just that before the words that only have it in them", () => {
    const eat: Search = { written: [], from: [], english: "eat" };
    expect(best(eat, [w("席", "せき", "seat"), w("外食", "がいしょく", "eating out"), w("朝食", "ちょうしょく", "something to eat in the morning"), w("食べる", "たべる", "to eat"), w("犬", "いぬ", "dog")])).toEqual(["食べる", "朝食", "外食"]);
    expect(fit({ ...eat, english: "to eat" }, w("食べる", "たべる", "to eat; to have (a meal)"))).toBe(2);
  });
  it("puts it before the words that only start with its kana, too", () => {
    const go: Search = { written: ["ご"], from: [], english: "go" };
    expect(best(go, [w("ごはん", "ごはん", "rice; meal"), w("行く", "いく", "to go"), w("五", "ご", "five")])).toEqual(["五", "行く", "ごはん"]);
  });
  it("puts a meaning with the word in it before the sounds once the search is English", () => {
    const tea: Search = { written: ["てあ"], from: [], english: "tea" };
    const treatment = w("手当て", "てあて", "medical care");
    const green = w("お茶", "おちゃ", "green tea");
    expect(best(tea, [treatment, green, w("茶", "ちゃ", "tea")])).toEqual(["茶", "お茶", "手当て"]);
    expect(best(tea, [green, treatment])).toEqual(["手当て", "お茶"]);
  });
  it("shows the letters in the middle of a word only when there is nothing better", () => {
    expect(best({ written: [], from: [], english: "eat" }, [w("席", "せき", "seat")])).toEqual(["席"]);
  });
  it("finds the word a form comes from only as a whole word", () => {
    const x: Search = { written: ["たべます"], from: [{ form: "たべる", group: "ru" }], english: "tabemasu" };
    expect(fit(x, w("食べる", "たべる", "to eat"))).toBe(1);
    expect(fit(x, w("食べるラー油", "たべるらーゆ", "chunky chili oil"))).toBeNull();
  });
  it("puts the verb a form is really of before one that only sounds like it", () => {
    const does = { label: "する", reading: "する", meaning: "to do" };
    const verb = (label: string, reading: string, group?: "ru" | "u") => ({ label, reading, meaning: "", pos: "verb", ...(group ? { group } : {}) });
    const knows = verb("知る", "しる");
    for (const typed of ["します", "しました", "しない", "して"]) {
      const x: Search = { written: [typed], from: dictionaryForms(typed), english: null };
      expect(best(x, [knows, does]), typed).toEqual(["する", "知る"]);
    }
    const x = (typed: string): Search => ({ written: [typed], from: dictionaryForms(typed), english: null });
    expect(best(x("しります"), [does, knows])).toEqual(["知る"]);
    // Both are right: きます is of 着る and of 来る, and 切る is きります.
    expect(best(x("きます"), [verb("切る", "きる"), verb("着る", "きる"), verb("来る", "くる", "u")])).toEqual(["着る", "来る", "切る"]);
    expect(best(x("来ます"), [verb("来る", "くる")])).toEqual(["来る"]);
    expect(fit(x("来ます"), verb("来る", "くる"))).toBe(1);
    // かえります is of 帰る, not of 変える, and not of a frog.
    expect(best(x("かえります"), [verb("変える", "かえる"), { label: "蛙", reading: "かえる", meaning: "frog", pos: "noun" }, verb("帰る", "かえる")])[0]).toBe("帰る");
  });
});
