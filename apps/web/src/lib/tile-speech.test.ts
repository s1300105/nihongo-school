import { describe, expect, it } from "vitest";
import { readingAt } from "@/lib/furigana";
import { tileSpots } from "@/lib/lesson/kit";
import { READ_BY_SENTENCE, speechLines, tileSpeech } from "@/lib/speech";
import { buildPlace } from "@/lib/syllabus/content";
import { offlineTagger, placeFiles } from "@/lib/syllabus/offline";

// A tile written alike in two sentences is said as its sentence reads it (review, 2026-12-22).
describe("a sentence's tile, said aloud", () => {
  it("reads 空いて, 開きます, 開きました and 一日 by the sentence", () => {
    expect(tileSpeech("空いて", "電車が空いています。").say).toBe("すいて");
    expect(tileSpeech("空いて", "隣の部屋が空いています。").say).toBe("あいて");
    expect(tileSpeech("空いて", "この席は空いていますか。").say).toBe("あいて");
    expect(tileSpeech("開きます", "店は何時に開きますか。").say).toBe("あきます");
    expect(tileSpeech("開きます", "一年に二回、お祭りを開きます。").say).toBe("ひらきます");
    expect(tileSpeech("開きました", "窓が開きました。").say).toBe("あきました");
    expect(tileSpeech("開きました", "学校で、音楽の会を開きました。").say).toBe("ひらきました");
    expect(tileSpeech("一日", "六月一日から五日まで雨でした。").say).toBe("ついたち");
    expect(tileSpeech("一日", "昨日は一日、雨でした。").say).toBe("いちにち");
    expect(tileSpeech("一日", "一日に三回、ご飯を食べます。").say).toBe("いちにち");
  });

  // (docs/依頼/app/2026-12-25_reviewからapp_十分の札で時間と足りる意味の録音を分ける.md)
  it("reads 十分, 何, 方, 一月 and 降ります by the sentence", () => {
    expect(tileSpeech("十分", "喫茶店に十分ぐらいいました。").say).toBe("じゅっぷん");
    expect(tileSpeech("十分", "町まで三十分かかります。").say).toBe("じゅっぷん");
    expect(tileSpeech("十分", "時間は十分あります。").say).toBe("じゅうぶん");
    expect(tileSpeech("十分です", "七時十分です。").say).toBe("じゅっぷんです");
    expect(tileSpeech("十分です", "いいえ、十時二十分です。").say).toBe("じゅっぷんです");
    expect(tileSpeech("十分です", "水は十分ですか。").say).toBe("じゅうぶんです");
    expect(tileSpeech("何", "これは何の音ですか。").say).toBe("なん");
    expect(tileSpeech("何", "何が好きですか。").say).toBe("なに");
    expect(tileSpeech("方", "あの方はどなたですか。").say).toBe("かた");
    expect(tileSpeech("方", "反対の方へ歩きました。").say).toBe("ほう");
    expect(tileSpeech("降ります", "どこで降りますか。").say).toBe("おります");
    expect(tileSpeech("降ります", "六月は、よく雨が降りますね。").say).toBe("ふります");
    expect(tileSpeech("降りました", "雨が降ると思いましたが、やっぱり降りました。").say).toBe("ふりました");
  });

  // (N5-2-1-1, 2026-12-29: 人です was read にんです, as the voice was given the kanji alone)
  it("gives the voice the reading of a tile of one kanji", () => {
    expect(tileSpeech("人です", "かっぱさんは日本の人です。")).toEqual({ text: "人です", say: "ひとです" });
    expect(tileSpeech("高", "高すぎますから、買いません。")).toEqual({ text: "高", say: "たか" });
    expect(tileSpeech("話", "友達と電話で話をしました。").say).toBe("はなし");
    expect(tileSpeech("一日です", "姉の誕生日は四月一日です。").say).toBe("ついたちです");
    expect(tileSpeech("開く", "一年に二回、お祭りを開くことにしました。").say).toBe("ひらく");
    expect(tileSpeech("降り", "夜、雨が降りだしました。").say).toBe("ふり");
  });

  it("covers every tile of the content that is read in two ways", async () => {
    const readings = new Map<string, Set<string>>();
    const wrong = new Set<string>();
    for (const rank of ["n5", "n4"]) {
      const { tag, places } = await offlineTagger(rank);
      for (const [t, n, f] of placeFiles(rank)) {
        const { built } = await buildPlace(places.find((x) => x.town === t && x.number === n)!, f, tag);
        for (const s of built.sentences)
          for (const { tile, at } of tileSpots(s) ?? []) {
            const read = readingAt(s.ja, at, at + tile.length);
            // (and as it is read alone, when it is a spare tile in another sentence)
            readings.set(tile, (readings.get(tile) ?? new Set([readingAt(tile, 0, tile.length)])).add(read));
            const { say } = tileSpeech(tile, s.ja);
            if (say && say !== read && !/^[はへ]$/.test(tile)) wrong.add(`${tile} ${say}（${s.ja}）`);
          }
      }
    }
    // (the rest of a number, 三｜百円です, is said as it stands alone)
    const two = [...readings].filter(([tile, r]) => r.size > 1 && !/^[百千]/.test(tile) && !READ_BY_SENTENCE.has(tile));
    expect(two.map(([tile, r]) => `${tile} ${[...r].join("・")}`)).toEqual([]);
    expect([...wrong]).toEqual([]);
  }, 120_000);

  it("has a recording for a spare tile, read alone", () => {
    const place = { words: [], grammar: [], dialogue: [], sentences: [{ ja: "七時十分です。", tiles: ["七時", "十分です"] }] };
    const names = speechLines([place], []).map((l) => l.text);
    expect(names).toContain(tileSpeech("十分です", "七時十分です。").text);
    expect(names).toContain(tileSpeech("十分です", "水がありません。").text);
    // (each of them is a reading of the word, not of its kanji: 空いて is never そらいて)
    expect([...READ_BY_SENTENCE].map((t) => `${t} ${tileSpeech(t, "").say}`)).toEqual([
      "空いて すいて", "開きます あきます", "開きました あきました", "開く あく", "一日 いちにち", "一日です いちにちです", "一月 ひとつき", "十分 じゅうぶん", "十分です じゅうぶんです", "何 なに", "方 ほう", "方です ほうです", "時 じ", "降り おり", "降ります おります", "降りました ふりました",
    ]);
  });

  it("gives each reading its own recording, and leaves other tiles as they are", () => {
    expect(tileSpeech("一日", "六月一日から").text).not.toBe(tileSpeech("一日", "昨日は一日").text);
    expect(tileSpeech("電車", "電車が空いています。")).toEqual({ text: "電車" });
  });

  // (N5-2-1-2, 2026-12-26: the は of あれは店です was in the kana lessons' voice, and the letter は was read わ)
  it("reads a tile of one kana by its own recording, not the kana lessons' letter", () => {
    expect(tileSpeech("は", "あれは店です。")).toEqual({ text: "は・わ", say: "わ" });
    expect(tileSpeech("が", "店が高いです。")).toEqual({ text: "が・が", say: "が" });
    const place = { words: [], grammar: [], dialogue: [], sentences: [{ ja: "あれは店です。", tiles: ["あれ", "は", "店です"] }], kana: [{ label: "は", rule: false }] };
    const lines = speechLines([place], []);
    expect(lines).toContainEqual({ text: "は・わ", voice: "nanami", say: "わ" });
    expect(lines).toContainEqual({ text: "は", voice: "nanami", say: "は" });
  });

  it("makes the tile's recording with the sentence's reading", () => {
    const place = { words: [], grammar: [], dialogue: [], sentences: [{ ja: "六月一日から五日まで雨でした。", tiles: ["六月", "一日", "から"] }] };
    const lines = speechLines([place]);
    const t = tileSpeech("一日", "六月一日から五日まで雨でした。");
    expect(lines).toContainEqual({ text: t.text, voice: "nanami", say: "ついたち" });
  });
});
