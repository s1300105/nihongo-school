/**
 * Typing Japanese without a Japanese keyboard: romaji turns into hiragana as it is typed (ringo → りんご), and
 * answers are compared by sound, so katakana, hiragana and a long-vowel mark all count (コーヒー = こおひい).
 */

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
function closeness(a: string, b: string) {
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
// Lenient on purpose: recognition of learners' Japanese is rough, and kanji, kana and digits come back mixed.
// Close enough is about half the sounds right, or the answer heard inside a longer phrase.
export const SAY_CLOSE = 0.5;
export const saidRight = (heard: readonly string[], answers: readonly string[]) =>
  heard.some((h) =>
    answers.some((a) => {
      const x = bySound(h);
      const y = bySound(a);
      return closeness(x, y) >= SAY_CLOSE || ((y.length >= 2 || /[\u4e00-\u9fff]/.test(y)) && x.includes(y));
    }),
  );
