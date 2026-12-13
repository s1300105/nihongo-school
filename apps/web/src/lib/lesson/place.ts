/**
 * Builds one lesson of a syllabus place (docs/教材の構成.md), in the same exercise types as set lessons.
 * Every lesson has the same shape: review → new words (each shown, then asked) → grammar tip → match →
 * sentences → (lesson 3) the place's dialogue. Sentences come from this place and recent places and are picked
 * by how much the student still needs to meet their words: this place's words weigh most, the last few places'
 * next, older ones least. Pure and seeded.
 */
import type { BuiltPlace, BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { rng, shuffle, type Exercise, type Line, type Phrase } from "./build";
import { voiceOfSpeaker } from "@/lib/speech";
import { plain } from "./tiles";

export type PlaceData = { seq: number; content: BuiltPlace };
export type PlaceLessonInput = {
  place: PlaceData;
  earlier: PlaceData[]; // recent places before this one that have content (any order)
  before: Set<string>; // every syllabus code taught before this place (from the syllabus, content or not)
  seen: Map<string, number>; // meetings so far, by syllabus code
  lesson: 1 | 2 | 3;
  firstTime: boolean;
  seed: number;
};

/** Meetings to aim for (docs/教材の構成.md): words to use 15, words to know 6, grammar 12. */
export const TARGET = { use: 15, know: 6, grammar: 12 };
const RECENT = 3; // places that count as "the last few"
const SENTENCES = { 1: 5, 2: 5, 3: 6 } as const;

// Particles a gap can ask for, and the ones that can often stand in for each other (never offered as wrong).
const PARTICLES = new Set(["は", "が", "を", "に", "へ", "で", "と", "も", "の", "から", "まで", "や"]);
const SWAPS: Record<string, string[]> = { は: ["が", "も"], が: ["は", "も"], も: ["は", "が", "を"], を: ["は", "も"], に: ["へ"], へ: ["に"], と: ["や"], や: ["と"] };
/** Two meanings that share a word ("please", "near") could both fit a gap: never offer one against the other. */
const meaningWords = (m: string) => new Set(m.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3));
const overlaps = (a: string, b: string) => {
  const A = meaningWords(a);
  return [...meaningWords(b)].some((w) => A.has(w));
};
const KANJI = /[\u4e00-\u9fff]/;

const SPEAKER: Record<string, string> = { you: "You", kappa: "Kappa", tanuki: "Tanuki", kitsune: "Kitsune", tengu: "Tengu", chochin: "Chochin" };

export function buildPlaceLesson(input: PlaceLessonInput): { exercises: Exercise[]; items: string[] } {
  const { place, earlier, seen, lesson, firstTime } = input;
  const rand = rng(input.seed * 37 + lesson);
  const here = place.content;

  // What the student knows by the end of this lesson's introductions.
  const taught = new Set<string>(input.before);
  for (const p of earlier) {
    for (const w of p.content.words) taught.add(w.code);
    for (const g of p.content.grammar) taught.add(g.code);
  }
  for (const w of here.words) if (lesson === 3 || w.lesson <= lesson) taught.add(w.code);
  for (const g of here.grammar) if (lesson === 3 || g.lesson <= lesson) taught.add(g.code);

  const words = new Map<string, { word: BuiltWord; seq: number }>();
  for (const p of [...earlier, place]) for (const w of p.content.words) words.set(w.code, { word: w, seq: p.seq });
  const tiers = new Map<string, number>();
  for (const p of [...earlier, place]) {
    for (const w of p.content.words) tiers.set(w.code, w.tier === "know" ? TARGET.know : TARGET.use);
    for (const g of p.content.grammar) tiers.set(g.code, TARGET.grammar);
  }
  const met = new Map(seen);
  const need = (code: string) => Math.max(0, (tiers.get(code) ?? 0) - (met.get(code) ?? 0));
  const seqOf = (code: string) => words.get(code)?.seq ?? [...earlier, place].find((p) => p.content.grammar.some((g) => g.code === code))?.seq ?? 0;
  const weight = (code: string) => {
    const s = seqOf(code);
    return s === place.seq ? 3 : s >= place.seq - RECENT ? 2 : 1;
  };
  const items: string[] = [];
  const meet = (codes: string[]) => {
    for (const c of codes) {
      items.push(c);
      met.set(c, (met.get(c) ?? 0) + 1);
    }
  };

  const known = [...words.values()].filter((w) => taught.has(w.word.code)).map((w) => w.word);
  const phrase = (w: BuiltWord, i: number): Phrase => ({
    position: i + 1,
    expression: w.label,
    reading: w.reading,
    meaning: w.meaning,
    exampleJa: w.ja,
    exampleEn: w.en,
    ...(w.picture ? { picture: w.picture } : {}),
  });
  const options = (answer: string, pool: string[], n = 3) => {
    const others = shuffle([...new Set(pool.filter((p) => plain(p) !== plain(answer)))], rand).slice(0, n);
    const all = shuffle([answer, ...others], rand);
    return { options: all, answer: all.indexOf(answer) };
  };
  const meaningOf = (w: BuiltWord): Exercise => {
    const o = options(w.meaning, known.map((k) => k.meaning));
    return { kind: "choice", label: "What does this mean?", prompt: w.label, promptJa: true, say: w.label, options: o.options, optionsJa: false, answer: o.answer };
  };
  const wordFor = (w: BuiltWord): Exercise => {
    const o = options(w.label, known.filter((k) => k.tier === "use").map((k) => k.label));
    return { kind: "choice", label: "How do you say this?", prompt: w.meaning, promptJa: false, options: o.options, optionsJa: true, answer: o.answer };
  };
  const hear = (w: BuiltWord): Exercise => {
    const o = options(w.label, known.map((k) => k.label));
    return { kind: "listen", say: w.label, options: o.options, answer: o.answer, meaning: w.meaning };
  };

  /** "Which one is X?" with three other known words' pictures, when the word and three others have one. */
  const pictureOf = (w: BuiltWord): Exercise | null => {
    if (!w.picture) return null;
    const seenPics = new Set([w.picture]);
    const others = shuffle(known.filter((k) => k.picture && k.code !== w.code), rand).filter((k) => !seenPics.has(k.picture!) && seenPics.add(k.picture!));
    if (others.length < 3) return null;
    const all = shuffle([w, ...others.slice(0, 3)], rand);
    return { kind: "picture", prompt: w.label, say: w.label, options: all.map((k) => k.picture!), meanings: all.map((k) => k.meaning), answer: all.indexOf(w) };
  };


  /** "What is this?" with a picture and four Japanese words. */
  const wordOfPicture = (w: BuiltWord): Exercise | null => {
    if (!w.picture) return null;
    const o = options(w.label, known.filter((k) => k.picture !== w.picture).map((k) => k.label));
    if (o.options.length < 3) return null;
    return { kind: "choice", label: "What is this?", prompt: "", promptJa: true, picture: w.picture, sayAfter: w.label, options: o.options, optionsJa: true, answer: o.answer, correct: `${w.label} — ${w.meaning}` };
  };
  /** "How do you read this?" for a word written in kanji. */
  const readingOf = (w: BuiltWord): Exercise | null => {
    if (!KANJI.test(w.label) || w.reading === w.label) return null;
    const o = options(w.reading, known.filter((k) => KANJI.test(k.label) && k.reading !== k.label).map((k) => k.reading));
    if (o.options.length < 3) return null;
    return { kind: "choice", label: "How do you read this?", prompt: w.label, promptJa: true, sayAfter: w.label, options: o.options, optionsJa: true, answer: o.answer, correct: `${w.label} — ${w.reading}` };
  };
  /** Type the word for its meaning (and picture). */
  const typeOf = (w: BuiltWord): Exercise | null => {
    if (/[A-Za-z0-9０-９]/.test(w.label)) return null;
    return {
      kind: "type",
      prompt: w.meaning,
      ...(w.picture ? { picture: w.picture } : {}),
      answers: [...new Set([w.label, w.reading])],
      show: w.reading && w.reading !== w.label ? `${w.label}（${w.reading}）` : w.label,
      say: w.label,
    };
  };
  /** Harder the more often the word has been met: recognise it, then pick it from its meaning or sound, then
   * write it. Words to know only are never asked to be written. */
  const askWord = (w: BuiltWord, turn: number): Exercise => {
    const m = seen.get(w.code) ?? 0;
    if (m < 4) return (turn % 2 === 0 ? pictureOf(w) : null) ?? meaningOf(w);
    if (m < 8 || w.tier === "know") {
      const pick = [() => wordOfPicture(w) ?? wordFor(w), () => hear(w), () => readingOf(w) ?? meaningOf(w)][turn % 3];
      return pick();
    }
    return (turn % 3 === 2 ? readingOf(w) : null) ?? typeOf(w) ?? wordFor(w);
  };
  const particlesSeen = new Set<string>();
  for (const p of [place, ...earlier]) for (const s of p.content.sentences) for (const t of s.tiles) if (PARTICLES.has(t)) particlesSeen.add(t);

  /** The sentence with one tile missing: a particle, or one of its words (then the English tells which). */
  const fillOf = (s: BuiltSentence, want: "particle" | "word"): Exercise | null => {
    const spots: { tile: string; at: number }[] = [];
    let at = 0;
    for (const t of s.tiles) {
      const i = s.ja.indexOf(t, at);
      if (i < 0) return null;
      spots.push({ tile: t, at: i });
      at = i + t.length;
    }
    const labels = new Map(s.words.map((c) => [words.get(c)?.word.label, c] as const));
    const fits = spots.filter((sp, i) => (want === "particle" ? i > 0 && PARTICLES.has(sp.tile) : labels.has(sp.tile) && !sp.tile.includes("〜")));
    if (!fits.length) return null;
    const spot = fits[Math.floor(rand() * fits.length)];
    const before = s.ja.slice(0, spot.at);
    const after = s.ja.slice(spot.at + spot.tile.length);
    const valid = (x: string) => [s.ja, ...s.accepted].some((a) => plain(a) === plain(before + x + after));
    const own = new Set(s.tiles);
    const meant = words.get(labels.get(spot.tile) ?? "")?.word.meaning ?? "";
    const pool =
      want === "particle"
        ? [...particlesSeen].filter((x) => !(SWAPS[spot.tile] ?? []).includes(x))
        : known
            .filter((k) => (k.tier === "use" || seqOf(k.code) === place.seq) && !k.label.includes("〜") && !overlaps(k.meaning, meant))
            .map((k) => k.label)
            .filter((x) => !own.has(x));
    const others = shuffle([...new Set(pool.filter((x) => x !== spot.tile && !valid(x)))], rand).slice(0, 3);
    if (others.length < 2) return null;
    const all = shuffle([spot.tile, ...others], rand);
    return { kind: "fill", before, after, en: s.en, options: all, answer: all.indexOf(spot.tile), say: s.ja };
  };

  const out: Exercise[] = [];

  // 1. Review: the words met before this lesson that most need meeting again (2, 3, then 4 in the last lesson,
  // which also goes back over this place's own words), asked harder the more often they have been met.
  const freshHere = new Set(here.words.filter((w) => lesson !== 3 && w.lesson === lesson).map((w) => w.code));
  const reviewable = known
    .filter((w) => !freshHere.has(w.code) && (seqOf(w.code) < place.seq || here.words.some((h) => h.code === w.code && h.lesson < lesson)))
    .sort((a, b) => need(b.code) * weight(b.code) - need(a.code) * weight(a.code) + (rand() - 0.5));
  reviewable.slice(0, lesson + 1).forEach((w, i) => {
    out.push(askWord(w, i + lesson));
    meet([w.code]);
  });

  // Sentences the student can read by the end of this lesson's introductions.
  const pool: { s: BuiltSentence; seq: number }[] = [];
  for (const p of [place, ...earlier]) {
    for (const s of p.content.sentences) {
      const ok = s.words.every((c) => taught.has(c)) && s.grammar.every((alts) => alts.some((c) => taught.has(c)));
      if (ok) pool.push({ s, seq: p.seq });
    }
  }

  // 2. New words, one at a time, each practised before the next comes: shown (a replay skips the card), asked
  // two ways, read in a sentence that uses only what is known by then, and the word before it asked again.
  const fresh = lesson === 3 ? [] : here.words.filter((w) => w.lesson === lesson);
  const lessonGrammar = new Set(here.grammar.filter((g) => lesson !== 3 && g.lesson === lesson).map((g) => g.code));
  const knownNow = new Set([...taught].filter((c) => !fresh.some((f) => f.code === c) && !lessonGrammar.has(c)));
  const inContext: BuiltSentence[] = [];
  fresh.forEach((w, i) => {
    knownNow.add(w.code);
    if (firstTime) out.push({ kind: "intro", phrase: phrase(w, i) });
    out.push(pictureOf(w) ?? meaningOf(w));
    out.push(w.tier === "know" || i % 2 === 0 ? hear(w) : wordFor(w));
    meet([w.code, w.code, w.code]);
    const readable = pool
      .map((p) => p.s)
      .filter(
        (x) =>
          !inContext.includes(x) &&
          x.words.includes(w.code) &&
          x.words.every((c) => knownNow.has(c)) &&
          x.grammar.every((alts) => alts.some((c) => knownNow.has(c))),
      )
      .sort((a, b) => a.tiles.length - b.tiles.length + (rand() - 0.5) * 2);
    const s = readable[0];
    if (s) {
      inContext.push(s);
      const o = options(s.en, pool.map((p) => p.s.en));
      out.push({ kind: "choice", label: "What does this mean?", prompt: s.ja, promptJa: true, say: s.ja, options: o.options, optionsJa: false, answer: o.answer });
      meet([...s.words, ...s.grammar.map((alts) => alts.find((c) => knownNow.has(c)) ?? alts[0])]);
    }
    if (i > 0) {
      const before = fresh[i - 1];
      out.push(wordOfPicture(before) ?? (before.tier === "know" ? meaningOf(before) : wordFor(before)));
      meet([before.code]);
    }
  });

  // 3. Grammar introduced in this lesson.
  for (const g of here.grammar.filter((g) => lesson !== 3 && g.lesson === lesson)) {
    if (firstTime) out.push({ kind: "tip", tip: { pattern: g.label, explanation: g.explain, examples: g.examples.slice(0, 2) } });
    meet([g.code]);
  }

  // 4. Match: this lesson's new words, or this place's words that need meeting most.
  const toMatch = (fresh.length >= 2 ? fresh : here.words.filter((w) => taught.has(w.code)).sort((a, b) => need(b.code) - need(a.code))).slice(0, 4);
  if (toMatch.length >= 2) {
    out.push({ kind: "match", pairs: shuffle(toMatch, rand).map((w) => ({ ja: w.label, en: w.meaning })) });
    meet(toMatch.map((w) => w.code));
  }

  // 5. Sentences: only ones the student can read now, picked one by one for what is still most needed.
  const freshCodes = new Set(fresh.map((w) => w.code));
  const chosen: BuiltSentence[] = [];
  for (let k = 0; k < Math.max(2, SENTENCES[lesson] - inContext.length) && pool.length; k++) {
    let best = -1;
    let bestScore = -Infinity;
    pool.forEach(({ s }, i) => {
      if (chosen.includes(s) || inContext.includes(s)) return;
      const codes = [...new Set([...s.words, ...s.grammar.map((alts) => alts.find((c) => taught.has(c)) ?? alts[0])])];
      const score =
        codes.reduce((a, c) => a + need(c) * weight(c) + (freshCodes.has(c) ? 10 : 0), 0) / Math.sqrt(codes.length || 1) + rand() * 2;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best < 0) break;
    const s = pool[best].s;
    chosen.push(s);
    meet([...s.words, ...s.grammar.map((alts) => alts.find((c) => taught.has(c)) ?? alts[0])]);
  }
  const others = pool.map((p) => p.s);
  const build = (s: BuiltSentence, heard: boolean): Exercise => {
    const own = new Set(s.tiles.map(plain));
    const spare = shuffle([...new Set(others.filter((o) => o !== s).flatMap((o) => o.tiles))].filter((t) => !own.has(plain(t))), rand).slice(
      0,
      Math.min(3, Math.max(2, Math.ceil(s.tiles.length / 2))),
    );
    return { kind: "build", en: s.en, tiles: shuffle([...s.tiles, ...spare], rand), answer: s.ja, accepted: [s.ja, ...s.accepted], ...(heard ? { say: s.ja } : {}) };
  };
  // A different task for each sentence: read it, build it, fill its particle, build it from hearing, fill a word.
  chosen.forEach((s, i) => {
    const turn = (i + lesson - 1) % 5;
    if (turn === 0) {
      const o = options(s.en, others.map((x) => x.en));
      out.push({ kind: "choice", label: "What does this mean?", prompt: s.ja, promptJa: true, say: s.ja, options: o.options, optionsJa: false, answer: o.answer });
    } else if (turn === 2) out.push(fillOf(s, "particle") ?? build(s, false));
    else if (turn === 3) out.push(build(s, true));
    else if (turn === 4) out.push(fillOf(s, "word") ?? fillOf(s, "particle") ?? build(s, false));
    else out.push(build(s, false));
  });

  // 6. Lesson 3 ends with the place's scene and two questions on it.
  if (lesson === 3 && here.dialogue.length) {
    const lines: Line[] = here.dialogue.map((l) => ({ name: SPEAKER[l.who] ?? l.who, side: l.who === "you" ? "a" : "b", ja: l.ja, en: l.en }));
    out.push({ kind: "story", lines });
    // Then: what a line means, and how you answer someone (pick your reply from your lines in the scenes so far).
    // Wrong replies come from other scenes: lines from this one could fit too.
    const yours = [...new Set(earlier.flatMap((p) => p.content.dialogue.filter((l) => l.who === "you").map((l) => l.ja)))];
    const replies = here.dialogue.flatMap((l, j) => (l.who === "you" && j > 0 && here.dialogue[j - 1].who !== "you" ? [{ to: here.dialogue[j - 1], me: l }] : []));
    const asked = shuffle(replies, rand).slice(0, 2);
    for (const l of shuffle(here.dialogue, rand).slice(0, asked.length ? 1 : 2)) {
      const o = options(l.en, here.dialogue.map((x) => x.en));
      out.push({ kind: "choice", label: l.who === "you" ? "What do you say?" : `What does ${SPEAKER[l.who] ?? l.who} say?`, prompt: l.ja, promptJa: true, say: l.ja, voice: voiceOfSpeaker(l.who), options: o.options, optionsJa: false, answer: o.answer });
    }
    for (const { to, me } of asked) {
      const o = options(me.ja, yours);
      if (o.options.length < 3) continue;
      out.push({
        kind: "choice",
        label: `${SPEAKER[to.who] ?? to.who} says this. How do you answer?`,
        prompt: to.ja,
        promptJa: true,
        say: to.ja,
        voice: voiceOfSpeaker(to.who),
        options: o.options,
        optionsJa: true,
        answer: o.answer,
        correct: `${me.ja} — ${me.en}`,
      });
    }
    for (const l of here.dialogue) meet([...l.words, ...l.grammar.map((alts) => alts[0])]);
  }
  return { exercises: out, items };
}
