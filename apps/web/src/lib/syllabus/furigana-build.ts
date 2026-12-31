/**
 * Makes src/lib/furigana-words.json from the content: reads every Japanese text the lessons can show with kuromoji
 * and the rules below (numbers, and the words kuromoji reads differently from how the lessons teach them), then
 * keeps the fewest words that read every one of those texts the same way. Node only.
 */
import type { IpadicFeatures, Tokenizer } from "kuromoji";
import { HAS_KANJI, rubyReader, alignRuby, type FuriganaWords, type RubyPiece } from "@/lib/furigana";
import { toTokens } from "./offline";

const hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const JAPANESE = /[ぁ-ゖァ-ヺー一-鿿々〜]+/g;

/** A sentence with Kappa's mistake in brackets (docs of ./content.ts: homework, translate, essay). */
const MISTAKE = /^([^[\]]*)\[([^[\]]+)\]([^[\]]*)$/;

/** Every run of Japanese with a kanji in it, in every string inside a value. A row with Kappa's mistake in brackets
 * gives the three sentences it stands for: as Kappa wrote it, put right, and wrongly put right. */
export function japaneseRuns(value: unknown, into = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    for (const run of value.match(JAPANESE) ?? []) if (HAS_KANJI.test(run)) into.add(run);
  } else if (Array.isArray(value)) {
    const k = value.findIndex((v) => typeof v === "string" && MISTAKE.test(v) && HAS_KANJI.test(v));
    const [fix, alt] = k < 0 ? [] : [value[k + 1], value[k + 2]];
    if (typeof fix === "string" && typeof alt === "string") {
      const [, before, wrong, after] = MISTAKE.exec(value[k])!;
      japaneseRuns([before + wrong + after, before + fix + after, before + alt + after, ...value.slice(k + 3)], into);
    } else for (const v of value) japaneseRuns(v, into);
  } else if (value && typeof value === "object") for (const v of Object.values(value)) japaneseRuns(v, into);
  return into;
}

// ── Numbers ──────────────────────────────────────────────────────────────────────────────────────────────────
const DIGITS: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const ONES = ["", "いち", "に", "さん", "よん", "ご", "ろく", "なな", "はち", "きゅう"];
const HUNDREDS = ["", "ひゃく", "にひゃく", "さんびゃく", "よんひゃく", "ごひゃく", "ろっぴゃく", "ななひゃく", "はっぴゃく", "きゅうひゃく"];
const THOUSANDS = ["", "せん", "にせん", "さんぜん", "よんせん", "ごせん", "ろくせん", "ななせん", "はっせん", "きゅうせん"];

function valueOf(kanji: string): number {
  let total = 0;
  let part = 0;
  let digit = 0;
  for (const c of kanji) {
    if (DIGITS[c]) digit = DIGITS[c];
    else if (c === "万" || c === "億") {
      total += (part + digit || 1) * (c === "万" ? 1e4 : 1e8);
      part = digit = 0;
    } else {
      part += (digit || 1) * { 十: 10, 百: 100, 千: 1000 }[c as "十" | "百" | "千"];
      digit = 0;
    }
  }
  return total + part + digit;
}
function readNumber(n: number): string {
  if (n >= 1e8) return `${readNumber(Math.floor(n / 1e8))}おく${readNumber(n % 1e8)}`;
  if (n >= 1e4) return `${readNumber(Math.floor(n / 1e4))}まん${readNumber(n % 1e4)}`;
  const tens = Math.floor((n % 100) / 10);
  return THOUSANDS[Math.floor(n / 1000)] + HUNDREDS[Math.floor((n % 1000) / 100)] + (tens ? `${tens > 1 ? ONES[tens] : ""}じゅう` : "") + ONES[n % 10];
}

/** Whether a number is written the way numbers are (十千 in a mistake is not). */
const inOrder = (kanji: string) => kanji.split(/[万億]/).every((p) => !/十.*[百千]|百.*千/.test(p));
/** A number as written: 万 alone is まん (万円), a mixed-up one part by part. */
function readNumeral(kanji: string): string {
  if (!inOrder(kanji)) return [...kanji].map((c) => readNumber(valueOf(c))).join("");
  const n = readNumber(valueOf(kanji));
  return /^[万億]/.test(kanji) ? n.replace(/^いち/, "") : n;
}

/** A number before a unit written in katakana, whose sound it takes too: 十キロ is じゅっキロ, 二十ページ にじゅっページ,
 * 六キロ ろっキロ, 百キロ ひゃっキロ (but 一キロ, 八キロ as they are). */
function readBefore(kanji: string, unit: string): string {
  const read = readNumeral(kanji);
  if (/十$/.test(kanji) && /^[カキクケコサシスセソタチツテトパピプペポ]/.test(unit)) return read.replace(/う$/, "っ");
  if (/[六百]$/.test(kanji) && /^[カキクケコ]/.test(unit)) return read.replace(/く$/, "っ");
  return read;
}

const DAYS: Record<number, string> = { 1: "ついたち", 2: "ふつか", 3: "みっか", 4: "よっか", 5: "いつか", 6: "むいか", 7: "なのか", 8: "ようか", 9: "ここのか", 10: "とおか", 14: "じゅうよっか", 17: "じゅうしちにち", 19: "じゅうくにち", 20: "はつか", 24: "にじゅうよっか", 27: "にじゅうしちにち", 29: "にじゅうくにち" };
const THINGS = ["", "ひと", "ふた", "みっ", "よっ", "いつ", "むっ", "なな", "やっ", "ここの"];
/** Counters whose sound changes the number before it: the counter after 1, 6, 8, 10 (っ), after 3 and 何, and else. */
const SHARP: Record<string, { after: number[]; small: string; three: string; else: string }> = {
  分: { after: [1, 6, 8, 10], small: "ぷん", three: "ぷん", else: "ふん" },
  本: { after: [1, 6, 8, 10], small: "ぽん", three: "ぼん", else: "ほん" },
  杯: { after: [1, 6, 8, 10], small: "ぱい", three: "ばい", else: "はい" },
  匹: { after: [1, 6, 8, 10], small: "ぴき", three: "びき", else: "ひき" },
  回: { after: [1, 6, 8, 10], small: "かい", three: "かい", else: "かい" },
  階: { after: [1, 6, 8, 10], small: "かい", three: "がい", else: "かい" },
  個: { after: [1, 6, 8, 10], small: "こ", three: "こ", else: "こ" },
  軒: { after: [1, 6, 8, 10], small: "けん", three: "げん", else: "けん" },
  歳: { after: [1, 8, 10], small: "さい", three: "さい", else: "さい" },
  冊: { after: [1, 8, 10], small: "さつ", three: "さつ", else: "さつ" },
  週間: { after: [1, 8, 10], small: "しゅうかん", three: "しゅうかん", else: "しゅうかん" },
  点: { after: [1, 8, 10], small: "てん", three: "てん", else: "てん" },
  頭: { after: [1, 8, 10], small: "とう", three: "とう", else: "とう" },
  か月: { after: [1, 6, 8, 10], small: "かげつ", three: "かげつ", else: "かげつ" },
};
const PLAIN: Record<string, string> = { 円: "えん", 枚: "まい", 番: "ばん", 度: "ど", 倍: "ばい", 台: "だい", 膳: "ぜん", 番目: "ばんめ", 億: "おく", 語: "ご" };
/** Counters read with し, よ, く … after 4, 7 and 9. */
const SOFT: Record<string, { say: string; four?: string; seven?: string; nine?: string }> = {
  月: { say: "がつ", four: "し", seven: "しち", nine: "く" },
  時: { say: "じ", four: "よ", seven: "しち", nine: "く" },
  時間: { say: "じかん", four: "よ", seven: "しち", nine: "く" },
  時半: { say: "じはん", four: "よ", seven: "しち", nine: "く" },
  人: { say: "にん", four: "よ", seven: "しち" },
  年: { say: "ねん", four: "よ" },
  年生: { say: "ねんせい", four: "よ" },
  円: { say: "えん", four: "よ" },
};
const COUNTERS = [...new Set([...Object.keys(SHARP), ...Object.keys(PLAIN), ...Object.keys(SOFT), "日", "つ"])].sort((a, b) => b.length - a.length);
const NUMBER = "[一二三四五六七八九十百千万億]+";
// (年生 is a school year; in 百年生きる the years end at 年)
const COUNTED = new RegExp(`(${NUMBER}|何)(${COUNTERS.map((c) => (c === "年生" ? "年生(?!き)" : c)).join("|")})`, "y");

/** Dates and small counts, so that one the content does not have yet is read right too. (十分 is left out: じゅうぶん
 * as often as じゅっぷん.) */
export function countedTexts(): string[] {
  const NUMBERS = [..."一二三四五六七八九十", ...[..."一二三四五六七八九"].map((n) => `十${n}`), "二十", ...[..."一二三四五六七八九"].map((n) => `二十${n}`), "三十", "三十一"];
  const dates = NUMBERS.slice(0, 12).flatMap((m) => NUMBERS.map((d) => `${m}月${d}日`));
  const counts = ["分", "本", "杯", "匹", "回", "階", "個", "歳", "冊", "枚", "点", "キロ"].flatMap((c) => NUMBERS.slice(0, 10).map((n) => n + c));
  // (and a tile shown on its own in a sentence it is not from: 空いて, not そらいて; 万人です, not まんひとです)
  return [...dates, ...counts, "空いて", "建てた", "万人です", "億人", "億人です", "出して", "出しましょうか", "出した", "出します", "分かります", "分かりました", "分かりません"].filter((t) => t !== "十分");
}

function readCounted(number: string, counter: string, before: string): string | null {
  if (number === "何") {
    if (counter === "つ" || counter === "日") return null;
    const sharp = SHARP[counter];
    return `なん${sharp ? sharp.three : (SOFT[counter]?.say ?? PLAIN[counter])}`;
  }
  if (!inOrder(number)) return readNumeral(number) + (SOFT[counter]?.say ?? SHARP[counter]?.else ?? PLAIN[counter] ?? counter);
  const n = valueOf(number);
  if (counter === "日") return n === 1 && !before.endsWith("月") ? "いちにち" : (DAYS[n] ?? `${readNumber(n)}にち`);
  if (counter === "つ") return n < 10 ? `${THINGS[n]}つ` : null;
  if (counter === "人" && n < 3) return ["", "ひとり", "ふたり"][n];
  const soft = SOFT[counter];
  const last = n % 10;
  const swap = soft && { 4: soft.four, 7: soft.seven, 9: soft.nine }[last as 4 | 7 | 9];
  if (soft) return (swap ? readNumber(n - last) + swap : readNumeral(number)) + soft.say;
  const sharp = SHARP[counter];
  if (!sharp) return readNumeral(number) + PLAIN[counter];
  const end = last || (n % 100 ? 10 : 100);
  const read = readNumber(n);
  if (sharp.after.includes(end)) return read.replace(/(?:ち|く|う)$/, "っ") + sharp.small;
  if (end === 100 && sharp.after.includes(6)) return /ひゃく$|びゃく$|ぴゃく$/.test(read) ? read.replace(/く$/, "っ") + sharp.small : read + (sharp.three === "ぷん" ? "ぷん" : sharp.three);
  return read + (last === 3 ? sharp.three : last === 4 && counter === "分" ? "ぷん" : sharp.else);
}

// ── Words read otherwise than kuromoji reads them ────────────────────────────────────────────────────────────
/** Phrases read as one, wherever they stand (tried in order, before the numbers and kuromoji). */
const PHRASES: [RegExp, string][] = [
  [/零時/y, "れいじ"],
  [/(?<![一-鿿々])生(?=き)|(?<=[一二三四五六七八九十百千何]年)生(?=き)/y, "い"], // 生きる, 百年生きる
  [/八百屋/y, "やおや"],
  [/四角い/y, "しかくい"],
  [/日本人/y, "にほんじん"],
  [/外国人/y, "がいこくじん"],
  [/昨夜/y, "ゆうべ"],
  [/明後日/y, "あさって"],
  [/行き先/y, "いきさき"],
  [/木綿/y, "もめん"],
  [/出口/y, "でぐち"],
  [/大勢/y, "おおぜい"],
  [/疑問詞/y, "ぎもんし"],
  [/二十歳/y, "はたち"],
  [/上手/y, "じょうず"],
  [/下手/y, "へた"],
  [/一日中/y, "いちにちじゅう"],
  [/何色/y, "なにいろ"],
  [/何語/y, "なにご"], // which language (なんご would be "how many words")
  // a month long (the lessons' word); the month is 十一月, 一月一日 …
  [/(?<!十)一月(?![一二三四五六七八九十])/y, "ひとつき"],
  // enough, not ten minutes: when it is an amount of something
  [/(?<=(?:はい|いいえ|時間は|水は|パンは|二つで|^))十分(?=あり|です|な|$)/y, "じゅうぶん"],
  // after 〜, the ending a word card names (〜人 is two words, じん and にん: no reading)
  [/(?<=〜)人/y, "人"],
  [/(?<=〜)君/y, "くん"],
  [/(?<=〜)方/y, "かた"],
  [/(?<=〜)月/y, "がつ"],
  [/(?<=〜)日/y, "にち"],
  [/(?<=〜)年/y, "ねん"],
  [/(?<=〜)時/y, "じ"],
  [/(?<=〜)分/y, "ふん"],
  [/(?<=〜)歳/y, "さい"],
  [/(?<=[ぱき])君/y, "くん"],
];
/** Words of one kanji (with its kana) that kuromoji takes for another word: how they are read, where they stand.
 * Only for a word with no other kanji in it: 後 in 午後 is the dictionary's. */
const WORDS: [RegExp, string][] = [
  [/零/y, "れい"],
  [/人/y, "ひと"],
  [/角/y, "かど"],
  [/辛/y, "から"],
  [/米/y, "こめ"],
  [/毛/y, "け"],
  [/怒/y, "おこ"],
  [/熱(?=[いくすか])/y, "あつ"],
  [/熱/y, "ねつ"],
  [/苦/y, "にが"],
  [/眠/y, "ねむ"],
  [/高(?=[すいくか])/y, "たか"],
  [/強/y, "つよ"],
  [/考/y, "かんが"],
  [/賑/y, "にぎ"],
  [/静/y, "しず"],
  [/曇/y, "くも"],
  [/休/y, "やす"],
  [/飲/y, "の"],
  [/出(?=[さしすせそ])/y, "だ"],
  [/出/y, "で"],
  [/夜/y, "よる"],
  [/外/y, "そと"],
  [/店/y, "みせ"],
  [/紙/y, "かみ"],
  [/魚/y, "さかな"],
  [/館/y, "かん"],
  [/語/y, "ご"],
  [/手(?=さん|です|$)(?<=運転手)/y, "しゅ"],
  [/君/y, "きみ"],
  // て形, 辞書形: a form of a verb
  [/(?<=^(?:て|た|ない)|辞書|意向|可能|使役|受け身|否定)形/y, "けい"],
  [/分(?=か[らりるれろっ])/y, "わ"],
  [/分/y, "ふん"],
  [/時(?<=[のたるい]時)/y, "とき"],
  [/時/y, "じ"],
  [/歳/y, "さい"],
  [/建(?=て(?:の|で|$))(?<=階建)/y, "だ"],
  [/建/y, "た"],
  // 開く, 空く: a festival is held (ひらく), a door opens (あく); a stomach empties (すく), a seat is free (あく)
  [/(?<=(?:祭り|会|パーティー|催し)を[^。、]*)開(?=[きくいけ])/y, "ひら"],
  [/開/y, "あ"],
  [/(?<=(?:部屋が|席は))空(?=[きくい])/y, "あ"],
  [/空(?=[きくい])/y, "す"],
  [/何(?=[がをもかに])/y, "なに"],
  [/何$/y, "なに"],
  [/何/y, "なん"],
  // 方: a person (あの方), a way (書き方), a side
  [/(?<=[あこそ]の)方/y, "かた"],
  [/(?<=(?:まじめ|親切|きれい|すてき|有名|元気|立派|静か)な)方(?=[がはをにとのもでです。、]|$)/y, "かた"],
  [/(?<=[いきぎしじちにびみりえけげせてねべめれぐ])方/y, "かた"],
  [/(?<=よみ|かた)方/y, "かた"],
  [/方/y, "ほう"],
  [/後(?=ろ)/y, "うし"],
  [/後/y, "あと"],
  [/来(?=なさ[いら])/y, "き"], // また来なさい (来ない is こない)
  [/来(?=[なよらさ])/y, "こ"],
  [/来(?=[るれ])/y, "く"],
  [/来(?=[たてまっ])/y, "き"],
  [/止(?=[まめ])/y, "と"],
  [/止(?=[みむん])/y, "や"],
  [/頼/y, "たの"],
  [/盗/y, "ぬす"],
  [/選/y, "えら"],
  [/運/y, "はこ"],
  [/過/y, "す"],
  [/弾/y, "ひ"],
  [/打/y, "う"],
  [/正/y, "ただ"],
  // rain falls (ふる), a passenger gets off (おりる)
  [/降(?=り(?:出|だ))/y, "ふ"],
  [/(?<=(?:雨|雪).*|やっぱり|やはり)降/y, "ふ"],
  [/降(?=りそう)/y, "ふ"], // 降る → 降りそう (the grammar note on そう: rain about to fall)
  [/間/y, "あいだ"],
  [/辺/y, "へん"],
  [/表/y, "おもて"],
  [/(?<=[一-鿿])品/y, "ひん"],
  [/品/y, "しな"],
  [/金/y, "かね"],
  // stems a mistake of Kappa's leaves without an ending the dictionary knows (泳きます)
  [/泳/y, "およ"],
  [/遊/y, "あそ"],
  [/履/y, "は"],
  [/押/y, "お"],
  [/吸/y, "す"],
  [/行(?=ん|いて)/y, "い"], // 行いて: Kappa's mistake for 行って (おこなう never takes いて)
  [/(?<!を)行(?=っ)/y, "い"], // このあいだ行った歯医者 (おこなった takes を: 祭りを行った)
  [/待(?=[っんたちつてと])/y, "ま"],
  [/洗(?=[るいうっ])/y, "あら"],
  [/脱(?=[っいぐぎ])/y, "ぬ"],
  [/並(?=[っばびぶべん])/y, "なら"],
  [/込(?=[っまみむん])/y, "こ"],
  [/切(?=[まっりる])/y, "き"],
  [/捨/y, "す"],
];

/** The kanji of a piece of a text, joined. */
const kanjiOf = (s: string) => s.replace(/[^一-鿿々]/g, "");

/** The reading a list of rules gives at a place of a text: [the word, its reading]. */
function ruleAt(rules: [RegExp, string][], text: string, at: number): [string, string] | null {
  for (const [re, reading] of rules) {
    re.lastIndex = at;
    const hit = re.exec(text);
    if (hit) return [hit[0], reading];
  }
  return null;
}

export type Unit = { from: number; text: string; reading: string };

/** The kanji words of a text and how they are read there. Throws when a word cannot be read. */
export function readUnits(tk: Tokenizer<IpadicFeatures>, text: string): Unit[] {
  const out: Unit[] = [];
  const taken = new Array<boolean>(text.length).fill(false);
  const take = (from: number, word: string, reading: string) => {
    out.push({ from, text: word, reading });
    taken.fill(true, from, from + word.length);
    return word.length;
  };
  const alone = new RegExp(NUMBER, "y");
  for (let i = 0; i < text.length; ) {
    const phrase = ruleAt(PHRASES, text, i);
    if (phrase) {
      i += take(i, ...phrase);
      continue;
    }
    COUNTED.lastIndex = alone.lastIndex = i;
    const m = COUNTED.exec(text);
    const counted = m && readCounted(m[1], m[2], text.slice(0, i));
    const number = alone.exec(text)?.[0];
    if (counted) i += take(i, m[0], counted);
    // (a word that begins with a number, 一緒, is the dictionary's)
    else if (number && !HAS_KANJI.test(text[i + number.length] ?? "")) i += take(i, number, readBefore(number, text.slice(i + number.length)));
    else i++;
  }
  /** A token by the rules for single words, else by the dictionary. */
  const word = (t: { surface: string; reading?: string }, from: number) => {
    if (!HAS_KANJI.test(t.surface)) return;
    const k = [...t.surface].findIndex((c) => HAS_KANJI.test(c));
    const rule = kanjiOf(t.surface).length === 1 ? ruleAt(WORDS, text, from + k) : null;
    if (rule) out.push({ from: from + k, text: rule[0], reading: rule[1] });
    else if (!t.reading || t.reading === "*") throw new Error(`「${text}」の「${t.surface}」が読めない`);
    // (日本 is taught as にほん)
    else out.push({ from, text: t.surface, reading: hira(t.reading).replace(/^にっぽん/, "にほん") });
  };
  // Tokens are cut from the whole text; one that a rule took part of is read again without that part.
  let at = 0;
  for (const t of toTokens(tk, text)) {
    const from = at;
    at += t.surface.length;
    const free = [...t.surface].map((_, k) => !taken[from + k]);
    if (free.every(Boolean)) {
      word(t, from);
      continue;
    }
    for (let k = 0; k < free.length; ) {
      if (!free[k]) {
        k++;
        continue;
      }
      let end = k;
      while (end < free.length && free[end]) end++;
      for (const x of toTokens(tk, t.surface.slice(k, end))) {
        word(x, from + k);
        k += x.surface.length;
      }
    }
  }
  return out.sort((a, b) => a.from - b.from);
}

/** Pieces → the reading of each kanji run, by place, to compare two readings of a text. */
function spots(pieces: readonly RubyPiece[]): Map<number, string> {
  const out = new Map<number, string>();
  let at = 0;
  for (const p of pieces) {
    if (p.ruby) out.set(at, `${p.text}|${p.ruby}`);
    else for (const [k, c] of [...p.text].entries()) if (HAS_KANJI.test(c)) out.set(at + k, c); // (without one: 〜人)
    at += p.text.length;
  }
  return out;
}

/** A text's units as pieces, kana between them included. */
export function piecesOf(text: string, units: readonly Unit[]): RubyPiece[] {
  const out: RubyPiece[] = [];
  let at = 0;
  for (const u of units) {
    if (u.from > at) out.push({ text: text.slice(at, u.from) });
    out.push(...alignRuby(u.text, u.reading));
    at = u.from + u.text.length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** Where a reader reads a text otherwise than its units, or null. */
export function firstMiss(text: string, units: readonly Unit[], read: (t: string) => RubyPiece[]): Unit | null {
  const got = spots(read(text));
  const want = spots(piecesOf(text, units));
  const at = [...want].find(([k, v]) => got.get(k) !== v)?.[0];
  return at === undefined ? null : units.find((u) => u.from <= at && at < u.from + u.text.length)!;
}

/** The words that read every text as its units say: each word by its commonest reading, and where a text reads it
 * otherwise, the word with as much around it as tells the two apart. */
export function makeWords(texts: ReadonlyMap<string, readonly Unit[]>): FuriganaWords {
  const counts = new Map<string, Map<string, number>>();
  for (const units of texts.values())
    for (const u of units) {
      const c = counts.get(u.text) ?? new Map<string, number>();
      c.set(u.reading, (c.get(u.reading) ?? 0) + 1);
      counts.set(u.text, c);
    }
  const words: FuriganaWords = {};
  // (a word shown on its own is read as it is there, however it is mostly read in sentences)
  for (const [word, c] of counts) words[word] = texts.get(word)?.find((u) => u.text === word)?.reading ?? [...c].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
  /** The key for a stretch of a text, cut at its units: "六月|一日" → "ろくがつ|ついたち". */
  const entry = (text: string, units: readonly Unit[], from: number, to: number): [string, string] | null => {
    const w: string[] = [];
    const r: string[] = [];
    let at = from;
    for (const u of units) {
      const end = u.from + u.text.length;
      if (end <= from || u.from >= to) continue;
      if (u.from < from || end > to) return null; // through a word
      if (u.from > at) {
        w.push(text.slice(at, u.from));
        r.push(text.slice(at, u.from));
      }
      w.push(u.text);
      r.push(u.reading);
      at = end;
    }
    if (at < to) {
      w.push(text.slice(at, to));
      r.push(text.slice(at, to));
    }
    return [w.join("|"), r.join("|")];
  };
  const all = [...texts];
  for (let round = 0; round < 40; round++) {
    const read = rubyReader(words);
    const missed = all.flatMap(([text, units]) => {
      const u = firstMiss(text, units, read);
      return u ? [{ text, units, u }] : [];
    });
    if (!missed.length) return Object.fromEntries(Object.entries(words).sort(([a], [b]) => (a < b ? -1 : 1)));
    const added = new Set<string>();
    for (const { text, units, u } of missed) {
      if ([...added].some((a) => text.includes(a))) continue;
      const end = u.from + u.text.length;
      const tries: [number, number][] = [];
      for (let from = u.from; from >= 0; from--) for (let to = end; to <= text.length; to++) tries.push([from, to]);
      tries.sort((a, b) => a[1] - a[0] - (b[1] - b[0]));
      for (const [from, to] of tries) {
        const piece = text.slice(from, to);
        const e = entry(text, units, from, to);
        if (!e || words[e[0]] === e[1]) continue;
        // Everywhere this stretch stands, it must be read the same.
        // (or it is a whole text: with nothing more around it, the longer ones get longer words)
        const same = piece === text || all.every(([t, us]) => {
          for (let i = t.indexOf(piece); i >= 0; i = t.indexOf(piece, i + 1)) {
            const x = entry(t, us, i, i + piece.length);
            if (!x || x[0] !== e[0] || x[1] !== e[1]) return false;
          }
          return true;
        });
        if (!same) continue;
        words[e[0]] = e[1];
        added.add(piece);
        break;
      }
    }
    if (!added.size) throw new Error(`読み分けられない：${missed.slice(0, 5).map((m) => `「${m.text}」の「${m.u.text}」（${m.u.reading}）`).join("、")}`);
  }
  throw new Error("読みの一覧が決まらない");
}
