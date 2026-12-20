import type { Token } from "@/lib/levels/analyze";

/** A grammar point found in a text: its codes (any one taught is enough), where it is. */
export type N4GrammarHit = { codes: string[]; at: string; index: number; length: number };

const base = (t?: Token) => (t ? (t.base && t.base !== "*" ? t.base : t.surface) : "");
const isTe = (t?: Token) => !!t && t.pos === "助詞" && (t.surface === "て" || t.surface === "で");
const QUESTION = new Set(["何", "なに", "なん", "誰", "だれ", "どこ", "いつ", "どう", "どうして", "なぜ", "どれ", "どの", "どんな", "いくら", "いくつ"]);
const GIVE = new Set(["あげる", "くれる", "もらう", "くださる", "いただく", "差し上げる", "さしあげる"]);
const HONOR = new Set(["いらっしゃる", "おっしゃる", "召し上がる", "めしあがる", "なさる", "ご覧", "くださる"]);
const HUMBLE = new Set(["参る", "まいる", "申す", "もうす", "伺う", "うかがう", "いたす", "おる"]);
const PERIOD = new Set(["週間", "日", "か月", "ヶ月", "カ月", "年", "時間"]);
// 〜はじめる・〜だす／〜おわる／〜つづける after a verb's stem (G170)
const ASPECT = new Set(["はじめる", "始める", "だす", "出す", "おわる", "終わる", "おえる", "終える", "つづける", "続ける"]);
const TELL = new Set(["言う", "いう", "頼む", "たのむ"]);
// 〜ていく／〜てくる (G169) in kana only: 歩いて行く, 急いで来た in kanji are going and coming; 持ってくる and 連れていく
// (bring, take) are taught as words
const BRING = new Set(["持つ", "もつ", "連れる", "つれる"]);

/**
 * The N4 grammar points (content/syllabus/n4/grammar.csv, G101–G179) a text uses, from its tokens (kuromoji). Codes
 * a syllabus does not have are left out by the check (an N5 text is not judged by these). Not found here: the godan
 * potential form (読める, G111: kuromoji files it as a verb of its own; check.ts finds it with the word analysis), and,
 * for tagging only (check.ts), transitive and intransitive pairs (G128) and 〜ている for a state (G129: the same form as
 * 〜ている for doing, N5).
 */
export function detectN4Grammar(tokens: Token[]): N4GrammarHit[] {
  const hits: N4GrammarHit[] = [];
  const hit = (at: number, n: number, ...codes: string[]) =>
    hits.push({ codes, at: tokens.slice(Math.max(0, at - 1), at + n).map((t) => t.surface).join(""), index: at, length: n });
  tokens.forEach((a, i) => {
    const prev = tokens[i - 1];
    const before = tokens[i - 2];
    const [b, c, d] = [tokens[i + 1], tokens[i + 2], tokens[i + 3]];
    const s = a.surface;
    const ab = base(a);

    if (a.pos === "名詞") {
      // 〜ほうがいい
      if (ab === "ほう" && a.pos1 === "非自立" && b?.surface === "が" && (base(c) === "いい" || base(c) === "よい")) hit(i, 3, "G101");
      if (ab === "予定" && (prev?.pos === "動詞" || prev?.surface === "の")) hit(i, 1, "G104");
      if (ab === "こと" && a.pos1 === "非自立") {
        if (b?.surface === "に" && base(c) === "する") hit(i, 3, "G105");
        else if (b?.surface === "に" && base(c) === "なる") hit(i, 3, "G106");
        else if (b?.surface === "が" && base(c) === "できる") hit(i, 3, "G112");
        // 〜ことがある: sometimes (行くことがある, 来ないことがある); after た it is N5's G65 (行ったことがある)
        else if ((b?.surface === "が" || b?.surface === "も") && base(c) === "ある") {
          const past = base(prev) === "た" || (prev?.surface === "だ" && before?.pos === "動詞");
          if (!past && (prev?.pos === "動詞" || prev?.pos === "助動詞")) hit(i, 3, "G176");
        } else if (prev?.pos === "動詞" || prev?.pos === "助動詞") hit(i, 1, "G157");
      }
      // 開けたまま, 靴のまま
      if (ab === "まま" && a.pos1 === "非自立") hit(i, 1, "G172");
      // 着いたところです, しているところです, 出るところです (not a place: 静かなところです)
      if ((ab === "ところ" || ab === "所") && a.pos1 === "非自立" && (base(b) === "です" || base(b) === "だ") && aboutToBe(tokens, i)) hit(i, 2, "G173");
      // 予約する必要がある, 謝る必要はない
      if (ab === "必要" && (b?.surface === "が" || b?.surface === "は") && (base(c) === "ある" || base(c) === "ない")) hit(i, 3, "G178");
      if ((ab === "とき" || ab === "時") && a.pos1 === "非自立") hit(i, 1, "G107");
      if ((ab === "あいだ" || ab === "間") && b?.surface === "に" && base(prev) === "いる") hit(i, 2, "G109");
      // 来るように言う, 焼きすぎないように頼む
      if (ab === "よう" && a.pos1 === "非自立" && base(b) === "に" && TELL.has(base(c)) && prev?.surface !== "の") hit(i, 3, "G177");
      else if (ab === "よう" && a.pos1 === "非自立") {
        if (prev?.surface === "の" || base(b) !== "に" || prev?.pos === "連体詞") {
          if (prev?.surface === "の" && (b?.surface === "に" || b?.surface === "な")) hit(i, 2, "G150");
          else if (base(b) === "です" || base(b) === "だ") hit(i, 2, "G149");
        } else if (base(c) === "なる") hit(i, 3, "G114");
        else if (base(c) === "する") hit(i, 3, "G115");
      }
      if (ab === "みたい" && a.pos1 === "非自立") hit(i, 1, "G149");
      if (ab === "はず" && a.pos1 === "非自立") hit(i, 1, "G146");
      if (ab === "ため" && a.pos1 === "非自立" && prev?.pos === "動詞") hit(i, b?.surface === "に" ? 2 : 1, "G167");
      if (s === "そう" && a.pos1 === "接尾") hit(i, 1, "G147");
      if (s === "そう" && a.pos1 === "特殊") hit(i, 1, "G148");
      // 書き方: a verb's stem + 方
      if (s.length >= 3 && s.endsWith("方") && /[いきぎしちにびみり]$/.test(s.slice(0, -1))) hit(i, 1, "G153");
      // 歩き方, 食べ方: the tokenizer cuts 方 off as a suffix
      if (s === "方" && a.pos1 === "接尾" && prev?.pos === "動詞" && prev.cform === "連用形") hit(i - 1, 2, "G153");
      // お待ちになる: the tokenizer reads お待ち as one noun
      if (s.length >= 2 && s.startsWith("お") && prev?.surface !== "お" && b?.surface === "に" && base(c) === "なる" && /[いきぎしちにびみり]$/.test(s)) hit(i, 3, "G165");
      // お帰りになる (respect)
      if (prev?.surface === "お" && prev.pos === "接頭詞" && b?.surface === "に" && base(c) === "なる") hit(i - 1, 4, "G165");
      // 一週間に二回
      if (a.pos1 === "接尾" && PERIOD.has(s) && prev?.pos1 === "数" && b?.surface === "に" && c?.pos1 === "数") hit(i, 3, "G160");
      // 三時間も
      if (a.pos1 === "接尾" && prev?.pos1 === "数" && b?.surface === "も" && b.pos === "助詞") hit(i + 1, 1, "G159");
      // 三つも (not 一つも, not even one: N5)
      if (/^[二三四五六七八九十]つ$/.test(s) && b?.surface === "も" && b.pos === "助詞") hit(i + 1, 1, "G159");
      // きれいにする
      if (a.pos1 === "形容動詞語幹" && b?.surface === "に" && base(c) === "する") hit(i, 3, "G116");
    }

    // するところです: kuromoji reads すると・ころ
    if (s === "すると" && a.pos === "接続詞" && b?.surface === "ころ" && (base(c) === "です" || base(c) === "だ") && aboutToBe(tokens, i + 1, true)) hit(i, 3, "G173");

    if (a.pos === "動詞") {
      if (a.pos1 === "自立" && GIVE.has(ab) && s !== "ください") hit(i, 1, "G117");
      if (a.pos1 === "非自立" && isTe(prev)) {
        if (ab === "あげる" || ab === "差し上げる") hit(i, 1, "G118");
        if (ab === "くれる" || ab === "くださる") {
          if (isTe(b) && base(c) === "ありがとう") hit(i, 3, "G121");
          else if (!(ab === "くださる" && s === "ください")) hit(i, 1, "G119");
        }
        if (ab === "もらう" || ab === "いただく") hit(i, 1, "G120");
        if (ab === "いただける") hit(i, 1, "G122");
        if (ab === "みる") hit(i, 1, "G124");
        if (ab === "おく") hit(i, 1, "G125");
        if (ab === "ある") hit(i, 1, "G126");
        if (ab === "しまう") hit(i, 1, "G127");
        // なってきた, 勉強していく (not 持ってくる・連れていく, bring and take, words of their own)
        if ((ab === "いく" || ab === "くる") && !BRING.has(base(before))) hit(i, 1, "G169");
      }
      // 食べちゃった: 〜てしまう, short
      if ((ab === "ちゃう" || ab === "じゃう") && a.pos1 === "非自立") hit(i, 1, "G127");
      // 降りだす, 食べおわる, 続ける after a verb's stem
      if (ASPECT.has(ab) && prev?.pos === "動詞" && prev.cform === "連用形") hit(i, 1, "G170");
      // 寝ようとする
      if (ab === "する" && prev?.surface === "と" && base(before) === "う" && before?.pos === "助動詞") hit(i - 2, 3, "G175");
      // 撮っていただけませんか: kuromoji reads いただけ as い・た・だけ
      if (isTe(prev) && s === "い" && b?.surface === "た" && c?.surface === "だけ" && d?.surface === "ませ") hit(i, 4, "G122");
      if (ab === "なさる" && s === "なさい") hit(i, 1, "G142");
      // 書かれる, 招待される: only the passive (a godan verb's potential is 書ける, する's is できる); 食べられる: either
      if (a.pos1 === "接尾" && (ab === "られる" || ab === "れる")) {
        const godan = prev?.pos === "動詞" && (prev.cform === "未然形" || prev.cform === "未然レル接続") && ab === "れる";
        if (godan) hit(i, 1, "G162");
        else hit(i, 1, "G162", "G111");
      }
      if (a.pos1 === "接尾" && (ab === "させる" || ab === "せる")) hit(i, 1, "G163");
      if (a.pos1 === "接尾" && ab === "がる") hit(i, 1, "G151");
      if (ab === "見える" || ab === "聞こえる") hit(i, 1, "G113");
      if (HONOR.has(ab) && !(ab === "くださる" && (isTe(prev) || s === "ください")) && !(ab === "なさる" && s === "なさい")) hit(i, 1, "G165");
      if (HUMBLE.has(ab)) hit(i, 1, "G166");
      // お持ちする (humble)
      if (prev?.surface === "お" && prev.pos === "接頭詞" && a.pos1 === "自立" && base(b) === "する") hit(i - 1, 3, "G166");
      // 〜なければならない
      if (ab === "なる" && a.pos1 === "非自立" && prev?.surface === "ば" && before?.surface === "なけれ") hit(i - 2, 3, "G140");
      // 〜と言っていました
      if (ab === "言う" && prev?.surface === "と" && isTe(b) && base(c) === "いる") hit(i - 1, 4, "G168");
      // 〜ようと思う
      if (ab === "思う" && prev?.surface === "と" && base(before) === "う" && before?.pos === "助動詞") hit(i - 2, 3, "G103");
    }

    if (a.pos === "助動詞") {
      if (ab === "う" && prev?.pos === "動詞" && prev.cform === "未然ウ接続") hit(i, 1, "G102");
      if (ab === "た" && a.cform === "仮定形") hit(i, 1, base(b) === "どう" ? "G135" : "G130");
      if (ab === "だ" && s === "だら") hit(i, 1, base(b) === "どう" ? "G135" : "G130");
      if (ab === "だ" && s === "なら") hit(i, 1, "G133");
      // (急がないでください is N5's G57)
      if (ab === "ない" && a.cform === "連用デ接続" && b?.surface === "で" && base(c) !== "くださる") hit(i, 2, "G141");
      // 閉まるらしい, 失敗らしい
      if (ab === "らしい") hit(i, 1, "G174");
    }

    if (a.pos === "形容詞") {
      const hoshii = ab === "ほしい" || ab === "欲しい";
      if (hoshii && a.pos1 === "非自立" && isTe(prev)) hit(i, 1, "G123");
      if (hoshii && a.pos1 === "自立" && base(b) !== "です" && base(b) !== "がる") hit(i, 1, "G161");
      if ((ab === "やすい" || ab === "にくい") && a.pos1 === "非自立" && prev?.pos === "動詞") hit(i, 1, "G152");
      // 〜てよかった
      if (ab === "よい" && a.pos1 === "非自立" && isTe(prev)) hit(i, 1, "G137");
      // 会えて、よかった
      if (ab === "よい" && s.startsWith("よかっ") && prev?.surface === "、" && isTe(before)) hit(i - 1, 2, "G137");
      // 〜ばよかった
      if (ab === "よい" && a.pos1 === "非自立" && prev?.surface === "ば") hit(i - 1, 2, "G136");
      // 早くする
      if (a.cform === "連用テ接続" && base(b) === "する") hit(i, 2, "G116");
    }

    if (a.pos === "助詞") {
      if (s === "ながら" && a.pos1 === "接続助詞") hit(i, 1, "G108");
      if (s === "まで" && b?.surface === "に" && b.pos === "助詞") hit(i, 2, "G110");
      if (s === "ば" && a.pos1 === "接続助詞" && prev?.surface !== "なけれ" && !(base(b) === "よい" && b?.pos1 === "非自立")) hit(i, 1, "G131");
      if (s === "と" && a.pos1 === "接続助詞" && base(prev) !== "よる") hit(i, 1, "G132");
      if (s === "と" && b?.surface === "いい" && (base(c) === "です" || base(c) === "ね" || base(c) === "な")) hit(i, 2, "G138");
      if (s === "も" && isTe(prev)) {
        if (before?.surface === "なく") hit(i - 2, 3, "G139");
        else if (base(b) !== "いい" && base(b) !== "よい") hit(i, 1, "G134");
      }
      if (s === "し" && a.pos1 === "接続助詞") hit(i, 1, "G143");
      if (s === "のに" && a.pos1 === "接続助詞") hit(i, 1, "G144");
      if (s === "かも" && base(b) === "しれる") hit(i, 2, "G145");
      if (s === "という") hit(i, 1, "G154");
      if (s === "か" && (base(b) === "どうか" || (b?.surface === "どう" && c?.surface === "か"))) hit(i, base(b) === "どうか" ? 2 : 3, "G155");
      else if (s === "か" && b && b.pos !== "記号" && b.pos !== "助詞" && (prev?.pos === "動詞" || prev?.pos === "助動詞" || prev?.pos === "形容詞")) {
        if (tokens.slice(0, i).some((t) => QUESTION.has(base(t)))) hit(i, 1, "G156");
      }
      if (s === "しか") hit(i, 1, "G158");
      // 夢ばかり, 食べてばかりいる
      if (s === "ばかり" && a.pos1 === "副助詞") hit(i, 1, "G171");
      // 晴れるかな, 終わるのかしら: at the end of a sentence
      const end = (t?: Token) => !t || t.pos === "記号";
      if (s === "か" && b?.surface === "な" && b.pos1 === "終助詞" && end(c)) hit(i, 2, "G179");
      if (s === "かしら" && end(b)) hit(i, 1, "G179");
      if (isTe(a) && base(b) === "すみません") hit(i, 2, "G164");
    }
    if (a.pos === "感動詞" && s === "すみません" && isTe(prev)) hit(i - 1, 2, "G164");
  });
  return hits;
}

// 〜ところです (G173) or a place (ここは私が住んでいるところです, 学校は勉強するところです): a place when the sentence is
// about one (ここは, X は … ところです with a plain verb); "about to" with the dictionary form only beside 今, これから …
const NOW = new Set(["今", "いま", "これから", "ちょうど", "もうすぐ", "今から"]);
const HERE = new Set(["ここ", "そこ", "あそこ", "どこ"]);
function aboutToBe(tokens: Token[], at: number, plainVerb = false): boolean {
  const prev = tokens[at - 1];
  const before = tokens.slice(0, at);
  if (before.some((t, k) => HERE.has(base(t)) && tokens[k + 1]?.surface === "は")) return false;
  const done = base(prev) === "た" || (prev?.surface === "だ" && tokens[at - 2]?.pos === "動詞");
  const doing = base(prev) === "いる" && isTe(tokens[at - 2]);
  if (done || doing) return true;
  if (!plainVerb && prev?.pos !== "動詞") return false;
  return before.some((t) => NOW.has(t.surface) || NOW.has(base(t)));
}
