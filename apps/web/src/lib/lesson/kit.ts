/**
 * The parts that make exercises from syllabus content (words, sentences), shared by place lessons
 * (lib/lesson/place.ts) and the memory review (lib/lesson/review.ts). Pure: every random choice comes from the
 * context's `rand`, in the order the parts are called, so a seeded lesson stays the same.
 */
import type { BuiltSentence, BuiltWord, ReadingKind } from "@/lib/syllabus/content";
import { rubySlice, wordAt } from "@/lib/furigana";
import { wordForms } from "@/lib/glossary";
import { wordSpeechText } from "@/lib/speech";
import { readingsOf, shuffle, type Exercise } from "./build";
import { bareOf, contrasts, once, otherForm, particleNear, piecesContrast, points, readingNear, sameEnglish, saysOtherwise, sharesKanji, toldApart, wordNear } from "./near";
import { commonKnowledge, couldSay, goesWith, sameSort } from "./sense";
import { soundOf } from "./sound";
import { plain } from "./tiles";

// Particles a gap can ask for, and the ones that can often stand in for each other (never offered as wrong).
export const PARTICLES = new Set(["は", "が", "を", "に", "へ", "で", "と", "も", "の", "から", "まで", "や"]);
export const SWAPS: Record<string, string[]> = { は: ["が", "も"], が: ["は", "も"], も: ["は", "が", "を"], を: ["は", "も"], に: ["へ"], へ: ["に"], と: ["や"], や: ["と"] };
/** In a test (the tengu's gate), also particles that often both fit, by the verb (ここに・ここで並ぶ, 高い所に・高い所まで
 * 行く, 島が・島を見られる, 近くに・近くの店: review of #371): never one against the other, as a test cannot explain the
 * difference. The lessons keep the contrasts of place (公園で遊ぶ・公園に行く), and leave out only the pairs that say
 * the same in their sentence (`sameSense`). */
export const STRICT_SWAPS: Record<string, string[]> = {
  ...SWAPS,
  // 島が・島を見られる (the object of a can-form), 背が・背の高い人 (before a noun)
  が: ["は", "も", "を", "の"],
  を: ["は", "も", "が"],
  に: ["へ", "で", "まで", "の"],
  へ: ["に", "まで"],
  で: ["に"],
  まで: ["に", "へ"],
  // 港の近くに・港の近くの「青い海」という店
  の: ["に", "が"],
};
/** Particles that both fit before some verbs: 山を・山に・山へ登る, 家を・家から出る, 友達に・友達からもらう,
 * 先生に・先生と話す, 道を・道で走る, 公園に・公園まで行く, 旅館に・旅館で泊まる, 水が・水を飲みたい. */
const BY_VERB: [RegExp, string[]][] = [
  [/登[らりるれろっ]|上が[らりるれろっ]/, ["を", "に", "へ", "まで"]],
  [/出(?:て|た|ま|る|な|よ)|降り|離れ/, ["を", "から"]],
  [/もら[いうえおっ]|いただ[いかきくけ]|借り|習[いうえおっわ]|聞[いかきくけこ]/, ["に", "から"]],
  [/会[いうえおっわ]|話[しすせそさ]|相談|約束|似/, ["に", "と"]],
  [/歩[いかきくけこ]|走[っらりるれろ]|泳[いがぎぐげご]|散歩|飛[ばびぶべぼん]|通[らりるれろっ]/, ["を", "で"]],
  [/行[かきくけこっ]|来(?:ま|て|た|る|な|よ|ら)|帰[らりるれろっ]|届[いかきくけ]|戻[らりるれろっ]|着[いかきくけ]|送[らりるれろっ]|伺|運[ばびぶべぼん]/, ["に", "へ", "まで"]],
  [/泊ま|並[ばびぶべぼん]|集ま|ぬれ|濡れ|驚|びっくり|寝|眠/, ["に", "で"]],
  [/^[^、。]*(?:たい|たく|たかっ|られ|[読飲]め|[書聞行歩]け|話せ|[買会使]え|[作乗]れ|泳げ)/, ["が", "を"]],
];
/** Particles that both fit after some words and before some verbs: [what stands before, what stands after, the particles]. */
const BY_BOTH: [RegExp, RegExp, string[]][] = [
  // 九時から・九時に始まります, 午後から・午後は晴れますか (not 三時から五時まで)
  [/(?:[年月日時分半朝昼夜晩春夏秋冬]|曜日|[今来先毎]週|さ来週|来月|週末|午前|午後|夕方|今日|昨日|明日|あさって|おととい|休み|とき|ころ|ごろ|前|後|あと)$/, /^(?!.*まで)/, ["から", "に", "は"]],
  // 途中で・途中に, 雨の後で・後に, 最後に・最後で
  [/(?:途中|後|あと|前|最初|最後|帰り|とき|時|隅|久しぶり|近く|そば|遠く)$/, /^/, ["で", "に"]],
  // 駅から・駅でバスに乗ります
  [/^/, /^[^、。]*(?:乗[らりるれろっ]|始ま|始め)/, ["から", "で"]],
  // 屋上から・屋上で海が見えます, 雲の間から・間に光が見えました
  [/^/, /^[^、。]*(?:見え|見られ|聞こえ)/, ["から", "で", "に"]],
  // 窓から・窓に光が入ります, 門から・門に入ります
  [/^/, /^[^、。]*入[らりるれろっ]/, ["から", "に"]],
  // 人形が・人形を飾ってあります
  [/^/, /^[^、。]*[てで]あ[りるっ]/, ["を", "が"]],
  // 角を・角で右に曲がります, 島を・島で旅行します
  [/^/, /^[^、。]*(?:曲が|旅行|回[らりるれろっ])/, ["を", "で"]],
  // 魚に・魚を触る, 子供に・子供を注意する
  [/^/, /^[^、。]*(?:触[らりるれろっ]|注意)/, ["に", "を"]],
  // 雲の間から・間の光, ベルの・ベルから音が聞こえます, 友達から・友達の手紙
  [/^/, /^(?:光|音|声|におい|手紙|電話|連絡|返事)/, ["から", "の"]],
  // 猫又さんに・猫又さんから起こされました (not 生まれました)
  [/^/, /^[^、。]*(?<!生)[かさたなまらわばが]れ(?:ま|た|て|る)/, ["に", "から"]],
  // この旅館に・この旅館は泊まれます
  [/^/, /^(?:泊まれ|行け|入れ|乗れ|登れ|来られ)/, ["に", "は", "も"]],
  // 去年と・去年に比べて, 三と・三に五を足す, みかんと・みかんにお茶は合います
  [/^/, /^[^、。]*(?:比べ|足[さしすせそ]|合[いうえおっわ]|話をし)/, ["と", "に"]],
  // 砂の中で・中に光っています, 町で・町に家を建てる
  [/^/, /^[^、。]*(?:光|建て|売って|起こさ|勝|負け|失敗|塗|切[らりるれろっ]|使|暑い|咲|珍し|並べ|書[いかきくけこ]|置[いかきくけこ]|住|止ま|止め|座|立[ちつてっ]|休[まみむめもん]|降[らりるれろっ]|ふ[らりるれろっ]|増え|残|開[いかきくけこ]|生まれ|出[てたまる]|作[らりるれろっ])/, ["で", "に"]],
];
/** Words for a time, at the end of what stands before the particle: 金曜日は・金曜日に帰ります. */
const TIME = /(?:[年月日時分朝昼夜晩春夏秋冬]|曜日|今週|来週|先週|週末|毎週|夕方|休み|とき|ころ|ごろ|前|後|あと)$/;
/** Whether `x` says the same as `right` between the two parts of the sentence, so that it is never a wrong answer. */
const sameSense = (right: string, x: string, before: string, after: string) => {
  const pair = [right, x];
  const are = (...ps: string[]) => ps.includes(right) && ps.includes(x);
  // 村は・村の・村に・村で店が少ない: a topic with its own が after it
  const topic = pair.includes("は") && /^[^、。]+が/.test(after);
  return (
    (are("で", "と", "が", "は") && pair.includes("で") && TOGETHER.test(before)) ||
    (are("は", "に") && TIME.test(before)) ||
    // 入学することに・こととなりました
    (are("に", "と") && /こと$/.test(before) && /^な[らりるれろっ]/.test(after)) ||
    (topic && are("は", "の")) ||
    (topic && are("は", "に", "で") && /が[^、。]*(?:あ[りるっ]|い(?:ま|る|た|て|な)|多|少な)/.test(after)) ||
    // 切ったあとで・あとに・あとは・あとも
    (are("で", "に", "は", "も") && /(?:あと|後)$/.test(before)) ||
    // 友達が・友達の作った料理, 背が・背の高い人: before a noun
    (are("が", "の") && /^[^、。はがをに]*[いたるうくすつむぶぬぐ][一-鿿]/.test(after)) ||
    BY_VERB.some(([verb, ps]) => are(...ps) && verb.test(after)) ||
    BY_BOTH.some(([place, verb, ps]) => are(...ps) && place.test(before) && verb.test(after))
  );
};
/** People taken together: 家族で・家族と行く, みんなで・みんなと. */
const TOGETHER = /(?:家族|みんな|皆さん|両親|兄弟|クラス|[二三四五六七八九十]人)$/;
/** Whether, in a test, particle `x` may be as right as `right` between the two parts of the sentence. */
export const bothFit = (right: string, x: string, before: string, after: string) =>
  (STRICT_SWAPS[right] ?? []).includes(x) || (STRICT_SWAPS[x] ?? []).includes(right) || sameSense(right, x, before, after);
/** Whether, in a lesson or a review, particle `x` is as right as `right` there: 公園で and 公園に are still asked. */
export const bothRight = (right: string, x: string, before: string, after: string) =>
  (SWAPS[right] ?? []).includes(x) || (SWAPS[x] ?? []).includes(right) || sameSense(right, x, before, after);
/** Two meanings that share a word ("please", "near") could both fit a gap: never offer one against the other. */
const meaningWords = (m: string) => new Set(m.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3));
export const overlaps = (a: string, b: string) => {
  const A = meaningWords(a);
  return [...meaningWords(b)].some((w) => A.has(w));
};
/** The questions whose wrong answers are all mixed up with the right one, whichever kit made them: a lesson is put
 * together from those everyone gets and the student's own, made by two kits. */
const allNear = new WeakSet<Exercise>();
/** Words for the same thing whose meanings share no word in English: 贈り物 ("gift") and プレゼント ("present"). */
const SYNONYMS = ["ありがとう ありがとうございます ありがとうございました", "贈り物 プレゼント", "準備 用意 支度", "約束 予定", "あげる やる", "理由 訳 原因", "最近 このごろ", "やっと とうとう", "きっと 必ず", "ほとんど だいたい たいてい", "気分 気持ち", "すごい すばらしい", "言う 話す", "晩 夜", "皆さん みんな", "トイレ お手洗い", "そば 近く 横 隣"].map(
  (g) => new Set(g.split(" ")),
);
const synonyms = (a: string, b: string) => SYNONYMS.some((g) => g.has(a) && g.has(b));
/** Two pieces that are the same but for words that say the same: 準備しておきましょう, 用意しておきましょう. */
const synonymPieces = (a: string, b: string) => {
  const mine = synonymStarts(a);
  return mine.length > 0 && synonymStarts(b).some((y) => mine.some((x) => x.group === y.group && x.word !== y.word && x.rest === y.rest));
};
/** The words with synonyms that a piece starts with, and what comes after each. */
const synonymStarts = once((piece) =>
  SYNONYMS.flatMap((g, group) => [...g].flatMap((word) => (piece.startsWith(word) ? [{ group, word, rest: piece.slice(word.length) }] : []))),
);
/** Two words that could both be right where one is asked: never offered one against the other. */
export const sameMeaning = (a: Pick<BuiltWord, "label" | "meaning">, b: Pick<BuiltWord, "label" | "meaning">) =>
  overlaps(a.meaning, b.meaning) || synonyms(a.label, b.label);
export const KANJI = /[一-鿿]/;
/** How a reading's kind is named to the student. */
export const KIND_NAMES: Record<ReadingKind, string> = { on: "on'yomi", kun: "kun'yomi", mixed: "on'yomi and kun'yomi mixed", special: "a special reading of the whole word" };

/** Broader words and the words they also name: a picture of りんご is also 果物, of タクシー also 車. */
const BROADER: Record<string, string[]> = {
  果物: ["りんご", "みかん"],
  肉: ["牛肉", "とり肉"],
  食べ物: ["パン", "りんご", "みかん", "果物", "野菜", "魚", "肉", "卵", "ご飯", "カレー", "牛肉", "とり肉", "お菓子", "飴", "お弁当"],
  飲み物: ["水", "お茶", "紅茶", "コーヒー", "牛乳", "お酒"],
  お菓子: ["飴"],
  動物: ["犬", "猫", "鳥", "魚"],
  車: ["タクシー"],
  服: ["靴", "シャツ", "帽子", "靴下", "ズボン", "コート", "ネクタイ"],
  建物: ["ホテル", "家", "店", "駅", "学校", "会社", "病院", "郵便局", "お寺", "レストラン", "喫茶店", "デパート", "銀行", "八百屋"],
  店: ["八百屋", "レストラン", "喫茶店", "デパート"],
  家族: ["お父さん", "お母さん", "おじいさん", "おばあさん"],
  子供: ["男の子", "女の子"],
  男: ["男の子"],
  女: ["女の子"],
  病気: ["風邪"],
  お風呂: ["風呂", "温泉"],
  風呂: ["お風呂", "温泉"],
  トイレ: ["お手洗い"],
  お手洗い: ["トイレ"],
  ボールペン: ["ペン"],
  ペン: ["ボールペン"],
};
/** Two words one picture could both be right for (the same thing, or one the kind of the other): never offer one
 * as a wrong answer against the other. */
export const alike = (a: Pick<BuiltWord, "code" | "label" | "meaning" | "picture">, b: Pick<BuiltWord, "code" | "label" | "meaning" | "picture">) =>
  a.code === b.code ||
  (!!a.picture && a.picture === b.picture) ||
  sameMeaning(a, b) ||
  (BROADER[a.label] ?? []).includes(b.label) ||
  (BROADER[b.label] ?? []).includes(a.label);

/** Whether a text sounds different from this one: only such a one can be wrong when the sentence is heard. */
export const unlike = (ja: string) => {
  const sound = soundOf(ja);
  return (x: string) => soundOf(x) !== sound;
};

/** Where each tile of a sentence starts in its text (null if the tiles do not spell it). */
export function tileSpots(s: Pick<BuiltSentence, "ja" | "tiles">): { tile: string; at: number }[] | null {
  const spots: { tile: string; at: number }[] = [];
  let at = 0;
  for (const t of s.tiles) {
    const i = s.ja.indexOf(t, at);
    if (i < 0) return null;
    spots.push({ tile: t, at: i });
    at = i + t.length;
  }
  return spots;
}

/** Whether the sentence with `x` in place of the piece between `before` and `after` is still a right way to say it. */
export const stillRight = (s: Pick<BuiltSentence, "ja" | "accepted">, before: string, after: string, x: string) =>
  [s.ja, ...s.accepted].some((a) => plain(a) === plain(before + x + after));

/** A word in a sentence: the sentence, the word as it stands there, and where. */
/** Parts of speech a word can be swapped within, to make a wrong sentence that is still a sentence. */
const SWAPPABLE = new Set(["noun", "pronoun", "verb", "i-adjective", "na-adjective", "numeric", "pre-noun adjectival", "adverb"]);

export type InSentence = { s: BuiltSentence; mark: string; at: number };

/** する (or をする, できる) right after a noun, in any form: 相談します, 怪我をして, 説明する. */
const SURU = /^(を?)(?=し(?:ま|て|た|な|よ|ち)|する|すれ|でき|され|させ)/;

/** The ways a word can stand in a sentence: as written, its forms in this place's texts, its polite forms. */
export function waysOf(w: BuiltWord): string[] {
  const label = w.label.replace(/〜/g, "");
  const forms = wordForms(w)
    .map(([, f]) => f)
    .filter((f) => !f.includes("＋"))
    // (without its です: the highlight is the word, not the copula)
    .map((f) => f.replace(/です$/, ""));
  return [...new Set([label, ...(w.forms ?? []), ...forms])].filter(Boolean).sort((a, b) => b.length - a.length);
}

/** Where a word stands in a text (the longest way it is written there, and as a word of its own), or null. */
export function markOf(text: string, w: BuiltWord): { mark: string; at: number } | null {
  for (const way of waysOf(w)) {
    const at = wordAt(text, way);
    if (at >= 0) return { mark: way, at };
  }
  return null;
}

/** Which form of the word `mark` is (Polite, Not, Did… / Is, Is not…), or "" for the word as written. */
function formKind(w: BuiltWord, mark: string): string {
  if (mark === w.label.replace(/〜/g, "")) return "";
  for (const [kind, f] of wordForms(w)) if (f === mark || f.replace(/です$/, "") === mark) return `${kind}${f === mark ? "" : "-"}`;
  // a verb's stem, before ましょう, たい … (吹きましょう)
  const polite = wordForms(w).find(([k]) => k === "Polite")?.[1];
  if (polite && polite.slice(0, -2) === mark) return "Stem";
  return mark ? "Other" : "";
}
/** The word in that form (the same kind as formKind gives). */
function formOf(w: BuiltWord, kind: string): string | undefined {
  if (kind === "Stem") return wordForms(w).find(([k]) => k === "Polite")?.[1].slice(0, -2);
  const bare = kind.endsWith("-");
  const f = wordForms(w).find(([k]) => k === kind.replace(/-$/, ""))?.[1];
  return f && bare ? f.replace(/です$/, "") : f;
}
/** How the word as it stands is read (in kana), when it can be worked out from the word's reading. */
function readingOfMark(w: BuiltWord, mark: string): string | undefined {
  const label = w.label.replace(/〜/g, "");
  const reading = (w.reading || label).replace(/〜/g, "");
  if (mark === label) return reading;
  // 買います from 買う (かう): the kanji stem stays, the kana ending changes.
  const stem = label.slice(0, -1);
  if (mark.startsWith(stem) && reading.endsWith(label.slice(-1))) return reading.slice(0, -1) + mark.slice(stem.length);
  if (mark.startsWith(label)) return reading + mark.slice(label.length);
  return undefined;
}

export type KitContext = {
  rand: () => number;
  /** Words the student knows: the answers' company (wrong options). */
  known: BuiltWord[];
  /** Every word in scope by code (to find a sentence's words). */
  wordByCode: Map<string, BuiltWord>;
  /** Words that may be offered as a wrong word in a gap (to use, or from the place being learned). */
  isCore: (w: BuiltWord) => boolean;
  /** Particles the student has seen in sentences. */
  particles: Set<string>;
  /** Sentences the student can read: wrong tiles for building, wrong meanings. */
  sentences: BuiltSentence[];
  /** Kana not all learned yet (Kappa's Pond): no exercise that cuts a sentence or asks a kanji's reading. */
  gated: boolean;
  /** これは…です can be read: true-or-false statements about pictures. */
  koreKnown: boolean;
  /** A test: particles that often both fit are never offered against each other (STRICT_SWAPS). */
  strict?: boolean;
};

export type Kit = ReturnType<typeof makeKit>;

/** Spare tiles beside a sentence's own. */
const SPARE = 3;
/** What a sentence can have though its English does not show it (いいですね, どうもありがとう): never a spare tile. */
const UNSEEN = new Set(["ね", "よ", "よね", "な", "わ", "どうも"]);

const sameWords = (a: readonly string[], b: readonly string[]) => b.every((c) => a.includes(c)) && a.every((c) => b.includes(c));
/** Whether two sentences may say the same, so that the meaning of one is no wrong answer for the other: they are of the
 * same words and neither asks, denies or tells of the past alone, or one is given as another way to say the other. */
const saysTheSame = (a: BuiltSentence, b: BuiltSentence) =>
  (sameWords(a.words, b.words) && !saysOtherwise(a.en, b.en)) ||
  sameEnglish(a.en, b.en) ||
  (a.accepted.length > 0 && a.accepted.some((x) => plain(x) === plain(b.ja))) || (b.accepted.length > 0 && b.accepted.some((x) => plain(x) === plain(a.ja)));

/** Whether `answer` is so much longer than `other` that it is seen without reading. */
const standsOut = (answer: string, other: string) => answer.length - other.length >= 4 && other.length < answer.length * 0.7;

export function makeKit(ctx: KitContext) {
  /** Whether particle `x` may be as right as `right` between `before` and `after`: never offered as wrong. */
  const fitsToo = (right: string, x: string, before: string, after: string) =>
    (ctx.strict ? bothFit : bothRight)(right, x, before, after);
  const { rand, gated } = ctx;
  // While new words come one by one, only the words met so far (set with `only`).
  let have: Set<string> | null = null;
  const knownNow = () => (have ? ctx.known.filter((k) => have!.has(k.code)) : ctx.known);
  /** The items in a random order, the nearest to the answer first (with a little chance in it, so that the same few do
   * not come every time). */
  const nearest = <T,>(items: readonly T[], near: (x: T) => number): T[] =>
    shuffle(items, rand)
      .map((x) => ({ x, at: near(x) + 0.4 * rand() }))
      .sort((a, b) => b.at - a.at)
      .map(({ x }) => x);
  /** The answer among wrong ones of the pool; with `near`, those easily mixed up with it first. */
  const options = (answer: string, pool: string[], n = 3, near?: (x: string) => number) => {
    const apart = [...new Set(pool.filter((p) => plain(p) !== plain(answer)))];
    const mixed = near ? nearest(apart, near) : shuffle(apart, rand);
    const others = mixed.slice(0, n);
    // (the only long one among short ones gives itself away: one of them makes room for another long one)
    if (others.length === n && others.every((o) => standsOut(answer, o))) {
      const long = mixed.slice(n).find((o) => !standsOut(answer, o));
      if (long) others[n - 1] = long;
    }
    const all = shuffle([answer, ...others], rand);
    return { options: all, answer: all.indexOf(answer) };
  };
  // Words are never asked on their own: each is asked in a sentence it stands in, highlighted there (its meaning
  // is a tap away). The sentence is one the student can read that has the word — used as few times as can be —
  // or else the word's own example.
  const used = new Map<string, number>();
  const sentenceSet = new Set(ctx.sentences.map((x) => x.ja));
  const written = (piece: string) => ctx.sentences.some((x) => x.ja.includes(piece));
  // The last few sentences on the screen (noted with `shown`): a sentence just read is not asked by ear, as its
  // letters alone would give it away.
  let recent: string[] = [];
  // Questions whose wrong answers are all mixed up with the right one, and whether the last on the screen was one: the
  // next then has a wrong answer that is less so, so that such questions do not come one after another (#1089).
  let hardLast = false;
  let hardNext = false;
  /** The first three, the last of them making room for one that is not near when the question before was hard. */
  const eased = <T,>(items: readonly T[], near: (x: T) => boolean): { three: T[]; hard: boolean } => {
    const three = items.slice(0, 3);
    const far = (hardLast || hardNext) && three.length === 3 && three.every(near) ? items.slice(3).find((x) => !near(x)) : undefined;
    if (far !== undefined) three[2] = far;
    return { three, hard: three.length === 3 && three.every(near) };
  };
  const shown = (x: Exercise) => {
    const ja = x.kind === "intro" ? x.phrase.exampleJa : x.kind === "choice" ? x.prompt : "say" in x ? x.say : undefined;
    recent = [...recent, ja ?? ""].slice(-3);
    hardLast = allNear.has(x);
  };
  /** Notes the question that already stands after the one to be made, if there is one. */
  const ahead = (x: Exercise | undefined) => {
    hardNext = !!x && allNear.has(x);
  };
  /** Whether the noun stands before する (`joint` "") or をする ("を") in some sentence here: 説明します, but never 答します. */
  const doesSuru = (label: string, joint: string) =>
    ctx.sentences.some((x) => {
      const at = x.ja.indexOf(label);
      return at >= 0 && SURU.exec(x.ja.slice(at + label.length))?.[1] === joint;
    });
  // ... and only sentences readable so far.
  let readable: ((s: BuiltSentence) => boolean) | null = null;
  /** From now on, only sentences `f` can read and only the words in `words` (a set that may grow), or (null) all. */
  const only = (f: ((s: BuiltSentence) => boolean) | null, words: Set<string> | null = null) => {
    readable = f;
    have = f ? words : null;
  };
  /** The pieces and the particles of the sentences readable so far: only what has been learned is offered as wrong. */
  let allTiles: Set<string> | null = null;
  const tilesNow = () =>
    readable ? new Set(ctx.sentences.filter(readable).flatMap((x) => x.tiles)) : (allTiles ??= new Set(ctx.sentences.flatMap((x) => x.tiles)));
  const particlesNow = () => (readable ? new Set([...tilesNow()].filter((t) => ctx.particles.has(t))) : ctx.particles);
  // The sentence to ask next, when the caller has chosen it (a practice lesson, lib/lesson/practice.ts).
  let chosen: string | null = null;
  const focus = (ja: string | null) => {
    chosen = ja;
  };
  /** A sentence with the word, the word as it stands there (`mark`) and where. `ok` narrows the sentences. */
  const inSentence = (w: BuiltWord, ok?: (s: BuiltSentence) => boolean, card = false): InSentence | null => {
    const all = ctx.sentences
      .filter((x) => x.words.includes(w.code) && (!ok || ok(x)) && (!readable || readable(x)))
      .flatMap((x) => {
        const m = markOf(x.ja, w);
        return m ? [{ s: x, ...m }] : [];
      });
    const wanted = chosen ? all.find((f) => f.s.ja === chosen) : undefined;
    if (wanted) return wanted;
    // (not the sentence just on the screen, while there is another: a gap in it would only be copied; review-38)
    const others = all.filter((f) => f.s.ja !== recent.at(-1));
    const found = others.length ? others : all;
    if (found.length) {
      const fewest = Math.min(...found.map((f) => used.get(f.s.ja) ?? 0));
      const least = found.filter((f) => (used.get(f.s.ja) ?? 0) === fewest).sort((p, q) => p.s.ja.length - q.s.ja.length);
      const pick = least[Math.floor(rand() * Math.min(3, least.length))];
      used.set(pick.s.ja, fewest + 1);
      return pick;
    }
    // (the word's own example, unless it has words not met yet: content built before `uses` was kept is trusted. On
    // the word's card its grammar may be this lesson's, explained right after the new words, as the example was
    // written to show it; a question on it waits until that grammar is explained.)
    const own = { ja: w.ja, en: w.en, accepted: [], tiles: [], words: w.uses?.words ?? [w.code], grammar: w.uses?.grammar ?? [] };
    if (w.uses && readable && !readable(card ? { ...own, grammar: [] } : own)) return null;
    const m = w.ja ? markOf(w.ja, w) : null;
    return m ? { s: own, ...m } : null;
  };
  /** Other known words that could stand where the word stands (in the same form), never one that keeps it right. */
  const standIns = (w: BuiltWord, c: InSentence, n = 3, pool: BuiltWord[] = knownNow(), sameKindOnly = false) => {
    // (words that contrast are wrong for each other though their English shares a word: this week, next week. Where
    // the sentence is only made up to be heard, those stay out: it would need a recording.)
    const clash = (k: BuiltWord) => (!sameKindOnly && contrasts(w.label, k.label) ? !toldApart(w.label, k.label, c.s.en) : sameMeaning(k, w));
    const before = c.s.ja.slice(0, c.at);
    const after = c.s.ja.slice(c.at + c.mark.length);
    const kind = formKind(w, c.mark);
    // Only a word of the same part of speech can stand in (a noun for a noun, a verb for a verb…), and not set
    // phrases or suffixes: anything else would make a sentence no one says.
    if (!SWAPPABLE.has(w.pos ?? "")) return [];
    // A form the word's card does not have (吹い of 吹いて, 高く): another word's dictionary form would not fit
    // there (吹くて). A verb stem only before ます／たい, where every verb's stem fits (not before て: 吹いて).
    if (kind === "Other" && wordForms(w).length) return [];
    if (kind === "Stem" && !/^(ま[すせしょ]|た[いくか]|なが)/.test(after)) return [];
    // (before する, only nouns seen with it: 答します is no word, and 訳します is another one, 訳す)
    const suru = w.pos === "noun" ? SURU.exec(after)?.[1] : undefined;
    // (when only words of the same sort can stand in, the others are left out first: their forms need no working out)
    const near = sameKindOnly ? pool.filter((k) => !!w.category && k.category === w.category && sameSort(w.label, k.label)) : pool;
    const forms = near
      .filter((k) => suru === undefined || doesSuru(k.label, suru))
      .filter((k) => k.code !== w.code && k.pos === w.pos && !k.label.includes("〜") && !clash(k) && (!kind || kind === "Other" || formKind(k, formOf(k, kind) ?? "") === kind))
      .map((k) => ({ k, f: kind && kind !== "Other" ? formOf(k, kind) : k.label }))
      .filter((x): x is { k: BuiltWord; f: string } => !!x.f && x.f !== c.mark && !stillRight(c.s, before, after, x.f) && couldSay(w, x.k, before, x.f, after));
    // (a heard sentence must still make sense with the stand-in — a date for a date, a book for a book — or it
    // gives itself away before it is heard: 本に日本に来ました, 私の一日も六月です. A category can hold different sorts:
    // 丸い石 and 丸い森)
    if (sameKindOnly) return shuffle(forms, rand).filter((x, i, all) => all.findIndex((y) => y.f === x.f) === i).slice(0, n);
    return nearest(forms, (x) => wordNear(w, x.k))
      .filter((x, i, all) => all.findIndex((y) => y.f === x.f) === i)
      .slice(0, n);
  };

  /** How near another sentence is to this one: words in common, words mixed up with its own (この傘・その傘), the same
   * words said another way (行きます・行きません), about the same length. */
  const sentenceNear = (s: Pick<BuiltSentence, "ja" | "words" | "grammar">) => {
    const own = new Set(s.words);
    const mine = [...own].flatMap((c) => ctx.wordByCode.get(c) ?? []);
    const seen = new Map<string, number>();
    return (x: Pick<BuiltSentence, "ja" | "words" | "grammar">) => {
      const theirs = new Set(x.words);
      let common = 0;
      let mixed = 0;
      for (const c of theirs) {
        if (own.has(c)) common++;
        else {
          let m = seen.get(c);
          if (m === undefined) {
            const k = ctx.wordByCode.get(c);
            seen.set(c, (m = k ? Math.max(0, ...mine.map((w) => wordNear(w, k))) : 0));
          }
          mixed += m >= 3 ? 0.9 : m === 2 ? 0.5 : 0;
        }
      }
      return (2 * (common + mixed)) / (own.size + theirs.size || 1) - Math.min(0.5, Math.abs(x.ja.length - s.ja.length) / 20);
    };
  };
  /** What a sentence means among what sentences near it mean, never one that says the same. */
  const meanings = (s: BuiltSentence, pool: readonly BuiltSentence[], more: readonly string[] = []) => {
    const near = sentenceNear(s);
    const at = new Map<string, number>();
    for (const x of pool) {
      if (x.ja === s.ja || saysTheSame(s, x)) continue;
      at.set(x.en, Math.max(at.get(x.en) ?? -1, near(x)));
    }
    return options(s.en, at.size >= 3 ? [...at.keys()] : [...at.keys(), ...more.filter((en) => !sameEnglish(en, s.en))], 3, (en) => at.get(en) ?? -1);
  };

  /** What the word means, asked without a sentence. */
  const meaningAlone = (w: BuiltWord): Exercise => {
    const others = knownNow().filter((k) => k.code !== w.code && (contrasts(w.label, k.label) || !sameMeaning(k, w)));
    const near = new Map(others.map((k) => [k.meaning, wordNear(w, k)] as const));
    const o = options(w.meaning, others.map((k) => k.meaning), 3, (m) => near.get(m) ?? 0);
    return { kind: "choice", label: "What does this mean?", prompt: w.label, promptJa: true, say: wordSpeechText(w.label), options: o.options, optionsJa: false, answer: o.answer, ...readingsOf([w]) };
  };
  /** What the sentence means (the word highlighted in it). */
  const meaningOf = (w: BuiltWord): Exercise => {
    const c = inSentence(w);
    if (!c) {
      return meaningAlone(w);
    }
    // (wrong meanings: other readable sentences', and when there are few, known words' example sentences')
    const o = meanings(c.s, ctx.sentences.filter((x) => !readable || readable(x)), knownNow().filter((k) => k.en && k.code !== w.code).map((k) => k.en));
    return { kind: "choice", label: "What does this mean?", prompt: c.s.ja, promptJa: true, mark: c.mark, say: c.s.ja, options: o.options, optionsJa: false, answer: o.answer };
  };
  /** The word missing from its sentence, the English telling which (and a picture when there is one). */
  const gapOf = (w: BuiltWord, withPicture: boolean): Exercise | null => {
    // (a suffix such as 〜個 is not a word to put in alone)
    if (gated || w.label.includes("〜")) return null;
    const c = inSentence(w);
    if (!c) return null;
    const { three, hard } = eased(standIns(w, c, Infinity), (x) => wordNear(w, x.k) >= 3);
    const others = three.map((x) => x.f);
    if (others.length < 2) return null;
    const all = shuffle([c.mark, ...others], rand);
    const x: Exercise = {
      kind: "fill",
      before: c.s.ja.slice(0, c.at),
      after: c.s.ja.slice(c.at + c.mark.length),
      en: c.s.en,
      options: all,
      answer: all.indexOf(c.mark),
      say: c.s.ja,
      ...(withPicture && w.picture ? { picture: w.picture } : {}),
    };
    if (hard) allNear.add(x);
    return x;
  };
  const wordFor = (w: BuiltWord): Exercise => gapOf(w, false) ?? meaningOf(w);
  /** The sentence with other words (at most `n` tried) in the word's place, those that make sense. */
  const swapped = (w: BuiltWord, c: InSentence, n: number): string[] => {
    const before = c.s.ja.slice(0, c.at);
    const after = c.s.ja.slice(c.at + c.mark.length);
    // (a sentence that says the word twice — 島の歴史はみかんの歴史です — is right only with the same word in both places)
    if ((before + after).includes(c.mark)) return [];
    // (りんごは果物です: パンは果物です is known to be wrong before it is heard)
    const onlyWritten = w.pos === "verb" || w.pos?.endsWith("adjective") || commonKnowledge(c.mark, before, after);
    // A verb or an adjective of the same kind still may not fit its subject or object (春に花が話します, 鉛筆は寒いです):
    // only sentences the content has. A noun must go with the words beside it. Too few, and the caller takes other
    // sentences with the word.
    return standIns(w, c, n, knownNow(), true)
      .filter((x) => (onlyWritten ? sentenceSet.has(before + x.f + after) : goesWith(x.f, before, after, written)))
      .map((x) => before + x.f + after);
  };
  /** Every sentence `otherSentences` could ever make from these words and sentences. The student hears one when it is
   * tapped, so each needs a recording (lib/lesson/made-up.ts). */
  const everySwapped = (): string[] => {
    const out = new Set<string>();
    for (const w of ctx.known) {
      const own = w.ja ? [{ ja: w.ja, en: w.en, accepted: [], tiles: [], words: [w.code], grammar: [] }] : [];
      for (const s of [...ctx.sentences.filter((x) => x.words.includes(w.code)), ...own]) {
        const m = markOf(s.ja, w);
        if (m) for (const ja of swapped(w, { s, ...m }, Infinity)) out.add(ja);
      }
    }
    return [...out];
  };
  /** Wrong sentences for a word's sentence: the same sentence with other words in the word's place — or, while
   * kana are being learned (no sentence is cut then), other sentences the student can read. When the sentence is only
   * `heard`, never one that sounds the same (この橋・この箸). */
  const otherSentences = (w: BuiltWord, c: InSentence, heard = false) => {
    const apart = heard ? unlike(c.s.ja) : () => true;
    if (gated) return shuffle([...new Set(ctx.sentences.filter((x) => x.ja !== c.s.ja && (!readable || readable(x))).map((x) => x.ja))], rand).filter(apart).slice(0, 3);
    return swapped(w, c, 30).filter(apart).slice(0, 3);
  };
  /** Hear the sentence; pick it among the same sentence with other words in the word's place — or, when too few of
   * those make sense, other sentences with the same word, so that hearing the word is not enough. */
  const hear = (w: BuiltWord): Exercise => {
    const c = inSentence(w, (s) => !recent.includes(s.ja));
    if (c && recent.includes(c.s.ja)) return wordFor(w);
    let others = c ? otherSentences(w, c, true) : [];
    if (c && others.length < 2 && !gated) {
      const same = ctx.sentences.filter((x) => x.words.includes(w.code) && !others.includes(x.ja) && unlike(c.s.ja)(x.ja) && Math.abs(x.ja.length - c.s.ja.length) <= 6 && (!readable || readable(x)));
      const near = sentenceNear(c.s);
      others = [...new Set([...others, ...nearest(same, near).map((x) => x.ja)])].slice(0, 3);
    }
    if (!c || others.length < 2) return meaningOf(w);
    const all = shuffle([c.s.ja, ...others], rand);
    return { kind: "listen", say: c.s.ja, options: all, answer: all.indexOf(c.s.ja), meaning: c.s.en };
  };
  /** "Which one is X?" with three other known words' pictures (pictures go with single words). */
  const pictureOf = (w: BuiltWord): Exercise | null => {
    if (!w.picture) return null;
    const seenPics = new Set([w.picture]);
    const others = nearest(knownNow().filter((k) => k.picture && !alike(k, w)), (k) => wordNear(w, k)).filter((k) => !seenPics.has(k.picture!) && seenPics.add(k.picture!));
    if (others.length < 3) return null;
    const all = shuffle([w, ...others.slice(0, 3)], rand);
    return { kind: "picture", prompt: w.label, say: wordSpeechText(w.label), options: all.map((k) => k.picture!), meanings: all.map((k) => k.meaning), answer: all.indexOf(w), ...readingsOf([w]) };
  };
  /** "What is this?" with a picture and four Japanese words. */
  const wordOfPicture = (w: BuiltWord): Exercise | null => {
    if (!w.picture) return null;
    const wrong = knownNow().filter((k) => !alike(k, w));
    const near = new Map(wrong.map((k) => [k.label, wordNear(w, k)] as const));
    const o = options(w.label, wrong.map((k) => k.label), 3, (l) => near.get(l) ?? 0);
    if (o.options.length < 3) return null;
    return { kind: "choice", label: "What is this?", prompt: "", promptJa: true, picture: w.picture, sayAfter: w.label, options: o.options, optionsJa: true, answer: o.answer, correct: `${w.label} — ${w.meaning}`, ...readingsOf([...knownNow().filter((k) => o.options.includes(k.label)), w]) };
  };
  /** "How do you read the highlighted word?" for a word written in kanji, in its sentence. */
  const readingOf = (w: BuiltWord): Exercise | null => {
    if (gated) return null;
    if (!KANJI.test(w.label) || w.reading === w.label) return null;
    const c = inSentence(w, (x) => x.ja.includes(w.label));
    if (!c || c.mark !== w.label) return null;
    // (not where the furigana, shown once answered, would read it another way than the answer: 入口 is いりくち in the
    // syllabus and いりぐち in the furigana)
    const at = c.at;
    const furigana = rubySlice(c.s.ja, at, at + c.mark.length);
    if (furigana.some((p) => p.ruby) && furigana.map((p) => p.ruby ?? p.text).join("") !== w.reading) return null;
    // The same kanji read as in another word the student has met (一人: ひとり, not いちにん as 一日 いちにち): the
    // wrong readings are the ones a learner would really give. Which is on'yomi and which kun'yomi shows once answered.
    const metWord = (from: string) => knownNow().find((k) => k.code !== w.code && (k.label === from || `${k.label}:${k.reading}` === from));
    const traps = (w.kanjiReading?.traps ?? []).flatMap((t) => {
      const k = metWord(t.from);
      return k && t.reading !== w.reading ? [{ ...t, word: k }] : [];
    });
    if (w.kanjiReading && traps.length) {
      const all = shuffle([w.reading, ...traps.map((t) => t.reading)], rand);
      const note = [
        `${w.reading} is ${KIND_NAMES[w.kanjiReading.kind]}.`,
        ...traps.map((t) => `${t.reading} would be ${KIND_NAMES[t.kind]}, as in ${t.word.label} (${t.word.reading}).`),
      ].join(" ");
      return { kind: "choice", label: "Which reading is right here?", prompt: c.s.ja, promptJa: true, mark: c.mark, sayAfter: c.s.ja, options: all, optionsJa: true, answer: all.indexOf(w.reading), correct: `${w.label} — ${w.reading}`, asksReading: true, note };
    }
    // (not another reading of the same letters: 一日 is いちにち and ついたち)
    const others = knownNow().filter((k) => KANJI.test(k.label) && k.reading !== k.label && k.label !== w.label);
    const near = new Map(others.map((k) => [k.reading, readingNear(w.reading, k.reading) + (sharesKanji(w.label, k.label) ? 1 : 0)] as const));
    const o = options(w.reading, others.map((k) => k.reading), 3, (r) => near.get(r) ?? 0);
    if (o.options.length < 3) return null;
    return { kind: "choice", label: "How do you read the highlighted word?", prompt: c.s.ja, promptJa: true, mark: c.mark, sayAfter: c.s.ja, options: o.options, optionsJa: true, answer: o.answer, correct: `${w.label} — ${w.reading}`, asksReading: true };
  };
  /** Type the word missing from its sentence (the English and a picture tell which). */
  const typeOf = (w: BuiltWord): Exercise | null => {
    if (gated || w.label.includes("〜") || /[A-Za-z0-9０-９]/.test(w.label)) return null;
    const c = inSentence(w);
    if (!c) return null;
    const reading = readingOfMark(w, c.mark);
    const before = c.s.ja.slice(0, c.at);
    const after = c.s.ja.slice(c.at + c.mark.length);
    // (what else may stand in the gap: the sentence's other right answers that differ only there, ください and
    // おねがいします; review of #1018)
    const others = c.s.accepted
      .filter((a) => a.length > before.length + after.length && a.startsWith(before) && a.endsWith(after))
      .flatMap((a) => {
        const end = a.length - after.length;
        return [a.slice(before.length, end), rubySlice(a, before.length, end).map((p) => p.ruby ?? p.text).join("")];
      });
    return {
      kind: "type",
      prompt: c.s.en,
      before,
      after,
      ...(w.picture ? { picture: w.picture } : {}),
      answers: [...new Set([c.mark, reading, ...others].filter((x): x is string => !!x))],
      show: reading && reading !== c.mark ? `${c.mark}（${reading}）` : c.mark,
      say: c.s.ja,
    };
  };
  /** Hear the sentence and type the word missing from it. */
  const listenTypeOf = (w: BuiltWord): Exercise | null => {
    const t = typeOf(w);
    if (!t || t.kind !== "type") return null;
    // (only the word that is heard)
    const said = t.say.slice(t.before?.length ?? 0, t.say.length - (t.after?.length ?? 0));
    const reading = readingOfMark(w, said);
    return { ...t, answers: [...new Set([said, reading].filter((x): x is string => !!x))], listen: true };
  };
  /** The English of a sentence: pick its Japanese among the same sentence with other words in the word's place. */
  const sentenceFor = (w: BuiltWord): Exercise => {
    const c = inSentence(w);
    const others = c ? otherSentences(w, c) : [];
    if (!c || others.length < 2) return meaningOf(w);
    const all = shuffle([c.s.ja, ...others], rand);
    return { kind: "choice", label: "How do you say this?", prompt: c.s.en, promptJa: false, options: all, optionsJa: true, answer: all.indexOf(c.s.ja), sayAfter: c.s.ja };
  };

  /** The sentence with one tile missing: a particle, or one of its words (then the English tells which). `these`: only
   * at one of these particles. */
  const fillOf = (s: BuiltSentence, want: "particle" | "word", these: ReadonlySet<string> = PARTICLES): Exercise | null => {
    if (gated) return null;
    const spots = tileSpots(s);
    if (!spots) return null;
    const labels = new Map(s.words.map((c) => [ctx.wordByCode.get(c)?.label, c] as const));
    const fits = spots.filter((sp, i) => (want === "particle" ? i > 0 && these.has(sp.tile) : labels.has(sp.tile) && !sp.tile.includes("〜")));
    if (!fits.length) return null;
    const spot = fits[Math.floor(rand() * fits.length)];
    const before = s.ja.slice(0, spot.at);
    const after = s.ja.slice(spot.at + spot.tile.length);
    const own = new Set(s.tiles);
    const asked = ctx.wordByCode.get(labels.get(spot.tile) ?? "");
    const nearTo = new Map<string, number>();
    const pool =
      want === "particle"
        ? [...particlesNow()].filter((x) => !fitsToo(spot.tile, x, before, after))
        : knownNow()
            .filter((k) => ctx.isCore(k) && !k.label.includes("〜") && (!asked || (contrasts(asked.label, k.label) ? toldApart(asked.label, k.label, s.en) : !sameMeaning(k, asked))) && (!asked || couldSay(asked, k, before, k.label, after)))
            .map((k) => {
              if (asked) nearTo.set(k.label, wordNear(asked, k));
              return k.label;
            })
            .filter((x) => !own.has(x));
    const { three: others, hard } = eased(nearest([...new Set(pool.filter((x) => x !== spot.tile && !stillRight(s, before, after, x)))], (x) =>
      want === "particle" ? particleNear(spot.tile, x) : (nearTo.get(x) ?? 0),
    ), (x) => (nearTo.get(x) ?? 0) >= 3);
    if (others.length < 2) return null;
    const all = shuffle([spot.tile, ...others], rand);
    const x: Exercise = { kind: "fill", before, after, en: s.en, options: all, answer: all.indexOf(spot.tile), say: s.ja };
    if (hard) allNear.add(x);
    return x;
  };

  /** "これは X です。" under a picture: true or not? (Once これ is known; half the time it names another word.) */
  const trueFalseOf = (w: BuiltWord): Exercise | null => {
    // (これは X です names a thing: nouns only)
    const isThing = (k: BuiltWord) => !k.pos || k.pos === "noun";
    if (!w.picture || !ctx.koreKnown || !isThing(w)) return null;
    const others = knownNow().filter((k) => k.picture && isThing(k) && !alike(k, w) && !k.label.includes("〜"));
    const named = rand() < 0.5 || !others.length ? w : nearest(others, (k) => wordNear(w, k))[0];
    const statement = `これは${named.label}です。`;
    const yes = named === w;
    return {
      kind: "truefalse",
      picture: w.picture,
      statement,
      answer: yes,
      correct: yes ? `True — ${w.label} is “${w.meaning}”.` : `False — this is ${w.label} (${w.meaning}).`,
      say: statement,
      mark: named.label,
    };
  };
  /** The same sentence with a wrong particle: tap it. */
  const spotOf = (s: BuiltSentence): Exercise | null => {
    if (gated) return null;
    const spots = tileSpots(s);
    if (!spots) return null;
    const fits = spots.map((sp, i) => ({ ...sp, i })).filter((sp) => sp.i > 0 && PARTICLES.has(sp.tile));
    if (!fits.length) return null;
    const spot = fits[Math.floor(rand() * fits.length)];
    const before = s.ja.slice(0, spot.at);
    const after = s.ja.slice(spot.at + spot.tile.length);
    const wrongs = [...particlesNow()].filter(
      (x) => x !== spot.tile && !fitsToo(spot.tile, x, before, after) && !stillRight(s, before, after, x),
    );
    if (!wrongs.length) return null;
    const wrong = nearest(wrongs, (x) => particleNear(spot.tile, x))[0];
    const parts: { text: string; tile: boolean }[] = [];
    let cursor = 0;
    let wrongIndex = -1;
    spots.forEach((sp, k) => {
      if (sp.at > cursor) parts.push({ text: s.ja.slice(cursor, sp.at), tile: false });
      if (k === spot.i) wrongIndex = parts.length;
      parts.push({ text: k === spot.i ? wrong : sp.tile, tile: true });
      cursor = sp.at + sp.tile.length;
    });
    if (cursor < s.ja.length) parts.push({ text: s.ja.slice(cursor), tile: false });
    return { kind: "spot", parts, wrong: wrongIndex, right: spot.tile, en: s.en, say: s.ja };
  };
  /** "Which one doesn't belong?": three known words of one kind and one of another (and the four words). */
  const oddOneOut = (): { x: Exercise; words: BuiltWord[] } | null => {
    const byKind = new Map<string, BuiltWord[]>();
    for (const k of knownNow()) if (k.category) byKind.set(k.category, [...(byKind.get(k.category) ?? []), k]);
    const kinds = shuffle([...byKind.keys()].filter((c) => byKind.get(c)!.length >= 3), rand);
    for (const main of kinds) {
      const others = shuffle([...byKind.keys()].filter((c) => c !== main), rand);
      if (!others.length) continue;
      const odd = shuffle(byKind.get(others[0])!, rand)[0];
      const three = shuffle(byKind.get(main)!, rand).slice(0, 3);
      const all = shuffle([...three, odd], rand);
      const x: Exercise = {
        kind: "choice",
        label: "Which one doesn't belong?",
        prompt: "",
        promptJa: false,
        options: all.map((w) => w.label),
        optionsJa: true,
        answer: all.indexOf(odd),
        correct: `${odd.label} (${odd.meaning}) — the others are ${main}`,
        ...readingsOf(all),
      };
      return { x, words: all };
    }
    return null;
  };
  /** A picture and three or four sentences: which one goes with it? (Each sentence names one pictured word.) */
  const sentenceForPicture = (sentences: BuiltSentence[]): { x: Exercise; s: BuiltSentence } | null => {
    // Grouped by picture, not by word: two words can share one picture (肉 and 牛肉).
    const pictureOfCode = new Map(knownNow().filter((k) => k.picture).map((k) => [k.code, k.picture!] as const));
    const groups = new Map<string, BuiltSentence[]>();
    for (const x of sentences) {
      const pics = [...new Set(x.words.flatMap((c) => (pictureOfCode.has(c) ? [pictureOfCode.get(c)!] : [])))];
      if (pics.length === 1) groups.set(pics[0], [...(groups.get(pics[0]) ?? []), x]);
    }
    const codes = shuffle([...groups.keys()], rand);
    if (codes.length < 3) return null;
    // (the other sentences' pictured words must not also fit the picture: 果物 under a picture of りんご)
    const wordsOf = (pic: string) => knownNow().filter((k) => k.picture === pic);
    const target0 = codes[0];
    const rest = codes.slice(1).filter((c) => !wordsOf(c).some((a) => wordsOf(target0).some((b) => alike(a, b))));
    if (rest.length < 2) return null;
    const picked = [target0, ...rest.slice(0, 3)].map((c) => ({ c, x: shuffle(groups.get(c)!, rand)[0] }));
    const target = picked[0];
    const all = shuffle(picked, rand);
    const x: Exercise = {
      kind: "choice",
      label: "Which sentence goes with the picture?",
      prompt: "",
      promptJa: true,
      picture: target.c,
      sayAfter: target.x.ja,
      options: all.map((p) => p.x.ja),
      optionsJa: true,
      answer: all.indexOf(target),
      correct: `${target.x.ja} — ${target.x.en}`,
    };
    return { x, s: target.x };
  };
  /** What a sentence means, from the meanings of other readable sentences: those near it, so that reading one word is
   * not enough. */
  const sentenceMeaning = (s: BuiltSentence, heard = false): Exercise => {
    // (`heard`: nor the meaning of a sentence that sounds the same)
    const o = meanings(s, heard ? ctx.sentences.filter((x) => x === s || unlike(s.ja)(x.ja)) : ctx.sentences);
    return { kind: "choice", label: "What does this mean?", prompt: s.ja, promptJa: true, say: s.ja, options: o.options, optionsJa: false, answer: o.answer };
  };
  /** What a sentence means when it is only heard: its text comes with the answer. (One line, in the voice every
   * sentence is recorded in.) */
  const heardMeaning = (s: BuiltSentence): Exercise | null => {
    const x = sentenceMeaning(s, true);
    return x.kind === "choice" ? { kind: "comprehend", lines: [{ name: "you", side: "a", ja: s.ja, en: s.en }], question: "What does it mean?", options: x.options, answer: x.answer } : null;
  };
  /** The known words by the ways they stand in a sentence, and in what form: to tell what word a piece is. */
  let pieceWords: Map<string, { w: BuiltWord; form: string }> | null = null;
  const wordOfPiece = (tile: string) => {
    if (!pieceWords) {
      pieceWords = new Map();
      for (const w of ctx.known)
        for (const way of waysOf(w)) {
          const kind = formKind(w, way);
          // (a form its card does not have goes by its last letter: 開けて・閉めて)
          if (!pieceWords.has(way)) pieceWords.set(way, { w, form: kind === "Other" ? way.slice(-1) : kind });
        }
    }
    return pieceWords.get(tile) ?? pieceWords.get(bareOf(tile).bare);
  };
  /** How easily a spare piece is mixed up with one of the sentence's own (0: not at all), or null when it could be as
   * right there. With `en` null the sentence is heard, and the ear tells them apart. */
  const pieceNear = (tile: string, x: string, en: string | null, asks: boolean): number | null => {
    if (otherForm(tile, x, en, asks)) return 2.5;
    const a = bareOf(tile);
    const b = bareOf(x);
    if (en !== null && synonymPieces(a.bare, b.bare)) return null;
    if (piecesContrast(tile, x)) return en === null || toldApart(a.bare, b.bare, en) ? (points(a.bare) ? 3.5 : 3) : null;
    const p = wordOfPiece(tile);
    const q = p && wordOfPiece(x);
    if (!p || !q || p.w.code === q.w.code) {
      // (the same word in a form the English may not tell apart: 行く・行きます, わかります・わかりました)
      return p && q && en !== null ? null : 0;
    }
    if (contrasts(p.w.label, q.w.label)) return en !== null && !toldApart(p.w.label, q.w.label, en) ? null : p.form === q.form && a.end === b.end ? 3 : 0;
    if (en !== null && alike(p.w, q.w)) return null;
    return p.form === q.form && a.end === b.end ? wordNear(p.w, q.w) : 0;
  };
  /** Build the sentence from its tiles and a few spare ones (heard instead of read with `heard`), those mixed up with its
   * own first: それ and どれ beside これ, 来ます beside 行きます. A spare tile never makes a second right answer: へ beside に
   * (町に行きます・町へ行きます), は or も where nothing is the topic yet, ね, or それ beside あれ when the English is only
   * "that"; and when the sentence is heard, a tile that sounds like one of its own (誰・だれ, 雨・飴). The rest holds
   * for a heard one too: with the sound off, its English is shown instead (components/play/player.tsx). */
  const build = (s: BuiltSentence, heard: boolean): Exercise => {
    const own = new Set(s.tiles.map(plain));
    const spots = tileSpots(s);
    const sounds = new Set(!heard ? [] : spots ? spots.map((t) => soundOf(s.ja, t.at, t.at + t.tile.length)) : s.tiles.map((t) => soundOf(t)));
    const en = heard ? null : s.en;
    const asks = own.has("か");
    /** How near a particle is to the sentence's own ones, or null when it is right in one's place. */
    const particleAt = (x: string): { near: number; of: number } | null => {
      if ((x === "は" || x === "も" || x === "が") && !own.has("は")) return null;
      let best = { near: 0, of: -1 };
      for (const [i, t] of (spots ?? s.tiles.map((tile) => ({ tile, at: -1 }))).entries()) {
        if (!PARTICLES.has(t.tile)) continue;
        const [before, after] = t.at < 0 ? ["", ""] : [s.ja.slice(0, t.at), s.ja.slice(t.at + t.tile.length)];
        if (fitsToo(t.tile, x, before, after)) return null;
        if (particleNear(t.tile, x) > best.near) best = { near: particleNear(t.tile, x), of: i };
      }
      return heard ? { near: Math.max(0, ...s.tiles.map((t) => particleNear(t, x))), of: s.tiles.findIndex((t) => particleNear(t, x) === 2) } : best;
    };
    const spare: { t: string; near: number; of: number }[] = [];
    for (const t of tilesNow()) {
      if (own.has(plain(t)) || (heard && sounds.has(soundOf(t)))) continue;
      if (PARTICLES.has(t)) {
        const p = !(t === "へ" && own.has("に")) && !(t === "に" && own.has("へ")) && particleAt(t);
        if (p) spare.push({ t, near: p.near ? 1.2 + p.near / 2 : 0, of: p.of });
        continue;
      }
      if (UNSEEN.has(t)) continue;
      let best: { near: number; of: number } | null = { near: 0, of: -1 };
      for (const [i, mine] of s.tiles.entries()) {
        const near = pieceNear(mine, t, en, asks);
        if (near === null || (heard && pieceNear(mine, t, s.en, asks) === null)) {
          best = null;
          break;
        }
        if (near > best.near) best = { near, of: i };
      }
      if (best) spare.push({ t, ...best });
    }
    // One after another, the nearest first; each that is taken makes the others for the same piece a little less near,
    // so that more than one piece has to be thought about.
    const order = nearest(spare, (x) => x.near);
    const taken: typeof spare = [];
    const isNear = (x: (typeof spare)[number]) => x.near >= 2.5;
    while (taken.length < SPARE && order.length) {
      const less = (x: (typeof spare)[number]) => (x.near ? x.near - 0.8 * taken.filter((y) => y.of === x.of).length : 0) - (PARTICLES.has(x.t) && taken.some((y) => PARTICLES.has(y.t)) ? 3 : 0);
      const next = order.reduce((a, b) => (less(b) > less(a) + 1e-9 ? b : a));
      order.splice(order.indexOf(next), 1);
      taken.push(next);
    }
    const { three, hard } = eased([...taken, ...order], isNear);
    const x: Exercise = { kind: "build", en: s.en, tiles: shuffle([...s.tiles, ...three.map((y) => y.t)], rand), answer: s.ja, accepted: [s.ja, ...s.accepted], ...(heard ? { say: s.ja } : {}) };
    if (hard) allNear.add(x);
    return x;
  };

  return {
    options,
    only,
    meaningAlone,
    focus,
    shown,
    ahead,
    copied: (x: Exercise) => x.kind === "fill" && x.say === recent.at(-1), // a gap in the sentence just on the screen, whole
    inSentence,
    sentenceFor,
    meaningOf,
    wordFor,
    hear,
    pictureOf,
    wordOfPicture,
    readingOf,
    typeOf,
    listenTypeOf,
    fillOf,
    trueFalseOf,
    spotOf,
    oddOneOut,
    sentenceForPicture,
    sentenceMeaning,
    meanings,
    sentenceNear,
    nearest,
    heardMeaning,
    build,
    everySwapped,
  };
}
