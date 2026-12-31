/**
 * What is easily mixed up with what: the wrong answers worth offering. Beside これ come それ and どれ, beside 右 comes 左,
 * beside 行きます come 来ます and 行きました, beside に comes で, so that a question is answered by knowing the word and not by
 * seeing that the others have nothing to do with it (the user, 2026-12-26). This file only says what is near: the
 * callers choose among the words and sentences the student has already learned, never others.
 */
const list = (s: string) => s.trim().split(/\s+/);

/**
 * Words mixed up with each other, a line for each set. Any two on one line must differ in what they mean, so that only
 * one is right where the other is asked, though the English of both may share a word ("this week", "next week"). Two
 * words that can both be right (晩・夜, そば・隣, でも・しかし) never stand on one line.
 */
const SETS = `
これ それ あれ どれ
ここ そこ あそこ どこ
この その あの どの
こちら そちら あちら どちら
こんな そんな あんな どんな
こう そう ああ どう
何 誰 いつ どこ どれ いくら いくつ
何 誰 いつ どこ どれ いくら どうして
上 下 中 外 前 後ろ 隣
上 下 中 外 前 後ろ 横
上 下 中 外 前 後ろ 近く
上 下 中 外 前 後ろ そば
前 後
表 裏
隅 真ん中
右 左
東 西 南 北
入口 出口
午前 午後
今日 明日 昨日 あさって おととい
今週 来週 先週 毎週
今月 来月 先月 毎月
今年 来年 去年 毎年 おととし
毎日 毎週 毎月 毎年
毎朝 毎晩
今朝 今晩 昨夜
今朝 今夜 昨夜
朝 昼 夜
朝 昼 晩
朝 昼 夕方
朝ご飯 昼ご飯 晩ご飯
月曜日 火曜日 水曜日 木曜日 金曜日 土曜日 日曜日
春 夏 秋 冬
時間 時計
一つ 二つ 三つ 四つ 五つ 六つ 七つ 八つ 九つ
一 二 三 四 五 六 七 八 九 十
百 千 万
兄 姉 弟 妹
お兄さん お姉さん
お父さん お母さん
おじいさん おばあさん おじさん おばさん
男 女
男の子 女の子
祖父 祖母
夫 妻
息子 娘
彼 彼女
女性 男性
先生 学生
先生 生徒
学校 大学
小学校 中学校 高校
赤 青 白 黒 黄色 緑 茶色
赤い 青い 白い 黒い 黄色い
切符 切手
コップ カップ
靴 靴下
本 木
目 耳 口 鼻
手 足
雨 雪 風
牛肉 豚肉 とり肉
お茶 紅茶 コーヒー 牛乳 水
川 池 海
電車 電話 電気
入学 卒業
入院 退院
輸出 輸入
予習 復習
暖房 冷房
はい いいえ
いってきます いってらっしゃい ただいま おかえりなさい
買う 売る
行く 来る 帰る
乗る 降りる
曲がる 渡る
渡る 渡す
着く 着る
着る 切る
着く 出る
入る 出る
入れる 出す
始まる 終わる
始める 終わる
起きる 寝る
起きる 起こす
働く 休む
食べる 飲む
読む 書く 聞く 話す
見る 見せる
教える 習う
覚える 忘れる
貸す 借りる 返す
あげる もらう くれる
着る 脱ぐ 履く
立つ 座る
歩く 走る 泳ぐ 飛ぶ
並ぶ 並べる
開ける 閉める 開く 閉まる
つける 消す 消える
押す 引く
持つ 待つ
取る 撮る
止まる 止める
上がる 下がる 上げる 下げる
増える 減る
落ちる 落とす
壊れる 壊す
割れる 割る
折れる 折る
直る 直す
治る 治す
決まる 決める
集まる 集める
変わる 変える
見つかる 見つける
続く 続ける
汚れる 汚す
倒れる 倒す
焼ける 焼く
沸く 沸かす
動く 動かす
届く 届ける
勝つ 負ける
笑う 泣く 怒る
拾う 捨てる
ある いる
高い 安い
高い 低い
大きい 小さい 多い
大きな 小さな
多い 少ない
長い 短い
新しい 古い
暑い 寒い 涼しい 暖かい
熱い 冷たい ぬるい
遠い 近い
広い 狭い
重い 軽い
厚い 薄い
太い 細い
難しい やさしい
楽しい つまらない
おもしろい つまらない
明るい 暗い
早い 遅い
いい 悪い
強い 弱い
甘い 辛い
おいしい まずい
うれしい 悲しい
静か 賑やか
静か うるさい
きれい 汚い
便利 不便
好き 嫌い
上手 下手
いつも 時々
よく 時々
とても 少し
とても あまり
たくさん 少し
もう まだ また
もっと いちばん
すぐに ゆっくり
全部 半分
でも そして
でも それから
`.trim().split("\n").map(list);

const CONTRASTS = new Map<string, Set<string>>();
for (const set of SETS)
  for (const w of set) {
    const others = CONTRASTS.get(w) ?? new Set<string>();
    for (const o of set) if (o !== w) others.add(o);
    CONTRASTS.set(w, others);
  }
/** Whether two words are mixed up with each other though they never mean the same. */
export const contrasts = (a: string, b: string) => CONTRASTS.get(a)?.has(b) ?? false;

/** この・その・あの・どの and the like: which of the four a word is. */
const POINTS: Record<string, "ko" | "so" | "a" | "do"> = Object.fromEntries(
  SETS.slice(0, 6).flatMap((set) => set.map((w, i) => [w, (["ko", "so", "a", "do"] as const)[i]])),
);
/** Whether a word is one of them: the first to be mixed up. */
export const points = (w: string) => w in POINTS;
const BROTHERS = [["兄", "弟"], ["姉", "妹"]];
/**
 * Whether the English of a sentence says that it is `right` and not `other` (two words that contrast). "What is that?"
 * is それ and あれ alike, "my brother" 兄 and 弟: the other one is no wrong answer there. When the sentence is heard, the
 * ear tells them apart, and this is not asked.
 */
export function toldApart(right: string, other: string, en: string): boolean {
  const [r, o] = [POINTS[right], POINTS[other]];
  if (r && o && r !== "do" && o !== "do") {
    if (r === "ko") return /\b(?:this|these|here)\b/i.test(en);
    if (o === "ko") return /\b(?:that|those|there)\b/i.test(en) && !/\b(?:this|these|here)\b/i.test(en);
    return r === "a" ? /over there/i.test(en) : /near you|by you|next to you/i.test(en);
  }
  if (BROTHERS.some((p) => p.includes(right) && p.includes(other))) return /\b(?:older|elder|big|younger|little)\b/i.test(en);
  // (何か選びましょう and どれか選びましょう: something)
  if ([right, other].sort().join() === ["何", "どれ"].sort().join()) return !/\b(?:some|any)/i.test(en);
  // (I'm coming: 行きます; he came home: 帰りました)
  if (right === "行く" && other === "来る") return /\b(?:go|goes|going|went|gone)\b/i.test(en) && !/\b(?:come|coming|came)\b/i.test(en);
  if (right === "来る" && (other === "行く" || other === "帰る")) return /\b(?:come|comes|coming|came)\b/i.test(en) && !/\b(?:back|home|return\w*)\b/i.test(en);
  if (right === "帰る" && other === "来る") return !/\b(?:come|comes|coming|came)\b/i.test(en);
  // (I drink tea: 紅茶 is tea too, unless the English says green tea; お茶 is no black tea)
  if (right === "お茶" && other === "紅茶") return /\bgreen tea\b/i.test(en);
  return true;
}

/** The particles mixed up with each one, those most often first. Pairs that can both be right (は・が, に・へ, と・や) are not here. */
const PARTICLES_NEAR: Record<string, string[]> = {
  は: ["を", "に", "の"],
  が: ["を", "に", "で"],
  を: ["に", "で", "が"],
  に: ["で", "を", "から"],
  へ: ["で", "を"],
  で: ["に", "を", "と"],
  と: ["の", "も", "に"],
  や: ["の", "も"],
  も: ["と", "を", "に"],
  の: ["と", "は", "で"],
  から: ["まで", "に"],
  まで: ["から", "で"],
};
/** How near particle `x` is to `right`: 2 for the first ones, 1 for the rest named, 0 for others. */
export const particleNear = (right: string, x: string) => {
  const at = (PARTICLES_NEAR[right] ?? []).indexOf(x);
  return at < 0 ? 0 : at < 2 ? 2 : 1;
};

/** The same pieces and words are compared over and over while a lesson is made: what each is, is worked out once. */
export function once<T>(work: (s: string) => T): (s: string) => T {
  const known = new Map<string, T>();
  return (s) => {
    if (known.has(s)) return known.get(s)!;
    if (known.size >= 10000) known.clear();
    const made = work(s);
    known.set(s, made);
    return made;
  };
}

const NUMBER = /^([一二三四五六七八九十百千零]+)(.*)$/;
/** Counters that are never right for each other's things (個 and つ are left out: both count many things). */
const COUNTERS = new Set(["枚", "本", "人", "冊", "匹", "台", "杯"]);
const CLOCK = new Set(["時", "時間", "分"]);
// (nothing but the number, or a counter: not 一緒・三緒, 一生懸命)
const COUNTER = /^(?:つ|時|時間|時半|分|円|個|枚|本|人|冊|匹|台|杯|階|回|歳|番|月|日|年|か月|週間|年間)?$/;
const numberOf = once((s) => {
  const x = NUMBER.exec(s);
  return x && COUNTER.test(x[2]) ? x : null;
});
/** 三時・四時, 三時・三時間, 二枚・二本: another number with the same counter, or the same number with another. */
function numbersNear(a: string, b: string): boolean {
  const x = numberOf(a);
  const y = x && numberOf(b);
  if (!x || !y) return false;
  if (x[2] === y[2]) return x[1] !== y[1];
  return x[1] === y[1] && [COUNTERS, CLOCK].some((c) => c.has(x[2]) && c.has(y[2]));
}

/** The end of a piece of a sentence that is not the word: 何です, 雨でした. */
const COPULA = /(?:です|でした)$/;
/** A piece as a word and its です, when it has one. */
export const bareOf = once((tile) => ({ bare: tile.replace(COPULA, "") || tile, end: COPULA.exec(tile)?.[0] ?? "" }));

/** Whether two pieces of sentences are a word and one mixed up with it, in the same form (何です・誰です, 三時・四時). */
export function piecesContrast(a: string, b: string): boolean {
  const x = bareOf(a);
  const y = bareOf(b);
  return x.end === y.end && x.bare !== y.bare && (contrasts(x.bare, y.bare) || numbersNear(x.bare, y.bare));
}

type Ending = "now" | "not" | "past" | "notPast" | "letUs";
const ENDINGS: [RegExp, Ending][] = [
  [/ませんでした$/, "notPast"],
  [/ました$/, "past"],
  [/ません$/, "not"],
  [/ましょう$/, "letUs"],
  [/ます$/, "now"],
  [/くなかったです$/, "notPast"],
  [/かったです$/, "past"],
  [/くないです$/, "not"],
  [/いです$/, "now"],
];
const endingOf = once((tile) => {
  const found = ENDINGS.find(([end]) => end.test(tile));
  const stem = found && tile.replace(found[0], "");
  // (an adjective's forms end in です, a verb's do not)
  return stem ? { stem, kind: found[1], verb: !tile.endsWith("です") } : null;
});
/** Verbs whose past says how things are now (わかりました "I understand", 疲れました "I'm tired"). */
const NOW_AS_PAST = /(?:わかり|分かり|疲れ|困り|すき|空き|渇き|乾き|なり|終わり|始まり|来|着き|晴れ|咲き|結婚し|違い|いただき|かしこまり|失礼し|しつれいし)$/;
/** English that speaks of the past. */
const PAST_EN =
  /\b(?:was|were|wasn't|weren't|did|didn't|had|went|came|ate|drank|bought|sold|saw|met|got|took|made|wrote|read|heard|said|told|gave|lost|found|left|ran|swam|sang|slept|woke|wore|put|cut|sat|stood|spoke|taught|learnt|sent|built|broke|fell|flew|rode|drove|knew|thought|brought|caught|began|felt|held|kept|paid|hit|let|won|forgot|grew|blew|\w{2,}ed)\b/i;
/**
 * Whether two pieces are the same verb or adjective in forms that the English tells apart: 行きます・行きました・行きません,
 * 高いです・高くないです. Not in a question with か between do and don't (行きませんか and 行きますか both invite).
 */
export function otherForm(tile: string, x: string, en: string | null, asks: boolean): boolean {
  const a = endingOf(tile);
  const b = a && endingOf(x);
  if (!a || !b || a.stem !== b.stem || a.verb !== b.verb || a.kind === b.kind) return false;
  if (en === null) return true;
  const kinds = [a.kind, b.kind];
  if (asks && a.verb && (kinds.includes("not") || kinds.includes("letUs"))) return false;
  // (let's not … / let's: never beside a form that could be taken for it)
  if (kinds.includes("letUs")) return a.kind === "letUs" ? /\blet's\b/i.test(en) : !/\b(?:let's|shall|will|'ll)\b/i.test(en);
  const past = (k: Ending) => k === "past" || k === "notPast";
  if (past(a.kind) === past(b.kind)) return true;
  if (NOW_AS_PAST.test(a.stem)) return false;
  return past(a.kind) === PAST_EN.test(en);
}

/** Whether two sentences of the same words say something that no one would take for the other: one asks, denies or tells of
 * the past. それは水です ("That is water") and 水はそれです ("The water is that one") do not. */
export const saysOtherwise = (a: string, b: string) =>
  [/\?/, /\b(?:not|no|never|\w+n't)\b/i, PAST_EN].some((x) => x.test(a) !== x.test(b));

/** Words that two translations of one Japanese sentence can have or lack, or say one for the other: its subject (見つけた is
 * "I found" and "we found"), "well", "the weather", "over" in "call over"; come back and come home; まっすぐですか is
 * "is it straight ahead" and "do I go straight ahead". */
const LEFT_OUT = new Set("the a an i we he she it they then well so do does please meal weather".split(" "));
const ALIKE_EN: Record<string, string> = { is: "be", are: "be", am: "be", become: "be", go: "be", were: "was", home: "back" };
const englishWords = (en: string) => {
  // (ね is "isn't it?" or nothing)
  const text = en.toLowerCase().replace(/[’]/g, "'").replace(/, (?:is|are|was|were|do|does|did|has|have|can|will)n't (?:it|they|he|she|you|we)\?/g, ".");
  const words = text
    .replace(/\bover\b(?! there)/g, "") // (but over there is not there: あそこ, そこ)
    .replace(/can't|cannot/g, "can not")
    .replace(/won't/g, "will not")
    .replace(/n't\b/g, " not")
    .replace(/'ll\b/g, " will")
    .replace(/\b(it|that|there|what|where|who|he|she|here|let)'s\b/g, "$1 is")
    .replace(/'(?:re|m)\b/g, " is")
    .match(/[a-z']+|\d[\d:,]*/g) ?? [];
  const out = new Set(words.filter((w) => !LEFT_OUT.has(w)).map((w) => ALIKE_EN[w] ?? (w.length > 3 ? w.replace(/s$/, "") : w)).filter(Boolean));
  if (/\?\s*$/.test(text)) out.add("?");
  return [...out].sort().join(" ");
};
const wordsOfEn = once(englishWords);
/** Whether two English sentences say so nearly the same that one Japanese sentence could mean either: never offered one
 * against the other as its meaning (review of #1089). */
export const sameEnglish = (a: string, b: string) => wordsOfEn(a) === wordsOfEn(b);

const KANJI = /[一-鿿]/g;
/** Whether two words are written with a kanji in common (切符・切手, 時間・時計). */
export const sharesKanji = (a: string, b: string) => (a.match(KANJI) ?? []).some((c) => b.includes(c));

type Word = { label: string; pos?: string; category?: string };
/** How easily two words are mixed up: 3 by their set, 2 of one kind (りんご・みかん), 1 with a kanji in common, a half when
 * they are at least the same part of speech. */
export const wordNear = (a: Word, b: Word) =>
  contrasts(a.label, b.label) || numbersNear(a.label, b.label) ? 3 : a.category && a.category === b.category ? 2 : sharesKanji(a.label, b.label) ? 1 : a.pos && a.pos === b.pos ? 0.5 : 0;

/** How near two readings look: おばさん・おばあさん, きって・きっぷ. */
export function readingNear(a: string, b: string): number {
  let same = 0;
  while (same < Math.min(a.length, b.length) && a[same] === b[same]) same++;
  let end = 0;
  while (end < Math.min(a.length, b.length) - same && a.at(-1 - end) === b.at(-1 - end)) end++;
  return (same + end) / Math.max(a.length, b.length) + (Math.abs(a.length - b.length) <= 1 ? 0.5 : 0);
}

const LETTERS = list(`さきち はほけま ぬめね ねわれ るろ いり こに あお めあ うつ しつ しも たに くへ らろ すむ なた よま
  シツ ソン ノソ クタケ ワウフ アマム コユヨ ロコ チテ ナメ スヌ ルレ セヤ カヤ ラフ ヒセ ニエ オホ ヘフ サセ リソ`).map((s) => new Set(s));
const unvoiced = (k: string) => k.normalize("NFD").replace(/[\u3099\u309a]/g, "");
/** Whether two kana are mixed up: they look alike (さ・き, シ・ツ), or differ by ゛ or ゜ alone (か・が). */
export const kanaNear = (a: string, b: string) =>
  a !== b && (LETTERS.some((s) => s.has(a) && s.has(b)) || unvoiced(a) === unvoiced(b));
/** The same for the romaji of letters: which of them stand for a letter mixed up with `k`. */
export const kanaNearBy = (k: { label: string }, letters: readonly { label: string; romaji: string }[]) => {
  const near = new Set(letters.filter((x) => kanaNear(k.label, x.label)).map((x) => x.romaji));
  return (romaji: string) => Number(near.has(romaji));
};
