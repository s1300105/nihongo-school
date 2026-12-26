import { beforeAll, describe, expect, it } from "vitest";
import { buildPlace } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { speechLines, tileSpeech, type Voice, voiceOfCaller, voiceOfSpeaker, wordLines, wordSpeechText } from "@/lib/speech";
import { optionSays, pairSays } from "./ahead";
import type { Exercise } from "./build";
import { madeUpLines, sayMadeUp } from "./made-up";
import { buildPlaceLesson, type PlaceData } from "./place";
import { buildPracticeLesson } from "./practice";

/** Everything the exercise can read aloud: by itself, on the play button, or when something is tapped. */
function saysAll(x: Exercise): [string | undefined, Voice?][] {
  switch (x.kind) {
    case "intro":
      return [[x.phrase.exampleJa], [wordSpeechText(x.phrase.expression)]];
    case "kana":
      return [...(x.rule ? [] : [[x.char] as [string]]), ...x.examples.map((e): [string] => [e.kana])];
    case "tip":
      return [...x.tip.examples, ...(x.tip.detail?.examples ?? [])].map((e) => [e.ja]);
    case "story":
    case "comprehend":
      return x.lines.map((l) => [l.ja, voiceOfSpeaker(l.name)]);
    case "match":
    case "memory":
      return x.pairs.map((p) => [pairSays(p)]);
    case "say":
      return x.items.map((i) => [i.text]);
    case "recall":
      return x.items.map((i) => [wordSpeechText(i.text, i.reading)]);
    case "choice":
      return [[x.say, x.voice], [x.sayAfter], ...(x.optionsJa ? x.options.map((o): [string] => [optionSays(x, o)]) : [])];
    case "listen":
      return [[x.say], ...x.options.map((o): [string] => [o])];
    case "build":
      return [[x.say], ...x.tiles.map((t): [string] => [tileSpeech(t, x.answer).text])];
    default:
      return [[x.say]];
  }
}

// Kappa's Pond and Tanuki's Market (towns 1 and 2), built as the database stores them.
const places: PlaceData[] = [];
beforeAll(async () => {
  const { tag, places: all } = await offlineTagger("n5");
  const opts = { pictures: pictureCodes(), categories: wordCategories("n5"), ...notesFor("n5") };
  for (const [t, n, f] of placeFiles("n5").filter(([t]) => t <= 2)) {
    const p = all.find((x) => x.town === t && x.number === n)!;
    places.push({ seq: p.seq, content: (await buildPlace(p, f, tag, { ...opts, kanaBefore: kanaBefore(all, p.seq) })).built });
  }
  places.sort((a, b) => a.seq - b.seq);
}, 60000);

describe("what a lesson reads aloud", () => {
  it("has a recording for all of it, the answers it makes up too", () => {
    const contents = places.map((p) => p.content);
    const recorded = new Set([...speechLines(contents), ...madeUpLines(contents), ...wordLines(contents.flatMap((c) => c.words))].map((l) => `${l.voice}|${l.text}`));
    const without = new Set<string>();
    const check = (text: string | undefined, voice: Voice = "nanami") => {
      if (text?.trim() && !recorded.has(`${voice}|${text.trim()}`)) without.add(`${voice}|${text}`);
    };
    places.forEach((place, i) => {
      const earlier = places.slice(Math.max(0, i - 8), i);
      const before = new Set(places.slice(0, i).flatMap((p) => [...p.content.words, ...p.content.grammar].map((x) => x.code)));
      const waiting = new Map(earlier.flatMap((p) => p.content.words.map((w) => [w.code, 1] as const)));
      const practice = place.content.practice ?? 0;
      for (const t of [place.content.call, place.content.meet]) for (const w of t?.new ?? []) check(w.word, voiceOfCaller(t!.from));
      for (const seed of [1, 2]) {
        const lessons = [
          ...([1, 2, 3] as const).map((lesson) => buildPlaceLesson({ place, earlier, before, seen: new Map(), lesson, firstTime: seed === 1, seed })),
          ...Array.from({ length: practice }, (_, k) => buildPracticeLesson({ place, earlier, before, seen: new Map(), waiting, index: k + 1, practice, firstTime: seed === 1, seed })),
        ];
        for (const { exercises } of lessons) for (const x of exercises) for (const [text, voice] of saysAll(x)) check(text, voice);
      }
    });
    expect([...without]).toEqual([]);
  }, 60000);

  it("makes the answers of どれですか。これですか。 with other words", () => {
    const own = new Set(speechLines(places.map((p) => p.content)).map((l) => l.text));
    const made = madeUpLines(places.map((p) => p.content)).filter((l) => !own.has(l.text));
    expect(made.some((l) => /どれですか。これですか。$/.test(l.text))).toBe(true);
    expect(made.every((l) => l.voice === "nanami")).toBe(true);
  });
});

describe("sayMadeUp", () => {
  it("reads what the voice misreads as the content's own sentences are read", () => {
    expect(sayMadeUp("喫茶店から町まで何分かかりますか。")).toBe("喫茶店からまちまでなんぷんかかりますか。");
    expect(sayMadeUp("何語の本ですか。")).toBe("なにごの本ですか。");
    expect(sayMadeUp("この魚は辛いです。")).toBe("この魚はからいです。");
    expect(sayMadeUp("交番は九時から十九時までです。")).toBe("交番はくじからじゅうくじまでです。");
    expect(sayMadeUp("駅に三十分ぐらいいました。")).toBe("駅にさんじゅっぷんぐらいいました。");
    expect(sayMadeUp("支度の時間は十分ありますか。")).toBe("支度の時間は十分ありますか。");
    expect(sayMadeUp("戸が開きました。")).toBe("戸があきました。");
    expect(sayMadeUp("来週、パーティーを開きます。")).toBe("来週、パーティーをひらきます。");
    expect(sayMadeUp("警官の番号は七、ゼロ、八ですか。")).toBe("警官の番号はなな、ゼロ、はちですか。");
    expect(sayMadeUp("明日の夕方、返します。")).toBe("明日の夕方、返します。");
    expect(sayMadeUp("四角い窓です。")).toBe("四角い窓です。");
  });
});
