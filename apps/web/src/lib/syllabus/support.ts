/**
 * The supporting words of a sentence (docs/教材の構成.md, 3.7; the user, 2026-12-27): a question has one main word, the
 * one it teaches or asks, and the others that make up its sentence come evenly from all that was learned before, so that
 * the same few are not used again and again. What everyday Japanese uses all the time is not counted, and a natural
 * sentence comes before an even one. Used to list the words the content should use more (scripts/support-words.ts). Pure.
 */
import type { BuiltSentence, BuiltWord } from "./content";

type Word = Pick<BuiltWord, "label" | "pos">;

/** Kinds of word that hold a sentence together or stand alone: never counted. */
const FRAME = /^(suffix|counter|count|number|pronoun|pre-noun|question word|expression|greeting|interjection|conjunction|particle)/;
/** Words of other kinds that everyday Japanese uses all the time, for every rank and place. Not 店, 村 or 友達: their
 * place could be taken by many others. */
const COMMON = new Set(
  (
    "ある いる する 行く 来る 帰る 見る 聞く 言う 話す 食べる 飲む 買う わかる なる できる " +
    "いい 良い 大きい 小さい 多い 好き 人 物 時間 今 今日 明日 昨日 とても そう 少し ちょっと たくさん もう また よく どう 一人 二人 一日"
  ).split(" "),
);

/** Whether a word may be used as often as it is natural to. */
export const isCommon = (w: Word) => FRAME.test(w.pos ?? "") || COMMON.has(w.label);

/** How often each word has been a supporting word, for each place since it was learned: the words with the lowest rate
 * are to be used next. `places`: in order, each with the words it teaches and its sentences. */
export function supportRates(places: readonly { words: readonly (Word & { code: string })[]; sentences: readonly Pick<BuiltSentence, "words">[] }[]): Map<string, { uses: number; places: number; rate: number }> {
  const learned = new Map<string, number>();
  const uses = new Map<string, number>();
  places.forEach((p, at) => {
    // (a place's own words are its main words)
    for (const s of p.sentences) for (const c of new Set(s.words)) if (learned.has(c)) uses.set(c, uses.get(c)! + 1);
    for (const w of p.words) {
      if (learned.has(w.code) || isCommon(w)) continue;
      learned.set(w.code, at);
      uses.set(w.code, 0);
    }
  });
  return new Map([...learned].map(([c, at]) => {
    const since = places.length - 1 - at;
    return [c, { uses: uses.get(c)!, places: since, rate: uses.get(c)! / Math.max(1, since) }];
  }));
}

/** How likely a sentence is to be taken for a student, by how often they met its supporting words beside the meetings to
 * aim for (1: as often as that): a word met twice as often as that comes, but seldom (the user, 2026-12-27). */
export const chance = (met: number) => 1 / (1 + met) ** 2;

/** How many sentences a main word should have, by how many words are learned before it (the user, 2026-12-27): the root,
 * for the words it can be put with grow with them, but not every one of them suits it. */
export const sentencesFor = (above: number) => Math.min(MOST_SENTENCES, Math.max(LEAST_SENTENCES, Math.round(Math.sqrt(above))));
const LEAST_SENTENCES = 5;
/** (30 first: from town 4 on a Chapter's first time through asks some 35 different sentences in all) */
const MOST_SENTENCES = 15;

const PERSON = "友達|先生|学生|生徒|[^、。]*さん|[^、。]*人|私|あなた|警官|医者|子供|[^、。]*の子|家族|両親|父|母|兄|姉|弟|妹|みんな";
const PLACE = "ここ|そこ|あそこ|トイレ|お手洗い|入口|出口|店|八百屋|駅|町|村|道|橋|角|交番|会社|公園|映画館|図書館|郵便局|レストラン|喫茶店|銀行|お寺|神社|病院|学校|大学|教室|ホテル|家|うち|アパート|部屋|台所|玄関|庭|上|(?<!以)下|中|外|前|後ろ|隣|横|近く|そば|右|左|向こう";
const PERSON_IS_PLACE = new RegExp(`(?:^|[、。])(?:[^、。]*の)?(?:${PERSON})[はも][^、。はもがを]*?(?:${PLACE})(?:です|でした|じゃないです|じゃなかったです)`);

/** Whether a sentence says that someone "is" a place (友達はトイレです): understood as an answer, but odd by itself (the
 * user, 2026-12-27). Where someone is, is said with 〜にいます; to ask 先生はどこですか is fine. */
export const personIsPlace = (ja: string) => PERSON_IS_PLACE.test(ja);

const SEVERAL = "(?:[二三四五六七八九]つ|(?:[二三四五六七八九]|[二三四五六七八九]?十[一二三四五六七八九]?|[2-9]|[1-9][0-9]+)(?:個|枚|本|杯|冊|匹|台|人)|ふたり|全部)";
const TOTAL_WITHOUT_DE = new RegExp(`${SEVERAL}、?(?:[一二三四五六七八九十百千万]+円|[0-9]+円|いくら)`);

/** Whether a sentence gives the price of several things together without で (りんごは三つ三百円です, for 三つで三百円です: the
 * user, 2026-12-28). The price of one, りんごは一つ百円です, is fine. */
export const totalWithoutDe = (ja: string) => TOTAL_WITHOUT_DE.test(ja);
