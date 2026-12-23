import { describe, expect, it } from "vitest";
import { commonKnowledge, couldSay, goesWith, sameSort } from "./sense";

const noun = (label: string) => ({ label, pos: "noun" });
const verb = (label: string) => ({ label, pos: "verb" });

// review-22 (2026-12-22): wrong options no one could say.
describe("couldSay", () => {
  it("keeps a time and the end of the sentence together", () => {
    const at = (right: string, wrong: string, after: string, before = "") => couldSay(noun(right), noun(wrong), before, wrong, after);
    expect(at("あさって", "昨日", "、友達が来ます。")).toBe(false);
    expect(at("来週", "昨日", "も来ますよ。", "たぬきさんは")).toBe(false);
    expect(at("おととい", "明日", "、きつねさんは町に行きました。")).toBe(false);
    expect(at("おととい", "来週", "、きつねさんは町に行きましたか。")).toBe(false);
    expect(at("あさって", "明日", "、友達が来ます。")).toBe(true);
    expect(at("おととい", "昨日", "、本を読んだ。")).toBe(true);
    expect(at("明日", "今日", "、友達が来ます。")).toBe(true);
    // yesterday's paper can be read today; yesterday at eleven cannot be gone to
    expect(at("今日", "昨日", "の新聞を読みます。")).toBe(true);
    expect(at("明日", "昨日", "の午前十一時に行きます。")).toBe(false);
  });

  it("has people and animals いる, things and places ある", () => {
    expect(couldSay(noun("高校"), noun("大学生"), "", "大学生", "は町にあります。")).toBe(false);
    expect(couldSay(noun("猫"), noun("本"), "", "本", "が庭にいます。")).toBe(false);
    expect(couldSay(noun("高校"), noun("教会"), "", "教会", "は町にあります。")).toBe(true);
    expect(couldSay(noun("猫"), noun("友達"), "", "友達", "が庭にいます。")).toBe(true);
  });

  it("never gives an object to a verb that takes none", () => {
    expect(couldSay(verb("壊す"), verb("壊れる"), "花を", "壊れました", "。")).toBe(false);
    expect(couldSay(verb("登る"), verb("寝る"), "階段を", "寝ます", "。")).toBe(false);
    expect(couldSay(verb("飾る"), verb("壊す"), "花を", "壊しました", "。")).toBe(true);
    expect(couldSay(verb("壊す"), verb("壊れる"), "いすが", "壊れました", "。")).toBe(true);
    // the way gone along (道を歩く) stands in only for another such verb
    expect(couldSay(verb("渡る"), verb("歩く"), "道を", "歩きます", "。")).toBe(true);
    expect(couldSay(verb("飾る"), verb("歩く"), "花を", "歩きました", "。")).toBe(false);
  });

  it("does not say the word twice", () => {
    expect(couldSay(noun("趣味"), noun("踊り"), "私の", "踊り", "は踊りです。")).toBe(false);
  });

  it("tells the sorts within a category apart", () => {
    expect(sameSort("石", "森")).toBe(false);
    expect(sameSort("石", "葉")).toBe(true);
    expect(sameSort("会議", "社長")).toBe(false);
  });

  it("never puts もうすぐ before の, a day of the week or not", () => {
    expect(couldSay(noun("今度"), noun("もうすぐ"), "", "もうすぐ", "の日曜日は暇ですか。")).toBe(false);
  });
});

// review-25 (2026-12-22): wrong sentences that gave themselves away before they were heard.
describe("goesWith", () => {
  const content = ["校長先生に会いました。", "高校の先生です。", "注射で血を取ります。", "窓を閉めてください。", "窓を全部閉めました。"];
  const written = (piece: string) => content.some((s) => s.includes(piece));
  it("keeps a longer word whole", () => {
    expect(goesWith("大学生", "", "先生に会いました。", written)).toBe(false);
    expect(goesWith("校長", "", "先生に会いました。", written)).toBe(true);
    expect(goesWith("大学生", "", "に会いました。", written)).toBe(true);
  });
  it("keeps an object with a verb the content has it with", () => {
    expect(goesWith("具合", "注射で", "を取ります。", written)).toBe(false);
    expect(goesWith("壁", "", "を閉めました。", written)).toBe(false);
    expect(goesWith("窓", "", "を閉めました。", written)).toBe(true);
    expect(goesWith("壁", "", "を見ました。", written)).toBe(true);
  });
});

// review (2026-12-23): wrong before the sentence is heard.
describe("commonKnowledge", () => {
  it("knows what kind of thing something is", () => {
    expect(commonKnowledge("りんご", "", "は果物です。")).toBe(true);
    expect(commonKnowledge("みかん", "", "は果物ですか。")).toBe(true);
    expect(commonKnowledge("果物", "りんごは", "です。")).toBe(true);
    expect(commonKnowledge("果物", "いいえ、りんごは野菜じゃないです。", "です。")).toBe(true);
  });
  it("does not know what is pointed at, or what is said of a thing", () => {
    expect(commonKnowledge("果物", "これは", "です。")).toBe(false);
    expect(commonKnowledge("果物", "先生、これは", "ですか。")).toBe(false);
    expect(commonKnowledge("りんご", "", "は百円です。")).toBe(false);
    expect(commonKnowledge("パン", "", "をください。")).toBe(false);
  });
  it("knows the hours of the parts of a day", () => {
    expect(commonKnowledge("昼", "", "の電車は一時に出ます。")).toBe(true);
    expect(commonKnowledge("夜", "", "の電車は何時ですか。")).toBe(false);
    expect(commonKnowledge("火曜日", "", "の十時に来ます。")).toBe(false);
    expect(commonKnowledge("昼", "", "に一時間休みます。")).toBe(false);
  });
});
