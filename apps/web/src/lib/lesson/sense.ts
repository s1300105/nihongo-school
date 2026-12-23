/**
 * What a word can stand for another word next to: for wrong answers that are wrong because of what is asked, and not
 * because no one could say them (昨日、友達が来ます; 大学生は町にあります; 階段を寝ます). Lists of N5 and N4 words, by
 * how they are written in the syllabus. A word in none of them is not held back: add it here when it should be.
 */
const list = (s: string) => s.trim().split(/\s+/);
const sorts = (all: Record<string, string>) => new Map(Object.entries(all).flatMap(([sort, words]) => list(words).map((w) => [w, sort] as const)));

/** Words of one category (categories.json) that are different sorts of thing: 会議 and 社長 are both "at work". */
const SORT = sorts({
  person: `人 学生 先生 外国人 留学生 友達 おまわりさん 警官 医者 生徒 男 女 大人 子供 男の子 女の子 家族 お父さん お母さん 兄 姉 弟 妹 両親 兄弟
    お兄さん お姉さん おじいさん おばあさん おじさん おばさん 奥さん 店員 一人 二人 大勢 皆さん みんな 私 あなた 誰か 社長 公務員 課長 部長 運転手
    高校生 大学生 先輩 校長 市民 客 女性 男性 親 祖父 祖母 夫 妻 息子 娘 家内 御主人 お嬢さん 君 僕 彼 彼女 彼ら 子
    アナウンサー お金持ち 金持ち 歯医者`,
  baby: "あかちゃん",
  thief: "泥棒",
  animal: "動物 犬 猫 鳥 ペット 虫 小鳥",
  place: `病院 部屋 台所 廊下 玄関 庭 温泉 山 川 池 海 海岸 林 森 島 湖 空港 飛行場 駐車場 ガソリンスタンド 受付 事務所 会議室 小学校 中学校 高校 講堂`,
  sky: "空 雲 月 星",
  doing: "会議 卒業 入学 試験 予習 復習 注射 お見舞い 入院 退院 交通 説明 相談 返事 水泳 テニス 踊り 柔道",
  event: "お祭り 花見 コンサート 展覧会 祭り 花火 台風 地震 火事 事故",
  shuts: "押し入れ 引き出し 窓 ドア 戸 門",
  heating: "暖房 冷房 ストーブ 電気",
  illness: "熱 病気 風邪",
  wound: "怪我",
  liking: "趣味",
  news: "天気予報",
  spot: "屋上 売り場 レジ",
  way: "道 橋",
  town: "町 村",
  door: "入口 出口 トイレ お手洗い",
  seat: "いす",
  table: "机 テーブル",
  vase: "花瓶",
  bed: "ベッド 布団",
  shelf: "本棚 冷蔵庫 棚",
  floor: "畳",
  mirror: "鏡",
  wall: "壁",
  sport: "スポーツ",
  guitar: "ギター",
  tv: "テレビ",
  meaning: "意味 言葉",
  rain: "雨 雪 風",
  shoes: "靴 靴下 サンダル",
  underwear: "下着",
  small: "アクセサリー 指輪 手袋 ハンドバッグ",
  stuff: "味噌 米 ジャム",
  corner: "隅",
  soon: "もうすぐ そろそろ",
  next: "今度",
  someday: "将来",
  roughly: "だいたい",
  subject: "経済 政治 法律 文学 歴史 科学 数学 地理",
  language: "文法 発音",
  written: "リポート 日記 翻訳",
  reason: "原因 理由 訳",
  opinion: "意見 答",
  blood: "血",
  change: "おつり",
  goods: "品物",
  world: "世界",
  country: "アメリカ",
  thread: "糸",
  hall: "会場",
  promise: "約束",
  plan: "計画 予定",
  lab: "研究室",
  ride: "乗り物",
  train: "汽車 特急 急行",
  sand: "砂",
});
const sortOf = (label: string) => SORT.get(label) ?? "";
/** Whether two words are the same sort of thing (a person for a person, a place for a place). */
export const sameSort = (a: string, b: string) => sortOf(a) === sortOf(b);
const lives = (label: string) => ["person", "baby", "thief", "animal"].includes(sortOf(label));

const PAST = new Set(list("昨日 おととい 先週 先月 去年 おととし 昨夜 今朝 さっき このあいだ 昔"));
const FUTURE = new Set(list("明日 あさって 来週 来月 来年 さ来週 さ来月 さ来年 今晩 今夜 今度 もうすぐ そろそろ 将来"));
const TIME_NEXT = /^の(?:午前|午後|朝|昼|夕方|夜|晩|.曜日|[一二三四五六七八九十]+時)/; // (明日の朝 is one time)
const NO_NO = new Set(list("もうすぐ そろそろ さっき"));
/** A sentence whose last verb (or です) is past: 行きました。 来ましたか。 雨でしたよ。 */
const PAST_END = /(?:た|んだ|いだ)(?:です|んです)?[かねよがの]*[。、！？!?」]*$/;

/** Verbs that take no object with を. */
const NO_OBJECT = new Set(
  list(`行く 来る 帰る 始まる 終わる かかる 乗る 着く ある いる 入る 並ぶ 開く 起きる 働く 勤める 遊ぶ 会う 降る 曇る 晴れる 吹く 咲く わかる 違う 住む
    立つ 座る 鳴く 生まれる 止まる 疲れる 困る 死ぬ 閉まる できる 寝る 要る 消える なる 急ぐ 込む 見つかる 間に合う 遅れる 戻る 見える 聞こえる
    驚く 光る 似る 笑う 滑る ぬれる 乾く 降り出す 引っ越す 移る 別れる 壊れる 割れる 倒れる 汚れる 落ちる 折れる 変わる 残る 冷える 空く 生きる
    亡くなる 決まる 済む 暮れる 揺れる 足りる 逃げる 増える なくなる 上がる 下がる 鳴る 動く 向かう 乗り換える 慣れる 合う 太る 痩せる 集まる 勝つ
    負ける 喜ぶ 騒ぐ 怒る 泣く 触る 寄る 泊まる 治る 直る 焼ける 参る いらっしゃる おいでになる 眠る 役に立つ 付く 沸く 止む 続く`),
);
/** Verbs whose を is the way gone along or the place left (道を歩く, 駅を出る): not for a thing (花を歩く). */
const MOTION = new Set(list("歩く 走る 渡る 登る 飛ぶ 泳ぐ 曲がる 降りる 出る 出かける 通る 通う 回る 過ぎる 進む"));

/** The object right before a verb: 花を, 花を全部 (nothing with a particle, a verb or a comma of its own between). */
const OBJECT = /を[^をがはにでとへも、。て]{0,6}$/;
/** Something is there: 〜が町にあります, 〜は庭にいます. */
const THERE = /^[がはも].*(?:あり(?:ま|そ)|ある|あった|い(?:ま[すしせ]|る|た|な))/;

/** Whether `k` can stand where `w` stands in before…after, so that someone could say it (whatever it then means). */
export function couldSay(w: { label: string; pos?: string }, k: { label: string; pos?: string }, before: string, form: string, after: string): boolean {
  // (the word twice: 踊りは踊りです)
  if ((before + after).includes(form)) return false;
  // (今度の船, never もうすぐの船; and 昨日の新聞 can be read tomorrow)
  if (after.startsWith("の") && NO_NO.has(k.label)) return false;
  if (!after.startsWith("の") || TIME_NEXT.test(after)) {
    const past = PAST_END.test(before + form + after);
    if (past ? FUTURE.has(k.label) : PAST.has(k.label)) return false;
  }
  if (THERE.test(after) && lives(w.label) !== lives(k.label)) return false;
  if (w.pos === "verb" && OBJECT.test(before)) return !NO_OBJECT.has(k.label) && (!MOTION.has(k.label) || MOTION.has(w.label));
  return true;
}

/** Kinds of things, as a sentence names them: りんごは果物です. */
const KIND = "(?:果物|野菜|飲み物|食べ物|動物|乗り物|スポーツ|季節)";
const IS = "(?:です|だ|じゃ|では|でし)";
const OF_KIND = new RegExp(`^[はも]${KIND}${IS}`);
const KIND_IS = new RegExp(`^${KIND}${IS}`);
/** What the sentence is about, when it could be anything: これは果物です, この飲み物は…, 私のは…. */
const POINTED = /^(?:[^、。]*、)?(?:[こそあ](?:れ|の)|私|ここ|そこ|あそこ)/;
const PART_OF_DAY = /朝|昼|夕方|夜|晩/;
const HOUR = /[一二三四五六七八九十]+時(?!間)/;

/**
 * Whether everyone knows if the sentence holds, whatever is heard: what kind of thing something is (パンは果物です), or
 * the hour of a part of the day (朝の電車は一時に出ます). Another word there is ruled out before the sentence is played.
 */
export function commonKnowledge(label: string, before: string, after: string): boolean {
  if (OF_KIND.test(after)) return true;
  if (KIND_IS.test(label + after) && /[はも。]$/.test(before) && !POINTED.test(before)) return true;
  const rest = before + "＿" + after;
  return (PART_OF_DAY.test(label) && HOUR.test(rest)) || (HOUR.test(label) && PART_OF_DAY.test(rest));
}

/** Verbs that take almost any thing (買う, 見る, ください…), as they begin. */
const ANY_THING = /^(?:買|見|持|忘|探|置|送|売|選|もら|くだ|あげ|くれ)/;
/** A noun's object marker and what is done to it: を, then the verb with at most a few letters between (を全部食べ). */
const DONE_TO = /^を([ぁ-ん]{0,3}[一-龯]+|[ァ-ヶー]+|[ぁ-ん]{2})/;
const JOINED = "[一-龯々ァ-ヶー]";
const NEXT = new RegExp(`^${JOINED}+`);
const BEFORE = new RegExp(`${JOINED}+$`);

/**
 * Whether `form` goes with the words right beside it, for a noun put in a sentence that is only heard: part of a
 * longer word (校長先生) or the object of a verb that takes few things (血を取る) must be somewhere in the content
 * (`written`) as it would stand here; 大学生先生 and 具合を取る are not.
 */
export function goesWith(form: string, before: string, after: string, written: (piece: string) => boolean): boolean {
  const next = NEXT.exec(after)?.[0];
  if (next && !written(form + next)) return false;
  const joined = BEFORE.exec(before)?.[0];
  if (joined && !written(joined + form)) return false;
  const verb = DONE_TO.exec(after)?.[1];
  return !verb || ANY_THING.test(verb) || written(`${form}を${verb}`);
}
