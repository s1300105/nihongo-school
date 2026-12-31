import { describe, expect, it } from "vitest";
import { alignRuby, hideRuby, type RubyPiece, rubyOf, rubyReader, rubySlice, wordAt } from "./furigana";
import WORDS from "./furigana-words.json";
import { firstMiss } from "./syllabus/furigana-build";
import { FURIGANA_RANKS, furiganaTexts } from "./syllabus/furigana-texts";
import { loadPlaces } from "./syllabus/offline";

/** 食(た)べ物(もの) */
const write = (pieces: readonly RubyPiece[]) => pieces.map((p) => (p.ruby ? `${p.text}(${p.ruby})` : p.text)).join("");
const read = (text: string) => write(rubyOf(text));

describe("furigana", () => {
  it("stands over the kanji only", () => {
    expect(write(alignRuby("食べ物", "たべもの"))).toBe("食(た)べ物(もの)");
    expect(write(alignRuby("お金", "おかね"))).toBe("お金(かね)");
    expect(write(alignRuby("消しゴム", "けしゴム"))).toBe("消(け)しゴム");
    expect(write(alignRuby("今日", "きょう"))).toBe("今日(きょう)");
    expect(write(alignRuby("りんご", "りんご"))).toBe("りんご");
  });

  it("reads a word as the words around it say", () => {
    expect(read("六月一日に来ました。")).toBe("六月(ろくがつ)一日(ついたち)に来(き)ました。");
    expect(read("三月一日")).toBe("三月(さんがつ)一日(ついたち)");
    expect(read("三匹")).toBe("三匹(さんびき)");
    // The years end at 年 before 生きる; 年生 is a school year.
    expect(read("この木は百年生きています。")).toBe("この木(き)は百年(ひゃくねん)生(い)きています。");
    expect(read("ここで降りてください。")).toBe("ここで降(お)りてください。");
    expect(read("このあいだ行った歯医者は、親切でした。")).toBe("このあいだ行(い)った歯医者(はいしゃ)は、親切(しんせつ)でした。");
    expect(read("お祭りを行います。")).toBe("お祭(まつ)りを行(おこな)います。");
    expect(read("一年生です。")).toBe("一年生(いちねんせい)です。");
    // a festival or a meeting is held (ひらく) wherever it stands; a shop opens (あく); a person is かた, a side ほう
    // (docs/依頼/app/2026-12-26_reviewからapp_催しを開くと人を表す方の読み分け.md)
    expect(read("村の人は、お祭りを夏に開きます。")).toBe("村(むら)の人(ひと)は、お祭(まつ)りを夏(なつ)に開(ひら)きます。");
    expect(read("音楽の会を学校で開きました。")).toBe("音楽(おんがく)の会(かい)を学校(がっこう)で開(ひら)きました。");
    expect(read("御主人は、まじめな方ですね。")).toContain("方(かた)");
    expect(read("窓が開きました。")).toBe("窓(まど)が開(あ)きました。");
    expect(read("駅に行いてください。")).toBe("駅(えき)に行(い)いてください。");
    expect(read("verb stem + そう (降る → 降りそう)")).toBe("verb stem + そう (降(ふ)る → 降(ふ)りそう)");
    // a unit in katakana sharpens the number before it as a counter does
    expect(read("村から上まで十キロメートルです。")).toContain("十(じゅっ)キロメートル");
    expect(read("今日は二十ページから読みます。")).toContain("二十(にじゅっ)ページ");
    expect(read("六キロ")).toBe("六(ろっ)キロ");
    expect(read("一キロ、八キロ、二十メートル、百ページ")).toBe("一(いち)キロ、八(はち)キロ、二十(にじゅう)メートル、百(ひゃく)ページ");
    // a tile shown on its own
    expect(read("分かりました")).toBe("分(わ)かりました");
    expect(read("出した")).toBe("出(だ)した");
    expect(read("あの人は日本人です。")).toBe("あの人(ひと)は日本人(にほんじん)です。");
  });

  // (the tengu's また来なさい was shown as こなさい, 2026-12-29)
  it("reads 来なさい きなさい, and 来ない こない", () => {
    expect(read("もう一度復習して、また来なさい。")).toContain("来(き)なさい");
    expect(read("来ないでください。")).toBe("来(こ)ないでください。");
    expect(read("家を建てた")).toBe("家(いえ)を建(た)てた");
  });

  it("reads a piece of a sentence as the sentence does", () => {
    const text = "六月一日に来ました。";
    expect(write(rubySlice(text, 2, 4))).toBe("一日(ついたち)");
    expect(write(rubySlice(text, 5, 9))).toBe("来(き)ました");
    // A cut through a word: the rest of its reading, where its start is read the same.
    expect(write(rubySlice("日本人です", 2, 3))).toBe("人(じん)");
  });

  it("finds a word where it stands as a word, not inside another", () => {
    expect(wordAt("これは日本語の本です。", "本")).toBe(7);
    expect(wordAt("明日の天気が気になります。", "気")).toBe(6);
    expect(wordAt("電車です。", "車")).toBe(1);
    expect(wordAt("電車です。", "猫")).toBe(-1);
  });

  it("leaves off what is asked, and what has its reading beside it", () => {
    expect(write(hideRuby(rubyOf("水を飲みます。"), [[2, 4]]))).toBe("水(みず)を飲みます。");
    expect(read("一日（ついたち） is the first of the month")).toBe("一日（ついたち） is the first of the month");
    expect(read("as in 食べ物 (たべもの).")).toBe("as in 食べ物 (たべもの).");
    expect(read("水 — water")).toBe("水(みず) — water");
  });
});

describe("the readings of the content", () => {
  it("covers every kanji of every text, read right", async () => {
    const texts = await furiganaTexts();
    const reader = rubyReader(WORDS);
    const missed = [...texts].flatMap(([text, units]) => {
      const u = firstMiss(text, units, reader);
      return u ? [`「${text}」の「${u.text}」（${u.reading}）`] : [];
    });
    expect(missed, "apps/web で pnpm exec tsx scripts/furigana.ts を実行し、furigana-words.json も一緒にコミットする").toEqual([]);
  }, 60_000);

  it("reads the words of the syllabus as the syllabus does", () => {
    // Words with two readings, of which the list of readings can show only one when they stand alone (the lessons
    // give theirs: `readings` of an exercise).
    const TWO = ["一日", "開く", "方"];
    const plain = (t: string) => t.replace(/[〜～]/g, "").replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
    const wrong = FURIGANA_RANKS.flatMap((rank) => loadPlaces(rank).places.flatMap((p) => p.items))
      .filter((i) => i.reading && /[一-鿿]/.test(i.label) && !i.label.includes("〜") && !TWO.includes(i.label))
      .filter((i) => !i.reading!.split(/[・、/]/).some((r) => plain(rubyOf(i.label).map((p) => p.ruby ?? p.text).join("")) === plain(r)))
      .map((i) => `${i.label}：${i.reading}、${read(i.label)}`);
    expect(wrong).toEqual([]);
  });
});
