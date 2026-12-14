/**
 * Builds one lesson of a syllabus place (docs/教材の構成.md), in the same exercise types as set lessons.
 * Every lesson has the same shape: review → new words (each shown, then asked) → grammar tip → match →
 * sentences → (lesson 3) the place's dialogue. Sentences come from this place and recent places and are picked
 * by how much the student still needs to meet their words: this place's words weigh most, the last few places'
 * next, older ones least. Pure and seeded.
 */
import type { BuiltPlace, BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { isGraded, rng, shuffle, type Exercise, type Line, type Phrase } from "./build";
import { wordForms } from "@/lib/glossary";
import { canRead, knownFrom } from "./script";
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

/** The lesson, the items it showed (one entry per meeting, for item_exposures), and for each exercise the items its
 * answer tests (for item memory; empty for cards, tips, stories, matches and saying aloud). */
export function buildPlaceLesson(input: PlaceLessonInput): { exercises: Exercise[]; items: string[]; tested: string[][] } {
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
    ...(polite(w) ? { polite: polite(w) } : {}),
  });
  /** A verb's polite form, for its new-word card. */
  function polite(w: BuiltWord) {
    if (!(w.pos ?? "").startsWith("verb") && !w.group) return undefined;
    return wordForms(w).find(([k]) => k === "Polite")?.[1];
  }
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
  // A place that teaches kana shows text by its reading (romaji for kana not learned yet): no exercise that cuts a
  // sentence into parts or asks a kanji's reading.
  const gated = (here.kana ?? []).length > 0;
  const readingOf = (w: BuiltWord): Exercise | null => {
    if (gated) return null;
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
      const pick = [
        () => wordOfPicture(w) ?? wordFor(w),
        () => hear(w),
        () => trueFalseOf(w) ?? readingOf(w) ?? meaningOf(w),
        () => readingOf(w) ?? trueFalseOf(w) ?? hear(w),
      ][turn % 4];
      return pick();
    }
    const pick = [() => typeOf(w), () => listenTypeOf(w), () => readingOf(w) ?? typeOf(w)][turn % 3];
    return pick() ?? wordFor(w);
  };
  const particlesSeen = new Set<string>();
  for (const p of [place, ...earlier]) for (const s of p.content.sentences) for (const t of s.tiles) if (PARTICLES.has(t)) particlesSeen.add(t);

  /** The sentence with one tile missing: a particle, or one of its words (then the English tells which). */
  const fillOf = (s: BuiltSentence, want: "particle" | "word"): Exercise | null => {
    if (gated) return null;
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

  /** Type the word you hear (dictation). */
  const listenTypeOf = (w: BuiltWord): Exercise | null => {
    const t = typeOf(w);
    return t && t.kind === "type" ? { ...t, listen: true } : null;
  };
  // これは…です can be read once some readable sentence starts that way (これ may come from a place before these).
  const koreKnown = [place, ...earlier].some((p) => p.content.sentences.some((x) => x.ja.startsWith("これは") && x.words.every((c) => taught.has(c))));
  /** "これは X です。" under a picture: true or not? (Once これ is known; half the time it names another word.) */
  const trueFalseOf = (w: BuiltWord): Exercise | null => {
    if (!w.picture || !koreKnown) return null;
    const others = known.filter((k) => k.picture && k.code !== w.code && k.picture !== w.picture && !k.label.includes("〜"));
    const named = rand() < 0.5 || !others.length ? w : others[Math.floor(rand() * others.length)];
    const statement = `これは${named.label}です。`;
    const yes = named === w;
    return {
      kind: "truefalse",
      picture: w.picture,
      statement,
      answer: yes,
      correct: yes ? `True — ${w.label} is “${w.meaning}”.` : `False — this is ${w.label} (${w.meaning}).`,
      say: statement,
    };
  };
  /** The same sentence with a wrong particle: tap it. */
  const spotOf = (s: BuiltSentence): Exercise | null => {
    if (gated) return null;
    const spots: { tile: string; at: number }[] = [];
    let at = 0;
    for (const t of s.tiles) {
      const i = s.ja.indexOf(t, at);
      if (i < 0) return null;
      spots.push({ tile: t, at: i });
      at = i + t.length;
    }
    const fits = spots.map((sp, i) => ({ ...sp, i })).filter((sp) => sp.i > 0 && PARTICLES.has(sp.tile));
    if (!fits.length) return null;
    const spot = fits[Math.floor(rand() * fits.length)];
    const before = s.ja.slice(0, spot.at);
    const after = s.ja.slice(spot.at + spot.tile.length);
    const valid = (x: string) => [s.ja, ...s.accepted].some((a) => plain(a) === plain(before + x + after));
    const wrongs = [...particlesSeen].filter((x) => x !== spot.tile && !(SWAPS[spot.tile] ?? []).includes(x) && !(SWAPS[x] ?? []).includes(spot.tile) && !valid(x));
    if (!wrongs.length) return null;
    const wrong = wrongs[Math.floor(rand() * wrongs.length)];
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
  /** "Which one doesn't belong?": three known words of one kind and one of another. */
  const oddOneOut = (): { x: Exercise; codes: string[] } | null => {
    const byKind = new Map<string, BuiltWord[]>();
    for (const k of known) if (k.category) byKind.set(k.category, [...(byKind.get(k.category) ?? []), k]);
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
      };
      return { x, codes: all.map((w) => w.code) };
    }
    return null;
  };
  /** A picture and three or four sentences: which one goes with it? (Each sentence names one pictured word.) */
  const sentenceForPicture = (sentences: BuiltSentence[]): { x: Exercise; s: BuiltSentence } | null => {
    // Grouped by picture, not by word: two words can share one picture (肉 and 牛肉).
    const pictureOfCode = new Map(known.filter((k) => k.picture).map((k) => [k.code, k.picture!] as const));
    const groups = new Map<string, BuiltSentence[]>();
    for (const x of sentences) {
      const pics = [...new Set(x.words.flatMap((c) => (pictureOfCode.has(c) ? [pictureOfCode.get(c)!] : [])))];
      if (pics.length === 1) groups.set(pics[0], [...(groups.get(pics[0]) ?? []), x]);
    }
    const codes = shuffle([...groups.keys()], rand);
    if (codes.length < 3) return null;
    const picked = codes.slice(0, 4).map((c) => ({ c, x: shuffle(groups.get(c)!, rand)[0] }));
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

  const out: Exercise[] = [];
  const tested: string[][] = [];
  /** An exercise and the items its answer tests (none when it is not graded, or not one answer per item). */
  const add = (x: Exercise, codes: string[] = []) => {
    out.push(x);
    tested.push(isGraded(x) && x.kind !== "match" && x.kind !== "memory" && x.kind !== "say" ? [...new Set(codes)] : []);
  };
  /** The items a sentence (or a dialogue line) tests: its words, and one known alternative for each grammar point. */
  const codesOf = (x: { words: string[]; grammar: string[][] }) => [...x.words, ...x.grammar.map((alts) => alts.find((c) => taught.has(c)) ?? alts[0])];

  // 0. Kana (Kappa's Pond): review earlier kana, then each new kana shown and heard, matched with its romaji, and
  // words read with the kana known so far.
  if (gated) {
    const all = [...earlier.flatMap((p) => p.content.kana ?? []), ...(here.kana ?? [])];
    const knownKana = all.filter((k) => !here.kana!.includes(k) || lesson === 3 || k.lesson <= lesson);
    const letters = knownKana.filter((k) => !k.rule);
    const freshKana = lesson === 3 ? [] : here.kana!.filter((k) => k.lesson === lesson);
    const known = knownFrom(knownKana.map((k) => ({ label: k.label, script: k.script, rule: k.rule })));
    const hearKana = (k: (typeof letters)[number]): Exercise => {
      const others = shuffle(letters.filter((x) => x.script === k.script && x.label !== k.label), rand).slice(0, 3);
      const all4 = shuffle([k, ...others], rand);
      return { kind: "listen", say: k.label, options: all4.map((x) => x.label), answer: all4.indexOf(k), meaning: k.romaji };
    };
    const reviewKana = letters
      .filter((k) => !freshKana.includes(k))
      .sort((a, b) => (seen.get(a.code) ?? 0) - (seen.get(b.code) ?? 0) + (rand() - 0.5))
      .slice(0, lesson === 3 ? 4 : 2);
    for (const k of reviewKana) {
      add(hearKana(k), [k.code]);
      meet([k.code]);
    }
    for (const k of freshKana) {
      if (firstTime) add({ kind: "kana", char: k.label, romaji: k.romaji, rule: k.rule, ...(k.note ? { note: k.note } : {}), examples: k.examples ?? [] });
      if (!k.rule) add(hearKana(k), [k.code]);
      meet([k.code, k.code]);
    }
    // (one letter per sound: て and テ are both te, and a match needs each answer once)
    const oneEach = (ks: typeof letters) => [...new Map(ks.map((k) => [k.romaji, k])).values()];
    const toMatchKana = oneEach(freshKana.filter((k) => !k.rule).length >= 2 ? freshKana.filter((k) => !k.rule) : shuffle(letters, rand)).slice(0, 5);
    if (toMatchKana.length >= 2) add({ kind: "match", pairs: shuffle(toMatchKana, rand).map((k) => ({ ja: k.label, en: k.romaji })) });
    // Then each new letter the other way round: see it, pick its sound (in a new order).
    for (const k of shuffle(freshKana.filter((x) => !x.rule), rand)) {
      const o = options(k.romaji, letters.filter((x) => x.script === k.script).map((x) => x.romaji));
      if (o.options.length >= 3)
        add({ kind: "choice", label: "Which sound is this?", prompt: k.label, promptJa: true, sayAfter: k.label, options: o.options, optionsJa: false, answer: o.answer, correct: `${k.label} = ${k.romaji}` }, [k.code]);
    }
    // Read words written only in kana known now (and the examples of the rules just learned).
    const readable = [...earlier.flatMap((p) => p.content.read ?? []), ...(here.read ?? []), ...freshKana.flatMap((k) => k.examples ?? [])].filter((r) =>
      canRead(r.kana, known),
    );
    const pick = shuffle([...new Map(readable.map((r) => [r.kana, r])).values()], rand).slice(0, lesson === 3 ? 5 : 4);
    // Wrong options: the romaji of any reading word of the town so far (only romaji is shown, so nothing unread).
    const romajiPool = [...earlier.flatMap((p) => p.content.read ?? []), ...(here.read ?? [])].map((x) => x.romaji);
    for (const r of pick) {
      const o = options(r.romaji, [...readable.map((x) => x.romaji), ...romajiPool]);
      if (o.options.length < 3) continue;
      // (it tests the letters it is written with)
      const letterCodes = letters.filter((k) => r.kana.includes(k.label)).map((k) => k.code);
      add({ kind: "choice", label: "How do you read this?", prompt: r.kana, promptJa: true, sayAfter: r.kana, options: o.options, optionsJa: false, answer: o.answer, correct: `${r.kana} = ${r.romaji} (${r.en})` }, letterCodes);
    }
  }

  // 1. Review: the words met before this lesson that most need meeting again (2, 3, then 4 in the last lesson,
  // which also goes back over this place's own words), asked harder the more often they have been met.
  const freshHere = new Set(here.words.filter((w) => lesson !== 3 && w.lesson === lesson).map((w) => w.code));
  const reviewable = known
    .filter((w) => !freshHere.has(w.code) && (seqOf(w.code) < place.seq || here.words.some((h) => h.code === w.code && h.lesson < lesson)))
    .sort((a, b) => need(b.code) * weight(b.code) - need(a.code) * weight(a.code) + (rand() - 0.5));
  reviewable.slice(0, lesson + 1).forEach((w, i) => {
    add(askWord(w, i + lesson), [w.code]);
    meet([w.code]);
  });
  if (lesson >= 2) {
    const odd = oddOneOut();
    if (odd) add(odd.x, odd.codes);
  }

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
    if (firstTime) add({ kind: "intro", phrase: phrase(w, i) });
    add(pictureOf(w) ?? meaningOf(w), [w.code]);
    // Many new words at once (a long list): words to know only are asked once, and fewer looks back.
    const many = fresh.length > 5;
    if (!(many && w.tier === "know")) add(i % 3 === 0 || w.tier === "know" ? hear(w) : i % 3 === 1 ? wordFor(w) : (trueFalseOf(w) ?? hear(w)), [w.code]);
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
    const s = many && w.tier === "know" ? undefined : readable[0];
    if (s) {
      inContext.push(s);
      const o = options(s.en, pool.map((p) => p.s.en));
      add({ kind: "choice", label: "What does this mean?", prompt: s.ja, promptJa: true, say: s.ja, options: o.options, optionsJa: false, answer: o.answer }, codesOf(s));
      meet([...s.words, ...s.grammar.map((alts) => alts.find((c) => knownNow.has(c)) ?? alts[0])]);
    }
    if (i > 0 && (!many || i % 2 === 1)) {
      const before = fresh[i - 1];
      add(wordOfPicture(before) ?? (before.tier === "know" ? meaningOf(before) : wordFor(before)), [before.code]);
      meet([before.code]);
    }
  });

  // 3. Grammar introduced in this lesson.
  for (const g of here.grammar.filter((g) => lesson !== 3 && g.lesson === lesson)) {
    if (firstTime) add({ kind: "tip", tip: { pattern: g.label, explanation: g.explain, examples: g.examples.slice(0, 2), ...(g.detail ? { detail: g.detail } : {}) } });
    meet([g.code]);
  }

  // 4. Match: this lesson's new words, or this place's words that need meeting most.
  // (each word and each meaning once: a match finds pairs by them)
  const toMatch = (fresh.length >= 2 ? fresh : here.words.filter((w) => taught.has(w.code)).sort((a, b) => need(b.code) - need(a.code)))
    .filter((w, i, all) => all.findIndex((o) => o.meaning === w.meaning || o.label === w.label) === i)
    .slice(0, 4);
  if (toMatch.length >= 2) {
    // Lesson 3 turns it into a memory game (cards face down).
    add(
      lesson === 3 && toMatch.length >= 3
        ? { kind: "memory", pairs: shuffle(toMatch, rand).map((w) => ({ ja: w.label, en: w.meaning, ...(w.picture ? { picture: w.picture } : {}) })) }
        : { kind: "match", pairs: shuffle(toMatch, rand).map((w) => ({ ja: w.label, en: w.meaning })) },
    );
    meet(toMatch.map((w) => w.code));
  }
  // Say five words aloud in a row: this lesson's new words, then the words most in need of meeting.
  const sayWords = [...fresh, ...known.filter((k) => !fresh.includes(k)).sort((a, b) => need(b.code) * weight(b.code) - need(a.code) * weight(a.code))]
    .filter((w) => !w.label.includes("〜"))
    .slice(0, 5);
  if (sayWords.length >= 3) {
    add({
      kind: "say",
      unit: "word",
      items: sayWords.map((w) => ({ text: w.label, en: w.meaning, answers: [...new Set([w.label, w.reading].filter(Boolean))], ...(w.picture ? { picture: w.picture } : {}) })),
    });
    meet(sayWords.map((w) => w.code));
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
  // A different task for each sentence: read it, build it, fill its particle, build it from hearing, find the
  // wrong particle, fill a word.
  chosen.forEach((s, i) => {
    const turn = (i + lesson - 1) % 6;
    if (turn === 0) {
      const o = options(s.en, others.map((x) => x.en));
      add({ kind: "choice", label: "What does this mean?", prompt: s.ja, promptJa: true, say: s.ja, options: o.options, optionsJa: false, answer: o.answer }, codesOf(s));
    } else if (turn === 2) add(fillOf(s, "particle") ?? build(s, false), codesOf(s));
    else if (turn === 3) add(build(s, true), codesOf(s));
    else if (turn === 4) add(spotOf(s) ?? fillOf(s, "particle") ?? build(s, false), codesOf(s));
    else if (turn === 5) add(fillOf(s, "word") ?? spotOf(s) ?? build(s, false), codesOf(s));
    else add(build(s, false), codesOf(s));
  });
  // Say three sentences aloud: the new words' sentences, then the ones just practised (lessons 1 and 2).
  if (lesson !== 3) {
    const toSay = [...new Set([...inContext, ...chosen])].slice(0, 3);
    if (toSay.length >= 2) add({ kind: "say", unit: "sentence", items: toSay.map((x) => ({ text: x.ja, en: x.en, answers: [x.ja, ...x.accepted] })) });
  }
  // And one picture to match with its sentence, from the sentences the student can read.
  const withPicture = sentenceForPicture(others);
  if (withPicture) {
    const at = Math.max(0, out.length - chosen.length);
    out.splice(at, 0, withPicture.x);
    tested.splice(at, 0, codesOf(withPicture.s));
  }

  // 6. Lesson 3 ends with the place's scene and two questions on it.
  if (lesson === 3 && here.dialogue.length) {
    const lines: Line[] = here.dialogue.map((l) => ({ name: SPEAKER[l.who] ?? l.who, side: l.who === "you" ? "a" : "b", ja: l.ja, en: l.en }));
    // First hear the scene without its text and answer a question on it; then read it.
    const q = here.questions?.length ? here.questions[Math.floor(rand() * here.questions.length)] : null;
    if (q) {
      const all = shuffle([q.right, ...q.wrong], rand);
      add({ kind: "comprehend", lines, question: q.question, options: all, answer: all.indexOf(q.right) }, here.dialogue.flatMap(codesOf));
    }
    add({ kind: "story", lines });
    // Then: what a line means, and how you answer someone (pick your reply from your lines in the scenes so far).
    // Wrong replies come from other scenes: lines from this one could fit too.
    const yours = [...new Set(earlier.flatMap((p) => p.content.dialogue.filter((l) => l.who === "you").map((l) => l.ja)))];
    const replies = here.dialogue.flatMap((l, j) => (l.who === "you" && j > 0 && here.dialogue[j - 1].who !== "you" ? [{ to: here.dialogue[j - 1], me: l }] : []));
    const asked = shuffle(replies, rand).slice(0, 2);
    for (const l of shuffle(here.dialogue, rand).slice(0, asked.length ? 1 : 2)) {
      const o = options(l.en, here.dialogue.map((x) => x.en));
      add({ kind: "choice", label: l.who === "you" ? "What do you say?" : `What does ${SPEAKER[l.who] ?? l.who} say?`, prompt: l.ja, promptJa: true, say: l.ja, voice: voiceOfSpeaker(l.who), options: o.options, optionsJa: false, answer: o.answer }, codesOf(l));
    }
    for (const { to, me } of asked) {
      const o = options(me.ja, yours);
      if (o.options.length < 3) continue;
      add({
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
      }, codesOf(me));
    }
    // Play your part: say your lines of the scene aloud, in order.
    const mine = here.dialogue.filter((l) => l.who === "you");
    if (mine.length) add({ kind: "say", unit: "sentence", items: mine.slice(0, 4).map((l) => ({ text: l.ja, en: l.en, answers: [l.ja] })) });
    for (const l of here.dialogue) meet([...l.words, ...l.grammar.map((alts) => alts[0])]);
  }
  return { exercises: out, items, tested };
}
