/**
 * Words the dictionary (kuromoji) cuts in the wrong place, put right before anything is made of them: the tiles of
 * "build the sentence" and their readings, the words a sentence is counted for, and the syllabus check. Pure functions;
 * lib/syllabus/offline.ts toTokens runs every text through them.
 */
import type { Token } from "@/lib/levels/analyze";

const toKata = (s: string) => s.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/**
 * Words the lessons write in kana, which the dictionary knows only in kanji (大きいちゃ|わん, じゃ|まで, しつ|れい): they are
 * read as the kanji and written back. The same letters may also be parts of other words, which stay as they are:
 * それじゃ|まだ, それじゃ|まっすぐ, いとこ|や|友達 (but 近い|とこや), いただいた|いす, 高さ|来週.
 */
const IN_KANJI: [RegExp, string][] = [
  [/ちゃわん/g, "茶碗"],
  [/(?<!それ)じゃま(?=$|[。、？！をにのなでじもはがねよし]|だ(?:$|[。、とけかよねっ]))/g, "邪魔"],
  [/ねだん/g, "値段"],
  [/しつれい/g, "失礼"],
  [/(?<!(?:^|[^一-鿿々ぁ-ん]|[のはがをにもでとや])い)とこや/g, "床屋"],
  [/(?<!いた|く|い)だいたい/g, "大体"], // だいたいいます: read as だいた|いいます
  [/ワラシ/g, "太郎"], // (the name of a guest, which the dictionary cuts in two: read as another name)
  [/(?<![一-鿿々き])さ来(?=[週月年])/g, "再来"],
];

/** The text with those words in kanji, and where each stands in it. */
export function inKanji(text: string): { text: string; words: { at: number; kanji: string; kana: string }[] } {
  const found = IN_KANJI.flatMap(([re, kanji]) => [...text.matchAll(re)].map((m) => ({ from: m.index, kanji, kana: m[0] }))).sort((a, b) => a.from - b.from);
  const words: { at: number; kanji: string; kana: string }[] = [];
  let out = "";
  let from = 0;
  for (const f of found) {
    out += text.slice(from, f.from);
    words.push({ at: out.length, kanji: f.kanji, kana: f.kana });
    out += f.kanji;
    from = f.from + f.kana.length;
  }
  return { text: out + text.slice(from), words };
}

/** The tokens of that text, written as the lessons write them again; null when a word was not cut at its own edges. */
export function asWritten(tokens: Token[], words: { at: number; kanji: string; kana: string }[]): Token[] | null {
  const out: Token[] = [];
  let at = 0;
  let k = 0;
  for (const t of tokens) {
    const w = words[k];
    const end = at + t.surface.length;
    if (!w || end <= w.at) out.push(t);
    else if (w.at !== at || !t.surface.startsWith(w.kanji)) return null;
    else {
      const back = (s: string) => (s.startsWith(w.kanji) ? w.kana + s.slice(w.kanji.length) : s);
      out.push({ ...t, surface: back(t.surface), base: back(t.base), reading: /[一-鿿々]/.test(w.kana) ? t.reading : toKata(w.kana) + t.reading.slice(toKata(w.kana).length) });
      k++;
    }
    at = end;
  }
  return k === words.length ? out : null;
}

/** Nouns the dictionary takes for an ending when they come right after a word of time or an adverb (来週|村に, 九時ごろ|駅に,
 * 毎日|魚を), and how they are read when they are a word of their own. */
const NOUNS: Record<string, string> = { 町: "マチ", 村: "ムラ", 駅: "エキ", 店: "ミセ", 人: "ヒト", 紙: "カミ", 魚: "サカナ", 船: "フネ", 外: "ソト", 夜: "ヨル", 用: "ヨウ", 好き: "スキ" };
const standsBefore = (t: Token | undefined) => !!t && (t.pos === "副詞" || t.pos === "助詞" || t.pos1 === "副詞可能" || t.pos1 === "代名詞" || t.surface === "ごろ");

/** はつか and はたち are one word each, with a reading of their own: not に and とおか. */
const TWENTY: Record<string, [string, string]> = { 日: ["ハツカ", "副詞可能"], 歳: ["ハタチ", "一般"] };

export function mend(tokens: Token[]): Token[] {
  const out: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const prev = out.at(-1);
    const twenty = t.surface === "二" && tokens[i + 1]?.surface === "十" && prev?.pos1 !== "数" ? TWENTY[tokens[i + 2]?.surface ?? ""] : undefined;
    if (twenty) {
      const surface = `二十${tokens[i + 2].surface}`;
      out.push({ surface, base: surface, reading: twenty[0], pos: "名詞", pos1: twenty[1], cform: "*" });
      i += 2;
    } else if (t.surface === "一杯" && t.pos === "副詞") {
      // (お茶を一杯ください: one cup, a number and its counter as in 二杯. "Full" is written いっぱい in the sentences.)
      out.push({ surface: "一", base: "一", reading: "イチ", pos: "名詞", pos1: "数", cform: "*" }, { surface: "杯", base: "杯", reading: "ハイ", pos: "名詞", pos1: "接尾", cform: "*" });
    } else if (t.surface === "毎日") out.push({ ...t, pos1: "副詞可能" }); // (not the newspaper's name)
    // (客のじゃまをする, じゃまになる: the noun; じゃまな, じゃまです: the な-adjective)
    else if (t.surface === "じゃま" && ["を", "に", "の"].includes(tokens[i + 1]?.surface)) out.push({ ...t, pos1: "サ変接続" });
    else if (t.pos1 === "接尾" && t.surface in NOUNS && standsBefore(prev)) out.push({ ...t, reading: NOUNS[t.surface], pos1: "一般" });
    else out.push(t);
  }
  return out;
}
