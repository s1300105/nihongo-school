/**
 * Recorded speech (Azure neural voices), stored in the public "speech" bucket. A file's name comes from its voice
 * and text, so the player can find a recording from the text alone and fall back to the browser's voice when there
 * is none. apps/web/scripts/speech.ts makes the files with the same names.
 */

import { FRIENDS, N4_GUESTS } from "@/lib/friends";
import { readingAt, wordAt } from "@/lib/furigana";
import type { CharacterId } from "@/lib/mascot";

/** The voices: who reads what. */
export const VOICES = {
  nanami: "ja-JP-NanamiNeural", // words, sentences, your lines
  keita: "ja-JP-KeitaNeural", // the other side of a dialogue
  aoi: "ja-JP-AoiNeural", // the kappa's short cheers
} as const;
export type Voice = keyof typeof VOICES;

/** Who speaks a dialogue line: you in the default voice, everyone else in the other one. */
export const voiceOfSpeaker = (who: string): Voice => (who.toLowerCase() === "you" ? "nanami" : "keita");
/** Who speaks on the phone: the kappa in its own voice, the yokai in the other one, you in the default voice. */
export const voiceOfCaller = (who: string): Voice => (who === "kappa" ? "aoi" : voiceOfSpeaker(who));

/** Short lines the kappa says when a lesson ends (Japanese, English). */
export const CHEERS = {
  done: [
    ["やったね！", "You did it!"],
    ["おつかれさま！", "Good work!"],
    ["いいね！", "Nice!"],
  ],
  perfect: [
    ["かんぺき！", "Perfect!"],
    ["すごい！", "Amazing!"],
  ],
} as const;

/** What the tengu says at his gate (docs/ゲームと学び方.md, 関所), by rank: before the test, after a pass, after a fail.
 * Only words and forms the student has learned by then (at N5's gate: N5 words and the plain style, G77). */
export const GATE_LINES = {
  n5: {
    before: [
      ["よく来た。", "You made it."],
      ["この門の先は、夏の国だ。", "Past this gate is the summer land."],
      ["夏の国に行きたい？それでは、テストだ。", "Want to go to the summer land? Then take this test."],
    ],
    pass: [
      ["よくできた。", "Well done."],
      ["夏の国に行ってもいい。", "You may go on to the summer land."],
    ],
    // between the parts of the test
    grammar: [["言葉は、ここまでだ。次。", "That's all for words. Next."]],
    reading: [["次は、読む、聞く。よく聞いて。", "Next: reading and listening. Listen well."]],
    fail: [
      ["まだだ。", "Not yet."],
      ["もう一度勉強して、また来て。", "Study some more, and come again."],
    ],
  },
  // At N4's Summer Gate (on the Dream Pass): old-fashioned and firm, plain to the student (docs/世界観.md, 4.5 節).
  // From content/syllabus/n4/scenes.json (nihongo-content; kept the same in lib/lesson/gate.test.ts).
  n4: {
    before: [
      ["また会ったな。", "So we meet again."],
      ["夏の旅行は、楽しかったか。", "Did you enjoy your summer journey?"],
      ["この門の先は、秋の国だ。", "Past this gate is the autumn land."],
      ["秋の国に行きたければ、試験を受けてもらおう。", "If you want to go there, you must take my test."],
    ],
    pass: [
      ["よくやった。", "Well done."],
      ["夏の旅行で、ずいぶん強くなったな。", "Your summer journey has made you much stronger."],
      ["秋の国に行ってもよい。", "You may go on to the autumn land."],
    ],
    grammar: [["言葉は、ここまでだ。次は文法だ。", "That's all for words. Next, grammar."]],
    reading: [["最後は、読むことと聞くことだ。しっかり聞きなさい。", "Last: reading and listening. Listen carefully."]],
    fail: [
      ["まだ足りない。", "Not enough yet."],
      ["もう一度復習して、また来なさい。", "Review once more, and come again."],
      ["君なら、きっとできる。", "You can do it. I'm sure of it."],
    ],
  },
} as const;

/** What a town's host says when the student first comes into the town (docs/ゲームと学び方.md, 町に着いたとき), by town
 * number (N5; the first town has none: the journey starts there). Only words and forms learned before the town's
 * first place, and です・ます (docs/世界観.md: the plain style comes at 8-8). Checked in lib/journey.test.ts. */
export type Arrival = { who: CharacterId; lines: readonly (readonly [string, string])[] };
export const ARRIVAL_LINES: Record<number, Arrival> = {
  2: { who: "tanuki", lines: [["ようこそ。", "Welcome!"], ["こんにちは。わたしはたぬきです。", "Hello. I'm Tanuki."]] },
  3: { who: "kitsune", lines: [["こんにちは。ようこそ。", "Hello, and welcome."], ["ここは神社の町です。", "This is the shrine town."]] },
  4: { who: "kitsune", lines: [["おはようございます。", "Good morning."], ["ここはお茶の村です。", "This is the tea village."]] },
  5: { who: "chochin", lines: [["こんばんは！ようこそ！", "Good evening! Welcome!"]] },
  6: { who: "kappa", lines: [["雨ですね。", "It's raining, huh."], ["舟に乗りましょう。", "Let's take the ferry."]] },
  7: { who: "tanuki", lines: [["ここは温泉の町です。", "This is the hot spring town."], ["ゆっくり休んでください。", "Take your time and rest."]] },
  8: { who: "tengu", lines: [["よく来ましたね。", "So, you have come."], ["わたしは天狗です。", "I'm Tengu."], ["上に門があります。", "The gate is up at the top."]] },
};

/** What an N4 town's guest says when the student first comes into the town (the first town too: the region begins
 * there, past the Spring Gate). From content/syllabus/n4/scenes.json (nihongo-content; kept the same in
 * lib/arrival.test.ts). */
export const ARRIVAL_LINES_N4: Record<number, Arrival> = {
  1: { who: "ittan", lines: [["ようこそ。ここは海の町です。", "Welcome. This is a town by the sea."]] },
  2: { who: "karakasa", lines: [["こんにちは！ようこそ。", "Hello! Welcome."], ["冷たいお茶はいかがですか。", "How about some cold green tea?"]] },
  3: { who: "zashiki", lines: [["…こんばんは。", "…Good evening."], ["ここは、古い家が多い町です。", "This town has many old houses."]] },
  4: { who: "amabie", lines: [["こんにちは。", "Hello."], ["今日は、空が暗いですね…。", "The sky is dark today, isn't it…"]] },
  5: { who: "ningyo", lines: [["ようこそ！ここは、みかんがおいしい所ですよ。", "Welcome! The mandarins here are delicious."], ["わたしは、海に住んでいます。", "I live in the sea."]] },
  6: { who: "oni", lines: [["今夜は祭りだよ！", "There's a festival tonight!"], ["僕が太鼓を打つ。でも、ちょっと心配。", "I'm playing the drum. But I'm a little worried."]] },
  7: { who: "nekomata", lines: [["こんばんは。猫又です。", "Good evening. I'm Nekomata."], ["どうぞ、ゆっくり休んでくださいね。", "Please take your time and rest."]] },
  8: { who: "baku", lines: [["…こんばんは。", "…Good evening."], ["お茶はいかがですか。", "Would you like some green tea?"]] },
};

/** Each rank's welcomes, by town number. */
export const ARRIVALS: Record<"n5" | "n4", Record<number, Arrival>> = { n5: ARRIVAL_LINES, n4: ARRIVAL_LINES_N4 };

// Two 32-bit FNV-1a hashes side by side: short, stable, the same in the browser and in Node.
function fnv(s: string, seed: number) {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export const speechText = (text: string) => text.trim();
export const speechKey = (text: string, voice: Voice) => {
  const s = `${voice}|${speechText(text)}`;
  return fnv(s, 0x811c9dc5) + fnv(s, 0x2b2d4f97);
};
export const speechPath = (text: string, voice: Voice = "nanami") => `${voice}/${speechKey(text, voice)}.mp3`;
export const speechUrl = (base: string, text: string, voice: Voice = "nanami") => `${base}/storage/v1/object/public/speech/${speechPath(text, voice)}`;

/** One recording to make: the text the player looks it up by, the voice, and what the voice says (a word's reading
 * for a word written in kanji, so 店 is read みせ, not てん; the tile は as わ). */
export type SpeechLine = { text: string; voice: Voice; say: string };

/** One kana. On its own (あ, は) it is the letter of a kana lesson, read by a voice of its own (scripts/speech.ts). A
 * tile, a word or a reading of one kana is read like the words beside it, so it goes by another name: は・わ, が・が
 * (wordSpeechText). */
export const KANA_LETTER = /^[ぁ-ゖァ-ヺ]$/;
const PARTICLE_SAY: Record<string, string> = { は: "わ", へ: "え" };
/** Lines of this file (the tengu, the arrivals) that the voice misreads: what it reads instead. The player still
 * finds the recording by the line as shown; scripts/speech.ts makes these again on every run. (A lesson line's fix
 * goes in content/syllabus/<rank>/speech-fixes.json.) */
export const LINE_SAY: Record<string, string> = {
  "ようこそ。ここは海の町です。": "ようこそ。ここは海のまちです。", // 町 alone is まち, not ちょう
  "ここは、古い家が多い町です。": "ここは、古い家が多いまちです。",
};

/** A line of this file, with the voice that says it. */
export type SetLine = readonly [ja: string, voice: Voice];
export const cheerLines = (): SetLine[] => Object.values(CHEERS).flatMap((list) => list.map(([ja]): SetLine => [ja, "aoi"]));
export const gateLines = (rank: keyof typeof GATE_LINES): SetLine[] =>
  Object.values<readonly (readonly [string, string])[]>(GATE_LINES[rank]).flatMap((list) => list.map(([ja]): SetLine => [ja, voiceOfCaller("tengu")]));
export const arrivalLines = (town: Arrival | undefined): SetLine[] => town?.lines.map(([ja]): SetLine => [ja, voiceOfCaller(town.who)]) ?? [];
/** A yokai's name, where it is introduced and in the friends' book. */
export const nameLines = (who: readonly { ja: string }[]): SetLine[] => who.map((w): SetLine => [w.ja, "nanami"]);
const allSetLines = (): SetLine[] => [
  ...cheerLines(),
  ...gateLines("n5"),
  ...gateLines("n4"),
  ...Object.values(ARRIVALS).flatMap((rank) => Object.values(rank).flatMap(arrivalLines)),
  ...nameLines([...FRIENDS, ...N4_GUESTS]),
];

/** Every line a place's lessons can play: words and their examples, grammar examples, sentences and their tiles,
 * dialogue lines (in the speaker's voice), phone calls and meetings on the road (in the yokai's voice). Then the lines
 * of this file (`others`, all of them unless given). No duplicates. */
export function speechLines(
  places: {
    words: { label: string; reading: string; ja: string; picture?: string; pos?: string }[];
    grammar: { examples: { ja: string }[]; detail?: { examples: { ja: string }[] } }[];
    sentences: { ja: string; tiles: string[] }[];
    talks?: { who: string; turns: { ja: string }[]; end: { ja: string } }[];
    dialogue: { who: string; ja: string }[];
    homework?: { ja: string }[];
    translate?: { ja: string }[];
    kana?: { label: string; rule: boolean; examples?: { kana: string }[] }[];
    read?: { kana: string }[];
    call?: { from?: string; new?: { word: string }[]; lines: ({ who: string; ja: string } | { who: "you"; ja: string; wrong: string[] })[] };
    meet?: { from?: string; new?: { word: string }[]; lines: ({ who: string; ja: string } | { who: "you"; ja: string; wrong: string[] })[] };
  }[],
  others: readonly SetLine[] = allSetLines(),
): SpeechLine[] {
  const reading = new Map<string, string>();
  for (const p of places) for (const w of p.words) if (w.reading && w.reading !== w.label) reading.set(speechText(w.label), w.reading);
  const out = new Map<string, SpeechLine>();
  const add = (raw: string, voice: Voice = "nanami", say?: string) => {
    const text = speechText(raw);
    if (!text) return;
    const key = `${voice}|${text}`;
    if (!out.has(key)) out.set(key, { text, voice, say: say ?? LINE_SAY[text] ?? reading.get(text) ?? text });
  };
  for (const p of places) {
    for (const w of p.words) {
      add(wordSpeechText(w.label), "nanami", KANA_LETTER.test(w.label) ? w.label : undefined);
      add(w.ja);
      if (w.picture && (!w.pos || w.pos === "noun")) add(`これは${w.label}です。`); // "true or false?" under a picture (nouns only: lib/lesson/kit.ts)
    }
    for (const g of p.grammar) {
      for (const e of g.examples) add(e.ja);
      for (const e of g.detail?.examples ?? []) add(e.ja);
    }
    for (const s of p.sentences) {
      add(s.ja);
      for (const t of s.tiles) {
        // (and as it is read when it is a spare tile in another sentence)
        for (const { text, say } of [tileSpeech(t, s.ja), tileSpeech(t, "")]) add(text, "nanami", say);
      }
    }
    // Kappa's homework and translations put right: "Listen" after the answer (an essay page has no such button)
    for (const h of [...(p.homework ?? []), ...(p.translate ?? [])]) add(h.ja);
    for (const k of p.kana ?? []) {
      if (!k.rule) add(k.label); // a kana letter said on its own
      for (const e of k.examples ?? []) add(e.kana);
    }
    for (const r of p.read ?? []) add(r.kana);
    for (const t of p.talks ?? []) for (const l of [...t.turns, t.end]) add(l.ja, voiceOfSpeaker(t.who));
    for (const l of p.dialogue) {
      add(l.ja, voiceOfSpeaker(l.who));
      add(l.ja); // also spoken in the default voice where a line is a question's prompt
    }
    for (const t of [p.call, p.meet]) if (t?.from) for (const w of t.new ?? []) add(w.word, voiceOfCaller(t.from)); // the talk's new words, on its last page
    const talks: NonNullable<(typeof p)["call"]>["lines"] = [...(p.call?.lines ?? []), ...(p.meet?.lines ?? [])];
    for (const l of talks) {
      add(l.ja, voiceOfCaller(l.who));
      if ("wrong" in l) for (const w of l.wrong) add(w); // read when tapped, answering without talking
    }
  }
  for (const [ja, voice] of others) add(ja, voice);
  return [...out.values()];
}

/**
 * The recording name of a word said on its own (word cards, the dictionary): its writing and reading together, so
 * 店（みせ） and 店（てん） are two recordings. The voice reads the reading. A word of one kana is never named like the letter.
 */
export const wordSpeechText = (label: string, reading?: string) =>
  reading && reading !== label ? `${label}・${reading}` : KANA_LETTER.test(label) ? `${label}・${label}` : label;

/**
 * Sentence tiles written alike but read by their sentence (review, 2026-12-22 and 2026-12-25): 空いて is すいて for a
 * train and あいて for a seat, 十分 is じゅっぷん after a time and じゅうぶん for enough, 何 is なん and なに, 一日です is
 * ついたちです after a month. Such a tile is said by its own recording, named like a word card's (wordSpeechText), so the two readings never share one; how it
 * is read is what its furigana shows (lib/furigana.ts). Other tiles are said by their writing. (tile-speech.test.ts
 * finds a tile of the content that should be here.)
 */
export const READ_BY_SENTENCE: ReadonlySet<string> = new Set(["空いて", "開きます", "開きました", "開く", "一日", "一日です", "一月", "十分", "十分です", "何", "方", "方です", "時", "降り", "降ります", "降りました"]);

/** A tile of one kanji, alone or with です: with nothing beside it the voice may take the kanji's other reading (人です was
 * read にんです, the 高 of 高すぎます こう; 2026-12-29), so its recording is made from the reading in its sentence. (Not a number: the 六 of
 * 六つですね。六百円です。 is no reading of its own.) */
const LONE_KANJI = /^(?![一二三四五六七八九十百千万億])[一-鿿](?:です|でした|だ|な|で)?$/;

/** The recording name and reading of a sentence's tile (a tile not in the sentence, a spare, is read alone). */
export function tileSpeech(tile: string, sentence: string): { text: string; say?: string } {
  const label = tile.trim();
  if (KANA_LETTER.test(label)) {
    const say = PARTICLE_SAY[label] ?? label;
    return { text: wordSpeechText(label, say), say };
  }
  const bySentence = READ_BY_SENTENCE.has(label);
  if (!bySentence && !LONE_KANJI.test(label)) return { text: tile };
  const at = wordAt(sentence, label);
  const say = readingAt(at < 0 ? label : sentence, Math.max(0, at), Math.max(0, at) + label.length);
  return { text: bySentence ? wordSpeechText(label, say) : tile, say };
}

/** One recording per word (writing + reading), for word cards and the dictionary. */
export function wordLines(words: readonly { label: string; reading?: string }[]): SpeechLine[] {
  const out = new Map<string, SpeechLine>();
  for (const w of words) {
    const label = w.label.replace(/^〜/, "").trim();
    if (!label) continue;
    const text = wordSpeechText(label, w.reading);
    if (!out.has(text)) out.set(text, { text, voice: "nanami", say: w.reading || label });
  }
  return [...out.values()];
}
