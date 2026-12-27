/**
 * Typing Japanese without a Japanese keyboard: romaji turns into hiragana as it is typed (ringo → りんご), and
 * answers are compared by sound, so katakana, hiragana and a long-vowel mark all count (コーヒー = こおひい).
 */
import { rubyOf } from "@/lib/furigana";
import { respelled } from "./respell";

const TABLE: Record<string, string> = {
  a: "あ", i: "い", u: "う", e: "え", o: "お",
  ka: "か", ki: "き", ku: "く", ke: "け", ko: "こ", ga: "が", gi: "ぎ", gu: "ぐ", ge: "げ", go: "ご",
  sa: "さ", si: "し", shi: "し", su: "す", se: "せ", so: "そ", za: "ざ", zi: "じ", ji: "じ", zu: "ず", ze: "ぜ", zo: "ぞ",
  ta: "た", ti: "ち", chi: "ち", tu: "つ", tsu: "つ", te: "て", to: "と", da: "だ", di: "ぢ", du: "づ", de: "で", do: "ど",
  na: "な", ni: "に", nu: "ぬ", ne: "ね", no: "の",
  ha: "は", hi: "ひ", hu: "ふ", fu: "ふ", he: "へ", ho: "ほ", ba: "ば", bi: "び", bu: "ぶ", be: "べ", bo: "ぼ", pa: "ぱ", pi: "ぴ", pu: "ぷ", pe: "ぺ", po: "ぽ",
  ma: "ま", mi: "み", mu: "む", me: "め", mo: "も", ya: "や", yu: "ゆ", yo: "よ",
  ra: "ら", ri: "り", ru: "る", re: "れ", ro: "ろ", la: "ら", li: "り", lu: "る", le: "れ", lo: "ろ",
  wa: "わ", wi: "うぃ", we: "うぇ", wo: "を", nn: "ん", "n'": "ん", va: "ゔぁ", vi: "ゔぃ", vu: "ゔ", ve: "ゔぇ", vo: "ゔぉ",
  fa: "ふぁ", fi: "ふぃ", fe: "ふぇ", fo: "ふぉ", thi: "てぃ", dhi: "でぃ", che: "ちぇ", she: "しぇ", je: "じぇ",
  xa: "ぁ", xi: "ぃ", xu: "ぅ", xe: "ぇ", xo: "ぉ", xya: "ゃ", xyu: "ゅ", xyo: "ょ", xtu: "っ", xtsu: "っ", ltu: "っ",
  "-": "ー",
};
// きゃ, しゃ, ちゃ… from the consonant + y + vowel.
const YOON: Record<string, string> = { ky: "き", gy: "ぎ", sy: "し", zy: "じ", ty: "ち", dy: "ぢ", ny: "に", hy: "ひ", by: "び", py: "ぴ", my: "み", ry: "り" };
const SMALL: Record<string, string> = { a: "ゃ", u: "ゅ", o: "ょ" };
for (const [c, k] of Object.entries(YOON)) for (const [v, s] of Object.entries(SMALL)) TABLE[c + v] = k + s;
for (const [c, k] of Object.entries({ sh: "し", ch: "ち", j: "じ" })) for (const [v, s] of Object.entries(SMALL)) TABLE[c + v] = k + s;

const CONSONANT = /^[bcdfghjklmpqrstvwxyz]$/;

/**
 * Turns the romaji in `s` into hiragana and leaves kana and everything else as it is. A trailing piece that may
 * still grow (a lone consonant, or n that might become な) stays in romaji, unless `final`.
 */
export function toKana(s: string, final = false): string {
  const src = s.toLowerCase();
  let out = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (!/[a-z'-]/.test(c)) {
      out += s[i];
      i++;
      continue;
    }
    // Double consonant → っ (kk, tt, tch…), but nn is ん.
    if (CONSONANT.test(c) && c !== "n" && src[i + 1] === c) {
      out += "っ";
      i++;
      continue;
    }
    if (c === "t" && src.startsWith("tch", i)) {
      out += "っ";
      i++;
      continue;
    }
    // nn: ん, and before a vowel the second n starts the next syllable (konnichiha → こんにちは).
    if (c === "n" && src[i + 1] === "n") {
      out += "ん";
      i += /[aeiouy]/.test(src[i + 2] ?? "") ? 1 : 2;
      continue;
    }
    let hit = "";
    for (const len of [4, 3, 2, 1]) {
      const piece = src.slice(i, i + len);
      if (piece.length === len && TABLE[piece]) {
        hit = piece;
        break;
      }
    }
    if (c === "n" && hit !== "nn" && hit !== "n'") {
      const next = src[i + 1];
      // n before a consonant (not y) is ん; at the end it waits, unless final.
      if (next === undefined) {
        out += final ? "ん" : "n";
        i++;
        continue;
      }
      if (!/[aeiouy']/.test(next) && next !== "n") {
        out += "ん";
        i++;
        continue;
      }
    }
    if (hit) {
      out += TABLE[hit];
      i += hit.length;
      continue;
    }
    // Not a whole syllable yet: keep the rest as typed if it could still become one, else drop the letter.
    const rest = src.slice(i);
    if (!final && rest.length <= 3 && Object.keys(TABLE).some((k) => k.startsWith(rest))) {
      out += s.slice(i);
      break;
    }
    out += s[i];
    i++;
  }
  return out;
}

const VOWEL_OF: Record<string, string> = {};
for (const [vowel, row] of Object.entries({
  あ: "あかさたなはまやらわがざだばぱぁゃ",
  い: "いきしちにひみりぎじぢびぴぃ",
  う: "うくすつぬふむゆるぐずづぶぷぅゅゔ",
  え: "えけせてねへめれげぜでべぺぇ",
  お: "おこそとのほもよろをごぞどぼぽぉょ",
})) {
  for (const ch of row) VOWEL_OF[ch] = vowel;
}

/** By sound: hiragana, no spaces or punctuation, a long-vowel mark spelt as its vowel. */
export function bySound(s: string): string {
  const hira = toKana(s, true)
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[\s　。、，,．.！!？?「」『』…・'-]/g, "");
  let out = "";
  for (const ch of hira) out += ch === "ー" && out ? (VOWEL_OF[out[out.length - 1]] ?? "") : ch;
  return out;
}

/** A typed answer is right if it sounds like one of the answers, or is written exactly like one. */
export function typedIsRight(typed: string, answers: readonly string[]): boolean {
  const t = typed.trim();
  if (!t) return false;
  const said = bySound(t);
  return answers.some((a) => a.replace(/\s/g, "") === t.replace(/\s/g, "") || (said !== "" && bySound(a) === said));
}

/** How close two strings are (0–1), by edit distance. */
export function closeness(a: string, b: string) {
  if (!a || !b) return 0;
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return 1 - d[b.length] / Math.max(a.length, b.length);
}
/** Said well enough: what was heard is close to one of the ways to write it (by sound where it can be). */
// Some room on purpose: recognition of learners' Japanese is rough, and kanji, kana and digits come back mixed.
// Close enough is about 7 sounds in 10 right and the end reached (it was half, and half a sentence passed while the
// student was still speaking: the user, 2026-12-26), or the answer heard inside a longer phrase.
export const SAY_CLOSE = 0.7;
/** Where in the answer (both by sound) what was heard stops, and whether that is short of its end: two kana or a kanji
 * left are something not said, one kana may be only not heard (です as で). */
export function unsaidEnd(heard: string, answer: string): { at: number; cut: boolean } {
  let row = Array.from({ length: answer.length + 1 }, (_, j) => j); // edits from what is heard so far to each start of the answer
  for (let i = 1; i <= heard.length; i++) {
    const next = [i];
    for (let j = 1; j <= answer.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (heard[i - 1] === answer[j - 1] ? 0 : 1));
    row = next;
  }
  const at = row.lastIndexOf(Math.min(...row));
  const rest = answer.slice(at);
  return { at, cut: rest.length >= 2 || /[\u4e00-\u9fff\d]/.test(rest) };
}
export const saidRight = (heard: readonly string[], answers: readonly string[], enough = SAY_CLOSE) =>
  heard.some((h) =>
    answers.some((a) => {
      const x = bySound(h);
      const y = bySound(a);
      return (closeness(x, y) >= enough && !unsaidEnd(x, y).cut) || ((y.length >= 2 || /[\u4e00-\u9fff]/.test(y)) && x.includes(y));
    }),
  );

/**
 * Said a line of a call or a meeting (docs/依頼/app/2026-12-21_reviewからapp_N4の電話と出会いの誤答が発話で通る件.md).
 * `heard` is the recognizer's candidates, best first. Lenient like saidRight, but a wrong answer of the line said
 * does not pass because it shares a long ending with the answer (はい、もう行きません。しつれいします。):
 *  1. a candidate that is one of the answers (or its reading), by sound, passes;
 *  2. if the best candidate is one of the wrong answers (or its reading), it is wrong;
 *  3. a candidate that is a wrong answer, or closer to one than to every answer, is set aside, and so is one with a
 *     number no answer has (三枚 for 二枚); the rest are judged by saidRight, against the answers they leave no part
 *     out of (はい、あります。 for はい、二枚あります。), and whose numbers (each with its own thing: りんごを六つ、みかんを八つ) and greetings they have (holds): はい、切符はあります。
 *     is as long as the answer and says no number.
 * Numbers heard as digits are read both ways (withNumbersRead), and each step also compares the line and what was
 * heard with their counted numbers written as digits (numbersAsDigits), so 6つ is 六つ and 8つ is not
 * (docs/依頼/app/2026-12-21_reviewからapp_電話と出会いで数字に変わると採点がずれる件.md).
 * What was heard is judged once more with the words of the same sound written as the answers write them (respell.ts).
 */
export function saidLine(heard: readonly string[], answers: readonly string[], wrong: readonly string[], needs: readonly (readonly [string, string])[] = []): boolean {
  if (saidLineAs(heard, answers, wrong, needs)) return true;
  const again = respelled(heard, answers, wrong);
  return !!again && saidLineAs(again, answers, wrong, needs);
}
function saidLineAs(heard: readonly string[], answers: readonly string[], wrong: readonly string[], needs: readonly (readonly [string, string])[]): boolean {
  const right = answers.map(bySound);
  const inReading = readingsIn(right);
  const wrongReading = readingsIn(wrong.map(bySound));
  const said = heard.map((h) => {
    const as = [...new Set([h, inKana(h)])].flatMap(withNumbersRead).map(bySound);
    return [...new Set([...as, ...as.flatMap((x) => inReading(x) ?? [])])];
  });
  const soundsAnother = anotherInKana(right);
  const off = wrong.map(bySound);
  // the same, with counted numbers as digits: compared only with each other
  const asDigits = (x: string) => bySound(numbersAsDigits(x));
  const saidD = heard.map(asDigits);
  const rightD = answers.map(asDigits);
  const offD = wrong.map(asDigits);
  const best = (h: string, xs: string[]) => Math.max(0, ...xs.map((x) => closeness(h, x)));
  const isOff = (i: number) => {
    const d = saidD[i];
    // the same things with the same numbers, said in another order: as close as the answer in its own order is
    const again = off.some((x) => said[i].includes(x)) || offD.includes(d) ? null : reordered(d, rightD, counters);
    if (again) return best(again, offD) > best(again, rightD);
    // (all in kana when it can be: 川の村からきました is as near 行きました as 来ました while some of it is in kanji)
    const read = said[i].filter((h) => !KANJI_IN.test(h));
    return said[i].some((h) => off.includes(wrongReading(h) ?? h)) || (read.length ? read : said[i]).some((h) => off.includes(h) || best(h, off) > best(h, right)) || offD.includes(d) || best(d, offD) > best(d, rightD);
  };
  if (said.some((g) => g.some((h) => right.includes(h))) || saidD.some((d) => rightD.includes(d))) return true;
  if (said[0]?.some((h) => off.includes(h)) || (saidD.length > 0 && offD.includes(saidD[0]))) return false;
  const counts = new Set(answers.flatMap(countsIn));
  const counters = Object.keys(COUNTER_READ).filter((c) => answers.some((a) => new RegExp(`\\d${c}`).test(numbersAsDigits(a))));
  const readable = new Map(counters.map((c) => [c, new Set(answers.flatMap((a) => countsRead(asDigits(a), c)).flatMap((n) => n.numbers))]));
  const miscounts = (h: string) =>
    (counts.size > 0 && countsIn(h).some((n) => !counts.has(n))) ||
    counters.some((c) => countsRead(asDigits(h), c).some((said) => !said.numbers.some((n) => readable.get(c)!.has(n))));
  const dated = counters.includes("月") && counters.includes("日") && rightD.every(monthFirst);
  const phones = new Set(answers.map(phoneOf).filter((n) => n));
  const phone = phones.size === 1 && answers.every((a) => phoneOf(a) || !/[一-鿿\d]/.test(a)) ? [...phones][0] : "";
  // what a wrong answer says instead of the answer closest to it (飲み for 持ち of お茶を持ちましょうか): heard without the
  // answer's word, it is the wrong answer's meaning however close the rest is
  const slips = off.flatMap((w) => {
    const r = right.reduce((a, b) => (closeness(w, b) > closeness(w, a) ? b : a), right[0] ?? "");
    let p = 0;
    while (p < w.length && p < r.length && w[p] === r[p]) p++;
    let q = 0;
    while (q < w.length - p && q < r.length - p && w[w.length - 1 - q] === r[r.length - 1 - q]) q++;
    const [dw, dr] = [w.slice(p, w.length - q), r.slice(p, r.length - q)];
    return dw.length >= 2 && dr.length >= 1 ? [[dw, dr] as const] : [];
  });
  const slipped = (x: string) => slips.some(([dw, dr]) => x.includes(dw) && !x.includes(dr));
  const greetings = GREETINGS.filter((g) => right.every((a) => a.includes(g)));
  // one of the ways to end a call, when every answer ends it (しつれいします or さようなら)
  const closes = right.every((a) => CLOSINGS.some((g) => a.includes(g)));
  const holds = (h: string, a: string) =>
    counters.every((c) => countsRead(asDigits(a), c).every((n) => saysCount(asDigits(h), c, n.numbers)) && countsMatch(asDigits(h), asDigits(a), c)) && greetings.every((g) => greets(bySound(h), g));
  // (the same words in kana in a lower candidate, はいかっぱさんもきます under はい、かっぱさんも来ます, are no less another word)
  const anotherWord = said.filter((s) => changesAWord(s[0], right)).map((s) => readOf(s[0]));
  return heard.some((h, i) => {
    if (isOff(i) || miscounts(h) || saysAnother(said[i][0], right) || said[i].some((x) => soundsAnother(x)) || anotherWord.includes(readOf(said[i][0])) || asksAnother(said[i], right) || (dated && !monthFirst(asDigits(h))) || (phone && !saysPhone(bySound(h), phone)) || counters.some((c) => denies(asDigits(h), answers.map(asDigits), c))) return false;
    if (closes && !said[i].some((x) => CLOSINGS.some((g) => greets(x, g)))) return false;
    if (!needs.every(([form, reading]) => said[i].some((x) => heardIn(x, bySound(form)) || heardIn(x, bySound(reading))))) return false;
    const whole = answers.filter((a) => holds(h, a));
    // (also with its numbers as digits, 074 for ゼロ、七、四, and with the things counted in the answer's order)
    const again = reordered(saidD[i], rightD, counters);
    const near = (x: string, a: string) => saidRight([x], [a], phone ? 0.5 : SAY_CLOSE) || // (its digits are checked one by one above)
      [saidD[i], ...(again ? [again] : [])].some((d) => saidRight([d], [asDigits(a)]));
    // (お願いします asks for a thing as ください does)
    const close = (x: string, a: string) => near(x, a) || (ASKING.test(x) && ASKING.test(bySound(a)) && near(x.replace(ASKING, "ください"), bySound(a).replace(ASKING, "ください")));
    return said[i].some((x) => !slipped(x) && whole.some((a) => !leavesOut(x, a) && agrees(x, bySound(a)) && close(x, a)));
  });
}

/**
 * Whether what was heard means what an answer means, as far as can be told by sound: it says no more and no fewer
 * nots (見えません for 見えます, 撮りたくない for 撮りたい), and does not swap a word of the answer for its opposite (上 for 下,
 * 嫌い for 好き, 出口 for 入口) (docs/依頼/app/2026-12-26_reviewからapp_会話で反対の意味も通る採点.md).
 */
const NOT = /ません|な(?:い|かっ|くて|くちゃ|ければ)/g;
const nots = (s: string) => s.match(NOT)?.length ?? 0;
// each word with its spellings, so that an answer's reading has them too (kana only where they are not a piece of
// common words: した is in ました, so only したで)
const OPPOSITES: [string[], string[]][] = [
  [["上手", "じょうず"], ["下手", "へた"]], [["上", "うえ"], ["下", "したで"]], [["右"], ["左"]], [["前"], ["後ろ"]], [["入口", "入り口", "いりぐち"], ["出口", "でぐち"]], [["好き", "すき"], ["嫌い", "きらい"]],
  [["開け", "あけ"], ["閉め", "しめ"]], [["開い"], ["閉まっ"]], [["明る", "あかる"], ["暗", "くら"]], [["大き", "おおき"], ["小さ", "ちいさ"]],
  [["多"], ["少な", "すくな"]], [["暑", "あつ"], ["寒", "さむ"]], [["熱"], ["冷", "つめた"]], [["新し", "あたらし"], ["古"]],
  [["長い", "長く", "ながい", "ながく"], ["短", "みじか"]], [["近", "ちか"], ["遠"]], [["広", "ひろ"], ["狭", "せま"]], [["重"], ["軽"]], [["強"], ["弱"]],
  [["高い", "高く"], ["低", "ひく"]], [["高い", "高く"], ["安い", "安く"]], [["早", "速", "はや"], ["遅", "おそ"]], [["始", "はじま", "はじめ"], ["終", "おわ"]],
  [["起き", "おき"], ["寝"]], [["行き", "行く", "いきます"], ["帰り", "帰る", "かえり", "かえる"]], [["勝"], ["負け"]],
  // asking for a thing and giving it (小さいみかんを二つあげます where the line asks for them)
  [["ください", "おねがいします", "ちょうだい"], ["あげます", "あげる", "あげよう"]],
];
const swaps = (heard: string, answer: string) =>
  OPPOSITES.some(([a, b]) =>
    [[a, b], [b, a]].some(([x, y]) => x.some((w) => heard.includes(w)) && !y.some((w) => heard.includes(w)) && y.some((w) => answer.includes(w)) && !x.some((w) => answer.includes(w))),
  );
const KANJI_IN = /[\u4e00-\u9fff]/;
/** Reads what was heard as the answers do: speech recognition writes a word now in kanji, now in kana (川の村からきました, 大きな
 * 鳥の話でした), and only all in kana are they alike. Null when it has a kanji that no answer has. (All by sound.) */
function readingsIn(answers: readonly string[]): (heard: string) => string | null {
  const kana = answers.filter((a) => !KANJI_IN.test(a));
  const readings = new Map<string, string>();
  for (const a of answers) {
    const words = a.match(/[\u4e00-\u9fff々]+/g);
    if (!words) continue;
    const shape = new RegExp(`^${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[\u4e00-\u9fff々]+/g, "(.+?)")}$`);
    const found = kana.map((k) => shape.exec(k)).find((m) => m);
    if (found) words.forEach((w, i) => readings.has(w) || readings.set(w, found[i + 1]));
  }
  return (heard) => {
    if (!KANJI_IN.test(heard)) return null;
    const out = heard.replace(/[\u4e00-\u9fff々]+/g, (w) => readings.get(w) ?? w);
    return KANJI_IN.test(out) ? null : out;
  };
}

/** Words of which a line names one (明日, 白, おじいさん, 村), each with its spellings: another of the same kind in its place is
 * another meaning, however alike the rest is (docs/依頼/app/2026-12-27_reviewからapp_会話で指定と違う答えが通る8件.md,
 * 2026-12-27_contentからapp_別解を足した会話で意味の違う答えが通る6件.md). In kana only where it is not a piece of common words (しろ is in おもしろい). */
const who = (name: string) => new RegExp(`(?:${name})さん(?=[がはもにとをかの])`); // (not when spoken to: はい、たぬきさん)
const KINDS: RegExp[][] = [
  [/今日|(?<!とう)きょう(?!しつ|だい|と|かい)/, /明日|あした/, /(?<!一)昨日|きのう(?!え)/, /明後日|あさって/, /一昨日|おととい/],
  [/今週|こんしゅう/, /(?<!再)来週|(?<!さ)らいしゅう/, /先週|せんしゅう/, /毎週|まいしゅう/],
  [/今月|こんげつ/, /(?<!再)来月|(?<!さ)らいげつ/, /先月|せんげつ/, /毎月|まいつき/],
  [/今年|ことし/, /(?<!再)来年|(?<!さ)らいねん/, /去年|きょねん/, /毎年|まいとし/],
  [/月曜|げつよう/, /火曜|かよう(?=び)/, /水曜|すいよう/, /木曜|もくよう/, /金曜|きんよう/, /土曜|どよう/, /日曜|にちよう/],
  [/午前|ごぜん/, /午後|ごご/],
  [/春/, /夏/, /秋/, /冬/],
  [/赤(?!ちゃん)/, /(?<!面)白/, /黒/, /青/, /黄色|きいろ/, /緑|みどり/, /茶色|ちゃいろ/],
  [/おじいさん|お爺さん|お祖父さん/, /おばあさん|お婆さん|お祖母さん/, /おじさん/, /おばさん/, /お父さん|おとうさん/, /お母さん|おかあさん/, /お兄さん|おにいさん/, /お姉さん|おねえさん/],
  [/弟|おとうと/, /妹|いもうと/],
  [/男/, /女/],
  [/村|むら/, /町|まち(?![がまた])/],
  [/山/, /川/, /海/, /島/],
  [/店/, /駅/, /学校/, /病院/, /神社/, /港/, /交番/, /会場/],
  [/猫(?!又)/, /犬/, /鳥/, /(?<!人)魚/, /虫/],
  [/入院/, /退院/],
  [/甘/, /辛/, /酸っぱ|すっぱ/, /苦[いくか]/],
  [/晴れ/, /曇り|くもり/, /雪/, /雨(?=です|だ|でし)/],
  ["かっぱ|河童", "たぬき|狸", "きつね|狐", "てんぐ|天狗", "ちょうちん|提灯", "いったん|一反", "からかさ|唐傘", "ざしきわらし|座敷わらし", "あまびえ", "にんぎょ|人魚", "おに|鬼", "ねこまた|猫又", "ばく|獏"].map(who),
  [/最初|さいしょ|初め(?!て|まして)|はじめに/, /最後|さいご/],
  [/[良よ]くな/, /[悪わる]くな/],
  [/撮[りるっ]/, /見(?!え|つ|せ)/],
  [/島を(?:出|しゅっ)|出発/, /島[にへ](?:来|き|戻|もど|帰|かえ)/],
  [/表/, /裏/],
  [/東/, /西/, /南/, /北/],
  [/丸[いくか]|まる[いくか]/, /四角|しかく/, /大き|おおき/, /小さ|ちいさ/, /長[いくか]|なが[いくか]/, /短|みじか/, /細[いくか]|ほそ[いくか]/, /太[いくか]|ふと[いくか]/],
  [/寂し|さびし/, /楽し|たのし|嬉し|うれし/, /悲し|かなし/, /怖[いくか]|こわ[いくか]/, /恥ずかし|はずかし/],
];
/** Whether what was heard names another of a kind than every answer does, in place of the one they name (黄色を一つと黒を一つ for
 * 黄色を一つと白を一つ). One left out is another matter (晴れです, asked about tomorrow). */
const saysAnother = (heard: string, answers: readonly string[]) => {
  const written = answers.filter((a) => /[\u4e00-\u9fff]/.test(a)); // (a reading may not say a word of one or two kana for certain)
  return KINDS.some((kind) => {
    const named = (written.length ? written : answers).map((a) => kind.filter((w) => w.test(a))).filter((ws) => ws.length);
    if (!named.length || !kind.some((w) => w.test(heard) && !named.some((ws) => ws.includes(w)))) return false;
    return !named.some((ws) => ws.every((w) => w.test(heard)));
  });
};
/** How the words of KINDS that are pieces of common words are read: they are looked for in kana only in the place of the
 * answer's own word (くろ for しろ of きいろをひとつとしろをひとつ, never the しろ of おもしろい). */
const READ: (readonly [string, string])[][] = [
  [["白", "しろ"], ["黒", "くろ"], ["赤", "あか"], ["青", "あお"], ["黄色", "きいろ"], ["緑", "みどり"], ["茶色", "ちゃいろ"]],
  [["春", "はる"], ["夏", "なつ"], ["秋", "あき"], ["冬", "ふゆ"]],
  [["山", "やま"], ["川", "かわ"], ["海", "うみ"], ["島", "しま"]],
  [["店", "みせ"], ["駅", "えき"], ["学校", "がっこう"], ["病院", "びょういん"], ["神社", "じんじゃ"], ["港", "みなと"], ["交番", "こうばん"], ["会場", "かいじょう"]],
  [["猫", "ねこ"], ["犬", "いぬ"], ["鳥", "とり"], ["魚", "さかな"], ["虫", "むし"]],
  [["男", "おとこ"], ["女", "おんな"]],
  [["東", "ひがし"], ["西", "にし"], ["南", "みなみ"], ["北", "きた"]],
  [["入院", "にゅういん"], ["退院", "たいいん"]],
  [["甘", "あま"], ["辛", "から"], ["酸っぱ", "すっぱ"], ["苦", "にが"]],
  [["晴れ", "はれ"], ["曇り", "くもり"], ["雪", "ゆき"], ["雨です", "あめです"]],
];
/** Whether what was heard, all in kana, is nearer an answer with another word of a kind in the place of its own than any answer. */
function anotherInKana(answers: readonly string[]): (heard: string) => boolean {
  const kana = answers.filter((a) => !KANJI_IN.test(a));
  const others = READ.flatMap((kind) => {
    const own = kind.filter(([w]) => answers.some((a) => a.includes(w)));
    const rest = kind.filter((k) => !own.includes(k));
    return own.flatMap(([, x]) => rest.flatMap(([, y]) => kana.filter((a) => a.includes(x)).map((a) => ({ x, y, line: a.replaceAll(x, y) }))));
  });
  return (heard) => {
    if (KANJI_IN.test(heard)) return false;
    const near = others.filter((o) => heard.includes(o.y) && !heard.includes(o.x));
    return near.length > 0 && Math.max(...near.map((o) => closeness(heard, o.line))) > Math.max(...answers.map((a) => closeness(heard, a)));
  };
}
/** Words that mean much the same wherever they stand: one said for the other is no mistake. (Not 写真 and 絵, or 夜 and 夕方: where
 * those are the same, the line has another answer.) */
const ALIKE = [
  "私 僕 俺", "家 宅", "妻 奥さん", "子 子供", "人 方", "女 女性", "男 男性", "空港 飛行場", "尋ねる 聞く", "初め 始め 最初", "最後 終わり", "角 隅", "昼 昼間", "辞書 辞典",
  "亡くなる 死ぬ", "食べる 召し上がる", "電気 電灯", "夜 晩", "朝 午前", "済む 終わる", "大事 大切", "意味 訳", "理由 訳", "中 真ん中", "気分 気持ち", "支度 準備", "言う 申す 話す", "寝る 眠る", "舟 船",
  "訪ねる 伺う", "行く 参る", "来る 参る", "帰る 戻る", "出る 出発", "見る 観る", "道 道路",
].map((g) => g.split(" ").map((w) => new RegExp(`(?<![\\u4e00-\\u9fff々])${w.replace(/(?<=.)[うくぐすつぬぶむる]$/, "")}(?![\\u4e00-\\u9fff々])`))); // (a verb by its stem: 食べる, 食べます)
const alike = (x: string, y: string) => ALIKE.some((g) => g.some((w, i) => w.test(x) && g.some((v, j) => j !== i && v.test(y))));
const IS_KANJI = (c: string | undefined) => !!c && /[\u4e00-\u9fff々]/.test(c);
const ONE_WORD = /^[^\u4e00-\u9fff々]*[\u4e00-\u9fff々]+[^\u4e00-\u9fff々]*$/;
const COUNTED = /[0-9〇一二三四五六七八九十百千万何]/; // (numbers are checked one by one in saidLine)
/** How the part of a text from `from` to `to` is read where it stands (歩 of 歩きます). */
function readIn(text: string, from: number, to: number): string {
  let at = 0;
  let out = "";
  for (const piece of rubyOf(text)) {
    const [start, end] = [at, (at += piece.text.length)];
    if (end <= from || start >= to) continue;
    out += piece.ruby ?? text.slice(Math.max(start, from), Math.min(end, to));
  }
  return out;
}
/** A whole text as it is read. */
const readOf = (text: string) => bySound(rubyOf(text).map((piece) => piece.ruby ?? piece.text).join(""));
/** Whether what was heard is an answer but for one word written in kanji, which is another word (交番の神社 for 交番の前, 薬を洗い for
 * 薬を飲み). Only with everything around it the same, both read for certain (lib/furigana.ts) and unlike each other: speech
 * recognition may write the right word with another kanji (暑い, 熱い). */
function changesAWord(heard: string, answers: readonly string[]): boolean {
  if (!KANJI_IN.test(heard)) return false;
  // (by the answer it is nearest to: beside a shorter or longer one, a right word looks like another: いいえ、降りません for いいえ、
  // ふりません, next to いいえ、雨はふりません)
  const near = answers.map((a) => closeness(readOf(heard), readOf(a)));
  const nearest = Math.max(...near);
  let another = false;
  for (const [i, a] of answers.entries()) {
    if (!KANJI_IN.test(a)) continue;
    let p = 0;
    while (p < heard.length && p < a.length && heard[p] === a[p]) p++;
    let q = 0;
    while (q < heard.length - p && q < a.length - p && heard[heard.length - 1 - q] === a[a.length - 1 - q]) q++;
    const parts = [heard.slice(p, heard.length - q), a.slice(p, a.length - q)];
    // (the whole word where the two part inside it: 日本人, not 人)
    if (IS_KANJI(heard[p]) || IS_KANJI(a[p])) while (p > 0 && IS_KANJI(a[p - 1])) p--;
    if (IS_KANJI(heard[heard.length - q - 1]) || IS_KANJI(a[a.length - q - 1])) while (q > 0 && IS_KANJI(a[a.length - q])) q--;
    const [x, y] = [heard.slice(p, heard.length - q), a.slice(p, a.length - q)];
    if (!ONE_WORD.test(x) || !ONE_WORD.test(y) || x.length > 6 || y.length > 6 || answers.some((b) => b.includes(x))) continue;
    if (COUNTED.test(x) && COUNTED.test(y)) continue;
    // (also without what stands before it, as no comma is left between them: 明日、僕たちは)
    // One said for the other is right, whatever the other answers have there. So is another form of the word (小さな for 小さい).
    if (alike(x, y) || alike(parts[0], parts[1])) return false;
    if (/[^\u4e00-\u9fff々]/.test(x + y) && [...x].some((c) => IS_KANJI(c) && y.includes(c))) return false;
    const [rx, ry] = [readIn(heard, p, heard.length - q), readIn(a, p, a.length - q)];
    another ||= near[i] === nearest && !KANJI_IN.test(rx) && !KANJI_IN.test(ry) && closeness(rx, ry) < 0.6;
  }
  return another;
}

/** What a question asks for, by its question word. */
const ASKED = [/いつ(?![つも])|何(?:時|日|曜|月)|なん(?:じ|にち|よう|がつ)/, /誰|だれ|どなた/, /どこ|どちら|どの|どっち/, /いくら|何円|なんえん/];
/** A verb asked about in the future or in the past, by its last letters before ますか or ましたか. */
const ASKED_WHEN = /(..)ま(す|した)か/g;
/** People by what they are, each with its spellings. */
const ROLES = [/(?:私|わたし|僕|ぼく)[はが]/, /(?:先生|せんせい)[はが]/, /(?:友達|ともだち)[はが]/, /(?:[御ご]主人|ごしゅじん)[はが]/];
const NAMED_TOPIC = /..(?:さん|ちゃん|くん)(?=[はが])/g;
/** Whether what was heard asks something else than the answers do, though its words are nearly the same (docs/依頼/app/2026-12-27_reviewからapp_退院の時期と相手を区別する採点.md):
 * without their question word (退院しますか for いつ退院しますか), about what has happened for what will (いつ退院しましたか), or
 * about somebody no answer names (はなちゃんは for 御主人は). `heard` in all its spellings, all by sound. */
function asksAnother(heard: readonly string[], answers: readonly string[]): boolean {
  if (ASKED.some((q) => answers.every((a) => q.test(a)) && !heard.some((h) => q.test(h)))) return true;
  const asked = (texts: readonly string[]) => texts.flatMap((x) => [...x.matchAll(ASKED_WHEN)].map((m) => ({ verb: m[1], past: m[2] === "した" })));
  const theirs = asked(answers);
  // (わかりますか and わかりましたか ask the same)
  if (asked(heard).some((h) => !/[わ分]か$|かり$/.test(h.verb) && theirs.some((a) => a.verb === h.verb) && theirs.every((a) => a.verb !== h.verb || a.past !== h.past))) return true;
  if (!answers.some((a) => ROLES.some((role) => role.test(a))) || answers.some((a) => a.match(NAMED_TOPIC))) return false;
  const theirRoles = ROLES.filter((role) => answers.some((a) => role.test(a)));
  if (!heard.some((h) => theirRoles.some((role) => role.test(h))) && ROLES.some((role) => !theirRoles.includes(role) && heard.some((h) => role.test(h)))) return true;
  return heard.every((h) => h.match(NAMED_TOPIC)?.some((name) => !answers.some((a) => a.includes(name))));
}
const agrees = (heard: string, answer: string) => nots(heard) === nots(answer) && !swaps(heard, answer);

/** The end of a line that asks for a thing. */
const ASKING = /(?:ください|おねがいします|お願いします)$/;

/** Ways to end a call: one of them is enough where the answers end it in different ways. */
const CLOSINGS = ["しつれいします", "さようなら", "おやすみなさい", "またね", "じゃあね", "ではまた"];

/** Words the lessons write in kana and speech recognition often writes in kanji (失礼します for しつれいします). */
const IN_KANA: [RegExp, string][] = [
  [/失礼/g, "しつれい"], [/下さい/g, "ください"], [/お願い/g, "おねがい"], [/有り?難う/g, "ありがとう"], [/御座い/g, "ござい"], [/宜しく/g, "よろしく"],
  [/お早う/g, "おはよう"], [/今晩は/g, "こんばんは"], [/済みません/g, "すみません"], [/御免なさい/g, "ごめんなさい"], [/頂きます/g, "いただきます"],
  [/御馳走様/g, "ごちそうさま"], [/一寸/g, "ちょっと"], [/沢山/g, "たくさん"], [/色々/g, "いろいろ"], [/是非/g, "ぜひ"], [/何処/g, "どこ"], [/此処/g, "ここ"],
  [/其処/g, "そこ"], [/何時も/g, "いつも"], [/貴方/g, "あなた"], [/又/g, "また"], [/御免/g, "ごめん"], [/お休みなさい/g, "おやすみなさい"], [/左様なら/g, "さようなら"],
];
const inKana = (s: string) => IN_KANA.reduce((t, [re, k]) => t.replace(re, k), s);

/** The counted numbers of a line: 二枚 and 2枚 are both 2. */
const countsIn = (s: string) => numbersAsDigits(s).match(new RegExp(`\\d+(?=[${COUNTER}])`, "g")) ?? [];

/** How the things counted are read after the number (after a sound change too), by how they are written. */
const COUNTER_READ: Record<string, string[]> = {
  枚: ["まい"], 円: ["えん"], 時: ["じ"], 分: ["ふん", "ぷん"], 個: ["こ"], 本: ["ほん", "ぼん", "ぽん"], 冊: ["さつ"], 杯: ["はい", "ばい", "ぱい"],
  匹: ["ひき", "びき", "ぴき"], 台: ["だい"], 人: ["にん"], 回: ["かい"], 階: ["かい", "がい"], 歳: ["さい"], 番: ["ばん"], 月: ["がつ"], 日: ["にち"], 年: ["ねん"],
  つ: [],
};
/** Numbers read as one word with what they count. */
const COUNT_WORDS: Record<string, [string, number][]> = {
  つ: [["ひとつ", 1], ["ふたつ", 2], ["みっつ", 3], ["よっつ", 4], ["いつつ", 5], ["むっつ", 6], ["ななつ", 7], ["やっつ", 8], ["ここのつ", 9]],
  人: [["ひとり", 1], ["ふたり", 2]],
  日: [["ついたち", 1], ["ふつか", 2], ["みっか", 3], ["よっか", 4], ["いつか", 5], ["むいか", 6], ["なのか", 7], ["ようか", 8], ["ここのか", 9], ["とおか", 10], ["はつか", 20]],
};
/** まい of 毎日, じ of 自転車: not a counter. */
const NOT_COUNTER = /^(?:まい(?:にち|あさ|ばん|しゅう|つき|とし)|じ(?:てん|ぶん|どう|しょ))/;
const NUMERAL: [RegExp, string][] = [
  [/じゅう|じゅっ|じっ/g, "十"], [/[ひびぴ]ゃく|[ひぴ]ゃっ/g, "百"], [/[せぜ]ん/g, "千"], [/まん/g, "万"], [/いち|いっ/g, "一"], [/さん/g, "三"], [/よん/g, "四"],
  [/ろく|ろっ/g, "六"], [/なな|しち/g, "七"], [/はち|はっ/g, "八"], [/きゅう/g, "九"], [/に/g, "二"], [/よ|し/g, "四"], [/ご/g, "五"], [/く/g, "九"],
];
/** The number that `s` says as a whole, in digits, kanji or kana (さんびゃく), or NaN. */
const numberSaid = (s: string) => (/^\d+$/.test(s) ? Number(s) : s ? kanjiNumber(NUMERAL.reduce((t, [re, k]) => t.replace(re, k), s)) : NaN);
/** A count in a line by sound: where it is, and its number; more than one when its first sound may belong to the word
 * before (ごごじゅうじ is 10 o'clock, and could be 50; いえにさんまい is 3). */
type Counted = { from: number; to: number; numbers: number[] };
/** The number said right before `at`, up to `to`. */
function numberBefore(s: string, at: number, to: number): Counted | null {
  for (let from = Math.max(0, at - 14); from < at; from++) {
    const n = numberSaid(s.slice(from, at));
    if (Number.isNaN(n)) continue;
    const rest = /[ごにしくよ]/.test(s[from]) ? numberSaid(s.slice(from + 1, at)) : NaN;
    return { from, to, numbers: Number.isNaN(rest) ? [n] : [n, rest] };
  }
  return null;
}
/** Each count of `counter` in a line by sound, in order: 3枚, 三まい and さんまい are all 3. */
function countsRead(s: string, counter: string): Counted[] {
  const found: Counted[] = [];
  const each = (word: string, use: (at: number) => void) => {
    for (let at = s.indexOf(word); at >= 0; at = s.indexOf(word, at + 1)) use(at);
  };
  for (const c of [counter, ...COUNTER_READ[counter]])
    each(c, (at) => {
      const n = NOT_COUNTER.test(s.slice(at)) ? null : numberBefore(s, at, at + c.length);
      if (n) found.push(n);
    });
  for (const [word, n] of COUNT_WORDS[counter] ?? []) each(word, (at) => found.push({ from: at, to: at + word.length, numbers: [n] }));
  return found.sort((a, b) => a.from - b.from);
}
/** Each count of a line with the thing it counts: the words since the count before, without と and its particle. */
const thingsCounted = (s: string, counter: string) => {
  const all = countsRead(s, counter);
  return all.map((c, k) => ({ ...c, thing: s.slice(Math.max(k ? all[k - 1].to : 0, c.from - 8), c.from).replace(/^と(?=.)|(?<=.)[をはがも]$/g, "") }));
};
/** Whether each thing heard counted has the number that the answer gives it, in any order (りんごを六つ、みかんを八つ), and
 * one thing is not said over for another (黄色を一つと黄色を一つ for 黄色を一つと白を一つ). */
function countsMatch(heard: string, answer: string, counter: string): boolean {
  const [said, right] = [heard, answer].map((s) => thingsCounted(s, counter));
  if (right.length < 2 || said.length < 2) return true;
  const kinds = (all: { thing: string }[]) => new Set(all.map((c) => c.thing)).size;
  if (said.length >= right.length && kinds(said) < kinds(right)) return false;
  return said.every((h, k) => {
    const close = right.map((r) => closeness(h.thing, r.thing));
    const best = Math.max(...close);
    const same = right[best > 0 ? close.indexOf(best) : Math.min(k, right.length - 1)];
    return h.numbers.some((n) => same.numbers.includes(n));
  });
}
/** A line by sound with the things it counts put in the order that one of the answers has them, or null: when they are
 * not the answer's things with its numbers, one for one, or are in its order already. */
function reordered(heard: string, answers: string[], counters: string[]): string | null {
  for (const counter of counters) {
    const said = thingsCounted(heard, counter);
    if (said.length < 2) continue;
    for (const answer of answers) {
      const right = thingsCounted(answer, counter);
      if (right.length !== said.length) continue;
      const order = right.map((r) => {
        const close = said.map((h) => closeness(h.thing, r.thing));
        const k = close.indexOf(Math.max(...close));
        return close[k] >= 0.5 && said[k].numbers.some((n) => r.numbers.includes(n)) ? k : -1;
      });
      if (order.includes(-1) || new Set(order).size < order.length || order.every((k, i) => k === i)) continue;
      // each thing with its count goes where another was; what is between them stays
      const spans = said.map((c) => ({ from: heard.lastIndexOf(c.thing, c.from), to: c.to }));
      let out = "";
      let at = 0;
      spans.forEach((span, i) => {
        out += heard.slice(at, span.from) + heard.slice(spans[order[i]].from, spans[order[i]].to);
        at = span.to;
      });
      return out + heard.slice(at);
    }
  }
  return null;
}
/** Whether one of the numbers is said: counted so, with the counter misheard (9あ), or a sound of it mistaken (きゅさい). */
function saysCount(s: string, counter: string, numbers: number[]): boolean {
  if (countsRead(s, counter).some((said) => said.numbers.some((n) => numbers.includes(n)))) return true;
  // (七月 does not say 七日: a number with a counter of its own, read otherwise, counts something else)
  const other = (c: string) => c in COUNTER_READ && c !== counter && !(counter === "つ" && c === "個") && !COUNTER_READ[c].some((r) => COUNTER_READ[counter].includes(r));
  if ([...s.matchAll(/\d+|[一二三四五六七八九十百千万]+/g)].some((d) => numbers.includes(numberSaid(d[0])) && !other(s[d.index + d[0].length] ?? ""))) return true;
  const words = (COUNT_WORDS[counter] ?? []).filter(([, n]) => numbers.includes(n)).map(([w]) => w);
  return [...words, ...numbers.flatMap((n) => COUNTER_READ[counter].map((c) => numberReading(n) + c))].some((w) => heardIn(s, w));
}

/** Whether each date in a line is a month and then its day: not 七日七月 or 七日の七月, nor one of them twice (七日七日). */
function monthFirst(s: string): boolean {
  const said = ["月", "日"].flatMap((unit) => countsRead(s, unit).map((c) => ({ ...c, unit }))).sort((a, b) => a.from - b.from);
  return said.every((c, k) => !k || !/^の?$/.test(s.slice(said[k - 1].to, c.from)) || (said[k - 1].unit === "月" && c.unit === "日"));
}

/** じゃないです after a number: not that one. */
const DENIED = /^(?:じゃ|では|じゃあ)(?:な|あり)/;
/** Whether a line denies the number the answers say it is, or says it is the one they deny (九歳じゃないです。十歳です。). */
function denies(heard: string, answers: string[], counter: string): boolean {
  const split = (s: string) => countsRead(s, counter).map((c) => ({ numbers: c.numbers, not: DENIED.test(s.slice(c.to)) }));
  const right = answers.flatMap(split);
  if (!right.some((r) => r.not)) return false;
  return split(heard).some((h) => !right.some((r) => r.not === h.not && r.numbers.some((n) => h.numbers.includes(n))));
}

const ONE_DIGIT = "[\\d〇零一二三四五六七八九]|ゼロ|ぜろ";
const DIGIT_SAID = /ぜろ|れい|いち|さん|よん|ろく|なな|しち|はち|きゅう|[\d〇零一二三四五六七八九にごよしく]/g;
const DIGIT_OF: Record<string, string> = { ぜろ: "0", れい: "0", いち: "1", に: "2", さん: "3", よん: "4", よ: "4", し: "4", ご: "5", ろく: "6", なな: "7", しち: "7", はち: "8", きゅう: "9", く: "9" };
/** A number read digit by digit in a line (七、ゼロ、四 is 704), or "". */
const phoneOf = (s: string) => {
  const run = new RegExp(`(?:${ONE_DIGIT})(?:[\\s、,・-]+(?:${ONE_DIGIT})){2,}`).exec(s)?.[0] ?? "";
  return digitsIn(bySound(run)).join("");
};
const digitsIn = (s: string) => (s.match(DIGIT_SAID) ?? []).map((d) => DIGIT_OF[d] ?? (/\d/.test(d) ? d : String(KANJI_DIGIT[d])));
/** Whether the digits heard are the number's, in its order and no more (592 is not in 5922); one of them may have been
 * lost, and the number may be said twice. */
function saysPhone(heard: string, phone: string): boolean {
  const said = digitsIn(heard);
  if (said.join("") === phone) return true;
  for (const run of heard.matchAll(new RegExp(`(?:${DIGIT_SAID.source})+`, "g"))) {
    const after = heard.slice(run.index + run[0].length);
    let digits: string[] = run[0].match(DIGIT_SAID) ?? [];
    // に, よ… next to the number are words of the line, unless です follows (592にかけます, but ご、きゅう、に、にですか)
    const word = (d: string) => /^[にごよしく]$/.test(d);
    while (digits.length > phone.length && word(digits[0])) digits = digits.slice(1);
    while (digits.length > phone.length && word(digits[digits.length - 1]) && after && !after.startsWith("です")) digits = digits.slice(0, -1);
    const number = digitsIn(digits.join("")).join("");
    if (number && !number.replaceAll(phone, "")) return true;
  }
  let at = 0;
  for (const d of phone) if (said[at] === d) at++;
  return said.length === phone.length - 1 && at === said.length;
}

/** Greetings that a line may ask for: missed when every answer has them. */
const GREETINGS = ["もしもし", "おはよう", "こんにちは", "こんばんは", "ありがとう", "すみません", "しつれいします"];
const GREETING_WRITTEN: Record<string, RegExp> = { おはよう: /お早う/, こんにちは: /今日は/, こんばんは: /今晩は/, ありがとう: /有[り]?難う/, しつれいします: /失礼/ };
/** Whether the word is in what was heard, a sound or two mistaken. */
const heardIn = (s: string, w: string) => [...s].some((_, at) => [-1, 0, 1].some((d) => closeness(s.slice(at, at + w.length + d), w) >= 0.6));
const greets = (s: string, g: string) => GREETING_WRITTEN[g]?.test(s) || heardIn(s, g);

/** How long a line is to say: a kanji is about two kana. はい and いいえ say nothing the rest does not. */
const sayLength = (s: string) => [...bySound(s).replace(/^(はい|ええ|いいえ)/, "")].reduce((n, ch) => n + (/[\u4e00-\u9fff\d]/.test(ch) ? 2 : 1), 0);
/** Whether what was heard is too short to hold all of the answer. A particle or two lost is only how it was heard; a
 * word lost is something not said (少し, 昨日の). */
const leavesOut = (heard: string, answer: string) => {
  const whole = sayLength(answer);
  return whole - sayLength(heard) >= Math.max(3, whole * 0.15);
};

const KANJI_DIGIT: Record<string, number> = { 〇: 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const KANJI_UNIT: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
/** A number in kanji (三百, 千五百, 二万三千, 十二): its value, or NaN. */
export function kanjiNumber(k: string): number {
  let total = 0;
  let section = 0; // below 万
  let digit = -1; // a digit waiting for its unit
  for (const ch of k) {
    if (ch in KANJI_DIGIT) {
      if (digit >= 0) return NaN;
      digit = KANJI_DIGIT[ch];
    } else if (ch in KANJI_UNIT) {
      section += (digit < 0 ? 1 : digit) * KANJI_UNIT[ch];
      digit = -1;
    } else if (ch === "万") {
      total += (section + Math.max(digit, 0) || 1) * 10000;
      section = 0;
      digit = -1;
    } else return NaN;
  }
  return total + section + Math.max(digit, 0);
}
// What a number is counted in, in the lessons: 六つ, 三百円, 二時半, 三十分, 二枚, 一本, 九月, 八日, 三人, 二回…
const COUNTER = "つ個円時分秒枚本冊杯台匹頭月日人回歳才階番週年";
/**
 * The line with its counted numbers written as digits, so a line and what speech recognition wrote compare alike:
 * 六つ and ６つ are 6つ, 三百円 is 300円, 二時半 is 2時半, a phone number 五、九、二 or 5 9 2 is 592. Kanji that are not
 * a count stay (一緒, もう一度, 十分あります).
 */
export function numbersAsDigits(s: string): string {
  let t = s.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
  // a number read digit by digit: 五、九、二 → 592 (and 5 9 2 → 592)
  t = t.replace(/[〇零一二三四五六七八九](?:[\s、,・-]*[〇零一二三四五六七八九]){2,}/g, (r) =>
    /[\s、,・-]/.test(r) || !/[十百千万]/.test(r) ? [...r.replace(/[\s、,・-]/g, "")].map((ch) => KANJI_DIGIT[ch]).join("") : r,
  );
  t = t.replace(/\d(?:[\s、,・-]+\d){2,}/g, (r) => r.replace(/\D/g, ""));
  // a counted number: 三百円 → 300円 (but not 十分 meaning "enough")
  return t.replace(new RegExp(`[〇零一二三四五六七八九十百千万]+(?=[${COUNTER}])`, "g"), (k, at: number) => {
    if (k === "十" && t[at + 1] === "分" && /^[あにな]/.test(t.slice(at + 2))) return k;
    const n = kanjiNumber(k);
    return Number.isNaN(n) ? k : String(n);
  });
}

const DIGIT = ["ゼロ", "いち", "に", "さん", "よん", "ご", "ろく", "なな", "はち", "きゅう"];
const HUNDRED: Record<number, string> = { 1: "ひゃく", 3: "さんびゃく", 6: "ろっぴゃく", 8: "はっぴゃく" };
const THOUSAND: Record<number, string> = { 1: "せん", 3: "さんぜん", 8: "はっせん" };
/** A number read in Japanese (0–99,999,999): 300 → さんびゃく, 1500 → せんごひゃく. */
export function numberReading(n: number): string {
  if (n === 0) return DIGIT[0];
  const under10000 = (x: number) => {
    const [th, h, t, o] = [Math.floor(x / 1000), Math.floor(x / 100) % 10, Math.floor(x / 10) % 10, x % 10];
    return (
      (th ? (THOUSAND[th] ?? DIGIT[th] + "せん") : "") +
      (h ? (HUNDRED[h] ?? DIGIT[h] + "ひゃく") : "") +
      (t ? (t === 1 ? "" : DIGIT[t]) + "じゅう" : "") +
      (o ? DIGIT[o] : "")
    );
  };
  const man = Math.floor(n / 10000);
  return (man ? under10000(man) + "まん" : "") + under10000(n % 10000);
}
/**
 * What was heard, with its numbers in kana as well: speech recognition writes "592" or "5 9 2" where a learner said
 * ご、きゅう、に (a phone number, digit by digit) or 300 for さんびゃく. Gives the text as heard, then with each run of
 * digits read digit by digit, then read as one number.
 */
export function withNumbersRead(heard: string): string[] {
  const t = heard.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
  if (!/\d/.test(t)) return [heard];
  const runs = /\d+(?:[\s,、・-]+\d+)*/g;
  const digits = t.replace(runs, (r) => [...r.replace(/\D/g, "")].map((d) => DIGIT[+d]).join(""));
  const whole = t.replace(/\d+/g, (r) => (r.length <= 8 ? numberReading(+r) : r));
  return [...new Set([heard, digits, whole])];
}
