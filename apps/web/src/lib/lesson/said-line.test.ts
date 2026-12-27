import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace, type BuiltCallLine } from "@/lib/syllabus/content";
import { notesFor, offlineTagger, placeFiles } from "@/lib/syllabus/offline";
import { numbersAsDigits, saidLine } from "./kana";

type You = Extract<BuiltCallLine, { who: "you" }>;

describe("saying a line of a call (docs/依頼/app/2026-12-21_reviewからapp_N4の電話と出会いの誤答が発話で通る件.md)", () => {
  // as the content builds them: each answer and wrong answer, and its reading
  const answers = ["はい、また来ます。しつれいします。", "はい、また行きます。しつれいします。", "はいまたきますしつれいします", "はいまたいきますしつれいします"];
  const wrong = ["はい、もう行きません。しつれいします。", "いいえ、来ません。しつれいします。", "はいもういきませんしつれいします", "いいえこませんしつれいします"];

  it("does not pass a wrong answer that shares the long ending", () => {
    expect(saidLine(["はい、もう行きません。しつれいします。"], answers, wrong)).toBe(false);
    expect(saidLine(["はいもういきませんしつれいします"], answers, wrong)).toBe(false);
    expect(saidLine(["はいもういきませんしつれします"], answers, wrong)).toBe(false);
    expect(saidLine(["はいもう行きませんしつれいします"], answers, wrong)).toBe(false);
  });

  it("passes the answers, and stays lenient with rough recognition", () => {
    for (const a of answers) expect(saidLine([a], answers, wrong)).toBe(true);
    expect(saidLine(["はいまたきますしつれいします"], answers, wrong)).toBe(true);
    expect(saidLine(["はい また来ます 失礼します"], answers, wrong)).toBe(true);
    expect(saidLine(["はいまたきますしつれします"], answers, wrong)).toBe(true);
  });

  it("takes the answer from a lower candidate, but not when the best one is a wrong answer", () => {
    expect(saidLine(["はいまた北"], answers, wrong)).toBe(false);
    expect(saidLine(["はいまた北", "はい、また来ます。しつれいします。"], answers, wrong)).toBe(true);
    expect(saidLine(["はい、もう行きません。しつれいします。", "はい、もう来ます。しつれいします。"], answers, wrong)).toBe(false);
  });

  it("reads numbers heard as digits", () => {
    const yen = ["三百円です。", "さんびゃくえんです"];
    const notYen = ["五百円です。", "八百円です。", "ごひゃくえんです", "はっぴゃくえんです"];
    expect(saidLine(["300円です"], yen, notYen)).toBe(true);
    expect(saidLine(["500円です"], yen, notYen)).toBe(false);
  });
});

describe("an answer with something wrong or missing (review of #673)", () => {
  const two = ["はい、二枚あります。", "はい、切符は二枚あります。", "二枚あります。", "はいにまいあります", "はいきっぷはにまいあります", "にまいあります"];
  const notTwo = ["はい、二枚います。", "いいえ、ありません。", "はいにまいいます", "いいえありません"];

  it("does not pass another number than the answer's", () => {
    for (const h of ["はい、三枚あります。", "はい、3枚あります。", "三枚あります"]) expect(saidLine([h], two, notTwo), h).toBe(false);
    for (const h of ["はい、2枚あります。", "２枚あります", "にまいあります"]) expect(saidLine([h], two, notTwo), h).toBe(true);
  });

  it("does not pass an answer with a part of it left out", () => {
    expect(saidLine(["はい、あります。"], two, notTwo)).toBe(false);
    const ready = ["はい。水と電灯を用意しておきました。", "水と電灯を用意しておきました。", "はいみずとでんとうをよういしておきました"];
    expect(saidLine(["用意しておきました。"], ready, ["はい。水と電灯を用意してあげました。"])).toBe(false);
  });

  it("reads the number in kana too", () => {
    for (const h of ["はい、さんまいあります。", "はい、よんまいあります。", "はい、三まいあります。", "３枚あります", "よんまいあります"]) expect(saidLine([h], two, notTwo), h).toBe(false);
    for (const h of ["はい、にまいあります。", "２枚あります", "はいきっぷにまいあります", "はい二まいあります"]) expect(saidLine([h], two, notTwo), h).toBe(true);
    expect(saidLine(["はい、さんまいあります。", "はい、にまいあります。"], two, notTwo)).toBe(true);
    const ten = ["はい、午後十時です。", "はいごごじゅうじです"];
    expect(saidLine(["はいごごじゅうじでした"], ten, [])).toBe(true);
    expect(saidLine(["はいごごくじでした"], ten, [])).toBe(false);
  });

  it("does not pass other words in place of the number or the greeting asked for", () => {
    expect(saidLine(["はい、切符はあります。"], two, notTwo)).toBe(false);
    const thanks = ["もしもし。鬼さん、ありがとうございました。", "もしもし。ありがとうございました。", "もしもしおにさんありがとうございました", "もしもしありがとうございました"];
    expect(saidLine(["鬼さん、ありがとうございました。"], thanks, [])).toBe(false);
    for (const h of ["もしもし鬼さんありがとうございました", "もしも鬼さんありがとうございました", "もしもしありがとうございます"]) expect(saidLine([h], thanks, []), h).toBe(true);
  });

  it("still passes one heard a little wrong: a particle lost, a sound or two mistaken, no はい", () => {
    const ready = ["はい。水と電灯を用意しておきました。", "はいみずとでんとうをよういしておきました"];
    for (const h of ["水と電灯用意しておきました", "はい水と電灯を用意しておきました", "はいみずとでんとをよういしてきました", "水と伝統を用意しておきました"]) expect(saidLine([h], ready, []), h).toBe(true);
    // (the right number in a lower candidate)
    expect(saidLine(["はい、三枚あります。", "はい、二枚あります。"], two, notTwo)).toBe(true);
  });
});

describe("numbers recognized as digits (docs/依頼/app/2026-12-21_reviewからapp_電話と出会いで数字に変わると採点がずれる件.md)", () => {
  const line = (answers: string[], wrong: string[]) => (heard: string) => saidLine([heard], answers, wrong);

  it("writes counted numbers as digits, and leaves other kanji", () => {
    expect(numbersAsDigits("りんごを六つ、みかんを八つ")).toBe("りんごを6つ、みかんを8つ");
    expect(numbersAsDigits("千五百円です。")).toBe("1500円です。");
    expect(numbersAsDigits("二時半です。三十分ですね。")).toBe("2時半です。30分ですね。");
    expect(numbersAsDigits("五、九、二ですか。")).toBe("592ですか。");
    expect(numbersAsDigits("5 9 2 ですか")).toBe("592 ですか");
    expect(numbersAsDigits("８５円")).toBe("85円");
    for (const s of ["一緒に行きます。", "もう一度言ってください。", "時間は十分あります。"]) expect(numbersAsDigits(s)).toBe(s);
  });

  it("does not pass swapped quantities, and passes the right ones (n5 2-9)", () => {
    const say = line(["りんごを六つ、みかんを八つおねがいします。", "りんごを六つ、みかんを八つください。"], ["りんごを八つ、みかんを六つおねがいします。", "りんごを六本、みかんを八本おねがいします。"]);
    expect(say("りんごを6つ、みかんを8つおねがいします。")).toBe(true);
    expect(say("りんごを６つ、みかんを８つおねがいします。")).toBe(true);
    expect(say("りんごを8つ、みかんを6つおねがいします。")).toBe(false);
    expect(say("りんごを８つ、みかんを６つおねがいします。")).toBe(false);
  });

  it("keeps each number with its own thing, in either order (review of #689)", () => {
    const say = line(
      ["りんごを六つ、みかんを八つおねがいします。", "りんごを六つ、みかんを八つください。", "りんごをむっつみかんをやっつおねがいします", "りんごをむっつみかんをやっつください"],
      ["りんごを八つ、みかんを六つおねがいします。", "りんごを六本、みかんを八本おねがいします。"],
    );
    for (const h of ["りんごを八つ、みかんを六つください。", "りんごを8つ、みかんを6つください。", "りんごをやっつみかんをむっつください", "りんごをむっつみかんをむっつください", "みかんを六つ、りんごを八つください。"])
      expect(say(h), h).toBe(false);
    for (const h of ["りんごを六つ、みかんを八つください。", "りんごをむっつみかんをやっつください", "リンゴ6つミカン8つください", "みかんを八つ、りんごを六つください。", "みかんをやっつりんごをむっつください"]) expect(say(h), h).toBe(true);
  });

  it("keeps a number read digit by digit in its order (n5 1-6, 5-3)", () => {
    const five = line(["五、九、二ですか。", "ごきゅうにですか"], ["五、九、八ですか。", "二、九、五ですか。"]);
    for (const h of ["五、二、九ですか。", "529ですか", "５ ２ ９ですか", "ごにきゅうですか", "九、五、二ですか。", "五、九、五ですか。"]) expect(five(h), h).toBe(false);
    for (const h of ["五、九、二ですか。", "592ですか", "５ ９ ２ですか", "ごきゅうにです", "五九二ですか", "ごきゅにですか"]) expect(five(h), h).toBe(true);
    const zero = line(["七、ゼロ、四ですか。", "ななゼロよんですか"], ["七、ゼロ、一ですか。", "四、ゼロ、七ですか。"]);
    for (const h of ["七、四、ゼロですか。", "740ですか", "ななよんゼロですか", "074ですか"]) expect(zero(h), h).toBe(false);
    for (const h of ["704ですか", "7 0 4ですか", "ななぜろよんですか", "七ゼロ四です"]) expect(zero(h), h).toBe(true);
    const zeroFirst = line(["ゼロ、七、四ですか。"], []);
    expect(zeroFirst("074ですか")).toBe(true);
    expect(zeroFirst("740ですか")).toBe(false);
  });

  it("does not pass the age denied in place of the age said (n5 1-9)", () => {
    const answers = ["いいえ、九歳です。", "いいえ、たぬきさんは九歳です。", "九歳です。", "いいえ、十歳じゃないです。九歳です。", "いいえきゅうさいです", "きゅうさいです", "いいえじゅっさいじゃないですきゅうさいです"];
    const say = line(answers, ["はい、十歳です。", "いいえ、八歳です。"]);
    for (const h of ["いいえ、九歳じゃないです。十歳です。", "いいえ9歳じゃないです10歳です", "いいえきゅうさいじゃないですじゅっさいです", "いいえ、十歳です。", "いいえ、九歳じゃないです。"]) expect(say(h), h).toBe(false);
    for (const h of ["九歳です。", "きゅうさいです", "いいえ10歳じゃないです9歳です", "いいえじゅっさいじゃないですきゅうさいです", "いいえ、十歳じゃありません。九歳です。"]) expect(say(h), h).toBe(true);
    expect(saidLine(["いいえ、旧際です", "いいえ、九歳です。"], answers, [])).toBe(true);
  });

  it("does not pass a wrong count or price (n4 1-4)", () => {
    const say = line(["荷物は一つです。二百円ですね。", "一つです。二百円ですね。"], ["荷物は一つです。百円ですね。", "荷物は二つです。二百円ですね。"]);
    expect(say("荷物は1つです。200円ですね。")).toBe(true);
    expect(say("荷物は1つです。100円ですね。")).toBe(false);
    expect(say("荷物は2つです。200円ですね。")).toBe(false);
  });

  it("passes times and prices said right (n5 3-3, 4-8)", () => {
    expect(line(["三十分ですね。", "三十分ですか。"], ["三時ですね。", "十三分ですね。"])("30分ですね。")).toBe(true);
    expect(line(["三十分ですね。", "三十分ですか。"], ["三時ですね。", "十三分ですね。"])("13分ですね。")).toBe(false);
    expect(line(["八十五円です。", "一枚八十五円です。"], ["百七十円です。", "八十円です。"])("85円です。")).toBe(true);
    expect(line(["八十五円です。", "一枚八十五円です。"], ["百七十円です。", "八十円です。"])("80円です。")).toBe(false);
  });
});

describe("things counted, dates and numbers read out (review of #724)", () => {
  const line = (answers: string[], wrong: string[]) => (heard: string) => saidLine([heard], answers, wrong);
  // n5 2-9, 5-8, 6-9, 1-6 as they are built, with their readings
  const fruit = line(
    ["りんごを六つ、みかんを八つおねがいします。", "りんごを六つ、みかんを八つください。", "りんごをむっつみかんをやっつおねがいします", "りんごをむっつみかんをやっつください"],
    ["りんごを八つ、みかんを六つおねがいします。", "りんごを六本、みかんを八本おねがいします。", "りんごをやっつみかんをむっつおねがいします", "りんごをろっぽんみかんをはっぽんおねがいします"],
  );
  const sweets = line(
    ["黄色を一つと白を一つください。", "黄色を一つと、白を一つください。", "白を一つと黄色を一つください。", "黄色いお菓子を一つと白いお菓子を一つください。", "黄色を一つと白を一つおねがいします。", "きいろをひとつとしろをひとつください", "しろをひとつときいろをひとつください"],
    ["黄色を二つください。", "黄色を一つと白を二つください。", "きいろをふたつください", "きいろをひとつとしろをふたつください"],
  );
  const party = line(
    ["七月七日ですね。行きます。", "七月七日ですか。はい、行きます。", "七日ですね。行きます。", "しちがつなのかですねいきます", "しちがつなのかですかはいいきます", "なのかですねいきます"],
    ["七月七日ですね。帰ります。", "七月八日ですね。行きます。", "しちがつなのかですねかえります", "しちがつようかですねいきます"],
  );

  it("passes the things in another order, with either ending", () => {
    for (const end of ["ください。", "おねがいします。"]) {
      for (const h of ["みかんを八つ、りんごを六つ", "みかんをやっつ、りんごをむっつ", "みかんを8つりんごを6つ"]) expect(fruit(h + end), h + end).toBe(true);
      for (const h of ["みかんを六つ、りんごを八つ", "みかんをむっつ、りんごをやっつ", "みかんを6つりんごを8つ"]) expect(fruit(h + end), h + end).toBe(false);
    }
  });

  it("does not take one thing said twice for two things", () => {
    for (const h of ["黄色を一つと黄色を一つください。", "白を一つと白を一つください。", "黄色を1つと黄色を1つください", "きいろをひとつときいろをひとつください", "しろをひとつとしろをひとつください"]) expect(sweets(h), h).toBe(false);
    for (const h of ["白を一つと黄色を一つおねがいします。", "黄色を1つと白を1つください", "しろをひとつときいろをひとつおねがいします"]) expect(sweets(h), h).toBe(true);
  });

  it("does not take the month for the day", () => {
    for (const h of ["七月ですね。行きます。", "七月七月ですね。行きます。", "7月ですね行きます", "しちがつですね。いきます。", "しちがつしちがつですねいきます"]) expect(party(h), h).toBe(false);
    for (const h of ["七日ですね。行きます。", "7月7日ですね行きます", "7日ですね。行きます。", "なのかですね、いきます"]) expect(party(h), h).toBe(true);
  });

  it("takes a date only as the month and then the day, each once", () => {
    for (const h of ["七日七月ですね。行きます。", "7日7月ですね。行きます。", "なのかしちがつですね。いきます。", "七日七日ですね。行きます。", "7日7日ですね行きます", "なのかなのかですねいきます", "七日の七月ですね。行きます。", "なのかのしちがつですねいきます", "7日の7月ですね行きます", "七日の七日ですね。行きます。"]) expect(party(h), h).toBe(false);
    for (const h of ["七月七日ですか。はい、行きます。", "しちがつなのかですねいきます", "七月の七日ですね。行きます。"]) expect(party(h), h).toBe(true);
  });

  it("does not pass a number with a digit too many", () => {
    const five = line(["五、九、二ですか。", "ごきゅうにですか"], ["五、九、四ですか。"]);
    const zero = line(["七、ゼロ、四ですか。", "ななゼロよんですか"], ["七、ゼロ、八ですか。"]);
    const three = line(["三、一、六ですね。", "さんいちろくですね"], ["三、一、八ですね。"]);
    for (const h of ["5922ですか", "5592ですか", "五九二二ですか", "ごきゅうににですか"]) expect(five(h), h).toBe(false);
    for (const h of ["7044ですか", "ななゼロよんよんですか"]) expect(zero(h), h).toBe(false);
    for (const h of ["3316ですね", "さんさんいちろくですね"]) expect(three(h), h).toBe(false);
    for (const h of ["592ですか", "5 9 2ですか", "592、592ですか", "ごきゅうにですか"]) expect(five(h), h).toBe(true);
    for (const h of ["704ですか", "ななゼロよんですか"]) expect(zero(h), h).toBe(true);
    expect(three("316ですね")).toBe(true);
  });
});

// Every N5 call and meeting, built as the database stores it: each answer passes and each wrong answer does not.
const lines: { where: string; line: You }[] = [];
const n4Lines: { where: string; line: You }[] = [];
beforeAll(async () => {
  for (const [rank, into] of [["n5", lines], ["n4", n4Lines]] as const) {
    const { tag, places } = await offlineTagger(rank);
    for (const [t, n, f] of placeFiles(rank)) {
      const p = places.find((x) => x.town === t && x.number === n)!;
      const built = (await buildPlace(p, f, tag, { explanations: notesFor(rank).explanations })).built;
      for (const c of [built.call, built.meet]) for (const l of c?.lines ?? []) if (l.who === "you") into.push({ where: `${rank} ${t}-${n}`, line: l });
    }
  }
}, 240000);

// What speech recognition may write for a line: its counted numbers in half-width or full-width digits.
const digitForms = (s: string) => {
  const half = numbersAsDigits(s);
  return half === s ? [] : [half, half.replace(/[0-9]/g, (d) => String.fromCharCode(d.charCodeAt(0) + 0xfee0))];
};

describe("the N5 and N4 calls and meetings, with numbers heard as digits", () => {
  it("pass every answer and no wrong answer", () => {
    let checked = 0;
    for (const { where, line } of [...lines, ...n4Lines]) {
      const wrong = line.wrongSaid ?? line.wrong;
      for (const a of line.answers) for (const d of digitForms(a)) checked++, expect(saidLine([d], line.answers, wrong, line.needs), `${where} ${d}`).toBe(true);
      for (const w of wrong) for (const d of digitForms(w)) checked++, expect(saidLine([d], line.answers, wrong, line.needs), `${where} ${d}`).toBe(false);
    }
    expect(checked).toBeGreaterThan(100);
  });
});

describe("the N5 calls and meetings", () => {
  it("pass every answer and its reading, and no wrong answer", () => {
    expect(lines.length).toBeGreaterThan(0);
    for (const { where, line } of lines) {
      for (const a of line.answers) expect(saidLine([a], line.answers, line.wrongSaid ?? line.wrong, line.needs), `${where} ${a}`).toBe(true);
      for (const w of line.wrongSaid ?? line.wrong) expect(saidLine([w], line.answers, line.wrongSaid ?? line.wrong, line.needs), `${where} ${w}`).toBe(false);
    }
  });
});

describe("the opposite meaning, or a part left out (docs/依頼/app/2026-12-26_reviewからapp_会話で反対の意味も通る採点.md)", () => {
  // the line of a place whose answers say `has`, as the database stores it
  const said = (where: string, has: string, heard: string) => {
    const found = [...lines, ...n4Lines].find((l) => l.where === where && l.line.answers.some((a) => a.includes(has)));
    if (!found) throw new Error(`${where} ${has}`);
    const { line } = found;
    return saidLine([heard], line.answers, line.wrongSaid ?? line.wrong, line.needs);
  };

  it("does not pass a word swapped for its opposite, or a not added or left out", () => {
    for (const [where, has, heard] of [
      ["n4 7-4", "下", "財布は荷物の上でした"],
      ["n4 8-5", "見え", "提灯さん、ありがとう。字がよく見えません"],
      ["n4 3-7", "明る", "暗くなりました。ありがとう"],
      ["n5 7-6", "閉め", "わかりました。開けます"],
      ["n5 2-6", "大好き", "はい、甘いお菓子が大嫌いです"],
      ["n5 2-7", "入口", "出口もあそこですか"],
      ["n5 4-6", "撮りたい", "はい。海の写真を撮りたくないです"],
      ["n5 8-8", "上で", "はい、下で会いましょう"],
      ["n4 5-8", "歩くように", "私たちは毎日歩かないようにします"],
      ["n4 7-3", "入口", "旅館の出口にいます"],
      // (review of #1071: the opposite against an answer's reading)
      ["n5 5-6", "下手", "いいえ、上手です"],
      ["n5 3-5", "明日行きます", "いいえ、明日帰ります"],
      ["n5 8-8", "上で", "はい、したであいましょう"],
      ["n5 2-4", "二つください", "小さいみかんを二つあげます"],
    ]) expect(said(where, has, heard), `${where} ${heard}`).toBe(false);
  });

  // docs/依頼/app/2026-12-27_reviewからapp_会話で指定と違う答えが通る8件.md
  it("does not pass another day, color, person or place than the one asked for", () => {
    for (const [where, has, heard] of [
      ["n5 5-9", "明日も晴れ", "今日も晴れですよ"],
      ["n5 5-8", "白を一つ", "黄色を一つと黒を一つください"],
      ["n4 2-6", "丸い鏡", "小さい鏡を見つけました"],
      ["n4 5-9", "島を出よう", "よかったです。昨日、島を出ようと思っています"],
      ["n4 1-8", "おじいさんの家", "おばあさんの家へ行きます"],
      ["n4 3-7", "寂しい", "今は楽しいですね"],
      ["n4 4-7", "村の安全", "町の安全を祈りました"],
      ["n4 7-8", "川の村", "山の村から来ました"],
      // docs/依頼/app/2026-12-27_contentからapp_別解を足した会話で意味の違う答えが通る6件.md
      ["n5 3-9", "交番の前", "今、駅の前です"],
      ["n5 4-6", "海の写真", "はい、海を見たいです"],
      ["n5 8-6", "はい、元気に", "はい、悪くなりました"],
      ["n4 1-9", "最初に、店に", "最後に糸を店に届けました"],
      ["n4 5-9", "島を出よう", "よかったです。明日、島に来る予定です"],
      ["n4 6-8", "会場で会い", "それでは、駅で"],
      // the same in kana, and what the answers of #1160 let through (#1166)
      ["n5 5-8", "白を一つ", "黄色を一つとくろを一つください"],
      ["n5 5-8", "白を一つ", "きいろをひとつとくろをひとつください"],
      ["n4 7-8", "川の村", "やまの村から来ました"],
      ["n4 7-8", "川の村", "やまのむらからきました"],
      ["n5 2-6", "甘いお菓子", "はい、辛いものが大好きです"],
      ["n5 2-6", "甘いお菓子", "はいからいものがだいすきです"],
      ["n5 5-3", "晴れですよ", "いいえ、雨は降りません。曇りです"],
      ["n5 5-3", "晴れですよ", "いいえあめはふりませんくもりです"],
      ["n4 4-6", "かっぱさんから電話", "はい。たぬきさんが電話をくれました。もう着きましたよ"],
    ]) expect(said(where, has, heard), `${where} ${heard}`).toBe(false);
  });

  it("passes the same word in kana, one left out that the question gives, and another one beside it", () => {
    for (const [where, has, heard] of [
      ["n5 5-9", "明日も晴れ", "あしたもはれですよ"],
      ["n5 5-9", "明日も晴れ", "はい、晴れです"],
      ["n5 5-8", "白を一つ", "白を一つと黄色を一つお願いします"],
      ["n4 1-8", "おじいさんの家", "おじいさんの家に行きます"],
      ["n4 3-7", "寂しい", "今はさびしいですね"],
      ["n4 7-8", "川の村", "川の村からきました"],
      ["n4 7-8", "川の村", "かわのむらからきました"],
      ["n5 5-8", "白を一つ", "きいろをひとつとしろをひとつください"],
      ["n5 2-6", "甘いお菓子", "はい、大好きです"],
      ["n5 2-6", "甘いお菓子", "はいあまいおかしがだいすきです"],
      ["n5 5-3", "晴れですよ", "いいえはれです"],
      ["n4 4-6", "かっぱさんから電話", "はい、着きました。河童さんが電話をくれました"],
      ["n5 4-6", "海の写真", "はい、海のしゃしんをとりたいです"],
      ["n4 1-9", "最初に、店に", "さいしょに店に糸を届けました"],
      ["n4 5-9", "島を出よう", "よかったです。明日、島をでようと思っています"],
    ]) expect(said(where, has, heard), `${where} ${heard}`).toBe(true);
  });

  it("still passes the answers in their own words", () => {
    expect(said("n5 5-6", "下手", "いいえ、上手じゃないです")).toBe(true);
    expect(said("n5 5-6", "下手", "いいえへたです")).toBe(true);
    expect(said("n5 3-5", "明日行きます", "いいえあしたいきます")).toBe(true);
    expect(said("n5 8-8", "上で", "はいうえであいましょう")).toBe(true);
    expect(said("n5 2-4", "二つください", "小さいみかんを二つお願いします")).toBe(true);
  });

  it("does not pass what a wrong answer says instead of the answer's word", () => {
    expect(said("n5 4-6", "持", "お茶は私が飲みます")).toBe(false);
    expect(said("n5 4-6", "持", "お茶は私が持ちます")).toBe(true);
  });

  it("asks for one of the ways to end the call, and for what every answer says", () => {
    expect(said("n4 7-6", "寒くない", "今夜は暑いですから、寒くないです")).toBe(false);
    expect(said("n4 7-6", "寒くない", "今夜は暑いですから、寒くないです。失礼します")).toBe(true);
    expect(said("n4 7-6", "寒くない", "今夜は暑いですから寒くないですさようなら")).toBe(true);
    expect(said("n4 7-8", "見てみ", "ありがとうございます")).toBe(false);
    expect(said("n4 7-8", "見てみ", "ありがとうございます見てみます")).toBe(true);
    expect(said("n4 7-8", "見てみ", "ありがとうございますみてみます")).toBe(true);
  });

  it("passes what is right, said otherwise", () => {
    expect(said("n5 2-6", "甘い", "はい甘いお菓子が大好きです")).toBe(true);
    expect(said("n4 5-8", "歩くように", "私達は毎日歩くようにします")).toBe(true);
  });
});

describe("words heard in kanji that the lessons write in kana (docs/依頼/app/2026-12-26_contentからapp_失礼しますの採点と1047の取り込み.md)", () => {
  it("hears 失礼します as しつれいします, and the like", () => {
    expect(saidLine(["失礼します"], ["しつれいします。"], [])).toBe(true);
    expect(saidLine(["はい失礼します"], ["はい、しつれいします。", "はいしつれいします"], [])).toBe(true);
    expect(saidLine(["お願いします"], ["おねがいします。"], [])).toBe(true);
    expect(saidLine(["それを下さい"], ["それをください。"], [])).toBe(true);
    expect(saidLine(["有難うございます"], ["ありがとうございます。"], [])).toBe(true);
  });
});

describe("one word in kanji taken for another (計画 app-155)", () => {
  const passes = (heard: string, ...answers: string[]) => saidLine([heard], answers, []);
  it("fails another word where the rest is the same", () => {
    expect(passes("薬を洗いました。", "薬を飲みました。")).toBe(false);
    expect(passes("交番の神社です。", "交番の前です。")).toBe(false);
    expect(passes("夜の写真が見たいです。", "夜の町が見たいです。")).toBe(false);
  });
  it("passes a word whose reading is not known for certain", () => {
    expect(passes("夜の街が見たいです。", "夜の町が見たいです。")).toBe(true);
  });
  it("passes the right word written with another kanji", () => {
    expect(passes("今夜は熱いです。", "今夜は暑いです。")).toBe(true);
    expect(passes("海の写真を取りたいです。", "海の写真を撮りたいです。")).toBe(true);
  });
  it("passes a word that means the same, and another form of the word, whatever the other answers have there", () => {
    expect(passes("もしもし。僕は今、灯台にいます。", "もしもし。今、灯台にいます。", "もしもし。私は今、灯台にいます。")).toBe(true);
    expect(passes("小さなみかんを二つください。", "その小さいみかんを二つください。", "小さいみかんを二つください。")).toBe(true);
  });
  it("passes a word that means the same inside another, or right after one", () => {
    expect(passes("今晩は外で寝ます。", "今夜は外で寝ます。")).toBe(true);
    expect(passes("明日、僕たちは島を出ます。", "明日、私たちは島を出ます。")).toBe(true);
  });
  it("fails the same words in kana in a lower candidate, but not the right ones", () => {
    const answers = ["はい、かっぱさんも行きます。", "はいかっぱさんもいきます"];
    expect(saidLine(["はい、かっぱさんも来ます", "はいかっぱさんもきます"], answers, [])).toBe(false);
    expect(saidLine(["はい、かっぱさんも来ます", "はいかっぱさんもいきます"], answers, [])).toBe(true);
  });
  it("judges by the nearest answer, not by a shorter or longer one", () => {
    expect(passes("いいえ、降りません。晴れです。", "いいえ、晴れです。", "いいえ、雨はふりません。晴れです。", "いいえ、ふりません。晴れです。")).toBe(true);
    expect(passes("おじいさんのうちへ行きます。", "おじいさんの家へ行きます。", "おじいさんの家です。")).toBe(true);
  });
  it("fails words that are only near in meaning", () => {
    expect(passes("はい。あかちゃんの絵を見ました。", "はい。あかちゃんの写真を見ました。")).toBe(false);
    expect(passes("夕方の町が見たいです。", "夜の町が見たいです。")).toBe(false);
  });
});

describe("when, and whose, leaving the hospital (docs/依頼/app/2026-12-27_reviewからapp_退院の時期と相手を区別する採点.md)", () => {
  const answers = ["御主人はいつ退院しますか。", "御主人はいつ退院しますか？", "御主人の退院はいつですか。", "いつ退院しますか。", "ごしゅじんはいつたいいんしますか", "ごしゅじんのたいいんはいつですか", "いつたいいんしますか"];
  const wrong = ["御主人はいつ入院しますか。", "御主人はどこに退院しますか。", "ごしゅじんはいつにゅういんしますか", "ごしゅじんはどこにたいいんしますか"];
  // (with the answer that leaves out who, and as the lesson has it before that)
  for (const has of [answers, answers.filter((a) => !/^いつ/.test(a))]) {
    it(`tells them apart with ${has.length} answers`, () => {
      for (const heard of ["御主人はいつ退院しますか", "ご主人はいつ退院しますか", "ごしゅじんはいつたいいんしますか", "御主人の退院はいつですか", "ごしゅじんのたいいんはいつですか", "いつ退院しますか", "いつたいいんしますか"].filter((h) => has === answers || !/^いつ/.test(h)))
        expect(saidLine([heard], has, wrong), heard).toBe(true);
      for (const heard of ["はなちゃんはいつ退院しますか", "はなちゃんはいつたいいんしますか", "退院しますか", "たいいんしますか", "誰が退院しますか", "だれがたいいんしますか", "いつ退院しましたか", "いつたいいんしましたか", "私はいつ退院しますか", "わたしはいつたいいんしますか", "せんせいはいつたいいんしますか", "御主人はいつ退院しましたか", "いつ入院しますか", "いつにゅういんしますか", "御主人はどこに退院しますか"])
        expect(saidLine([heard], has, wrong), heard).toBe(false);
    });
  }
});
