/**
 * The parts that make exercises from syllabus content (words, sentences), shared by place lessons
 * (lib/lesson/place.ts) and the memory review (lib/lesson/review.ts). Pure: every random choice comes from the
 * context's `rand`, in the order the parts are called, so a seeded lesson stays the same.
 */
import type { BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { shuffle, type Exercise } from "./build";
import { plain } from "./tiles";

// Particles a gap can ask for, and the ones that can often stand in for each other (never offered as wrong).
export const PARTICLES = new Set(["は", "が", "を", "に", "へ", "で", "と", "も", "の", "から", "まで", "や"]);
export const SWAPS: Record<string, string[]> = { は: ["が", "も"], が: ["は", "も"], も: ["は", "が", "を"], を: ["は", "も"], に: ["へ"], へ: ["に"], と: ["や"], や: ["と"] };
/** Two meanings that share a word ("please", "near") could both fit a gap: never offer one against the other. */
const meaningWords = (m: string) => new Set(m.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3));
export const overlaps = (a: string, b: string) => {
  const A = meaningWords(a);
  return [...meaningWords(b)].some((w) => A.has(w));
};
export const KANJI = /[一-鿿]/;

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
};

export type Kit = ReturnType<typeof makeKit>;

export function makeKit(ctx: KitContext) {
  const { rand, known, gated } = ctx;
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
  /** Type the word you hear (dictation). */
  const listenTypeOf = (w: BuiltWord): Exercise | null => {
    const t = typeOf(w);
    return t && t.kind === "type" ? { ...t, listen: true } : null;
  };

  /** The sentence with one tile missing: a particle, or one of its words (then the English tells which). */
  const fillOf = (s: BuiltSentence, want: "particle" | "word"): Exercise | null => {
    if (gated) return null;
    const spots = tileSpots(s);
    if (!spots) return null;
    const labels = new Map(s.words.map((c) => [ctx.wordByCode.get(c)?.label, c] as const));
    const fits = spots.filter((sp, i) => (want === "particle" ? i > 0 && PARTICLES.has(sp.tile) : labels.has(sp.tile) && !sp.tile.includes("〜")));
    if (!fits.length) return null;
    const spot = fits[Math.floor(rand() * fits.length)];
    const before = s.ja.slice(0, spot.at);
    const after = s.ja.slice(spot.at + spot.tile.length);
    const own = new Set(s.tiles);
    const meant = ctx.wordByCode.get(labels.get(spot.tile) ?? "")?.meaning ?? "";
    const pool =
      want === "particle"
        ? [...ctx.particles].filter((x) => !(SWAPS[spot.tile] ?? []).includes(x))
        : known
            .filter((k) => ctx.isCore(k) && !k.label.includes("〜") && !overlaps(k.meaning, meant))
            .map((k) => k.label)
            .filter((x) => !own.has(x));
    const others = shuffle([...new Set(pool.filter((x) => x !== spot.tile && !stillRight(s, before, after, x)))], rand).slice(0, 3);
    if (others.length < 2) return null;
    const all = shuffle([spot.tile, ...others], rand);
    return { kind: "fill", before, after, en: s.en, options: all, answer: all.indexOf(spot.tile), say: s.ja };
  };

  /** "これは X です。" under a picture: true or not? (Once これ is known; half the time it names another word.) */
  const trueFalseOf = (w: BuiltWord): Exercise | null => {
    if (!w.picture || !ctx.koreKnown) return null;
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
    const spots = tileSpots(s);
    if (!spots) return null;
    const fits = spots.map((sp, i) => ({ ...sp, i })).filter((sp) => sp.i > 0 && PARTICLES.has(sp.tile));
    if (!fits.length) return null;
    const spot = fits[Math.floor(rand() * fits.length)];
    const before = s.ja.slice(0, spot.at);
    const after = s.ja.slice(spot.at + spot.tile.length);
    const wrongs = [...ctx.particles].filter(
      (x) => x !== spot.tile && !(SWAPS[spot.tile] ?? []).includes(x) && !(SWAPS[x] ?? []).includes(spot.tile) && !stillRight(s, before, after, x),
    );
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
  /** "Which one doesn't belong?": three known words of one kind and one of another (and the four words). */
  const oddOneOut = (): { x: Exercise; words: BuiltWord[] } | null => {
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
      return { x, words: all };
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
  /** What a sentence means, from the meanings of other readable sentences. */
  const sentenceMeaning = (s: BuiltSentence): Exercise => {
    const o = options(s.en, ctx.sentences.map((x) => x.en));
    return { kind: "choice", label: "What does this mean?", prompt: s.ja, promptJa: true, say: s.ja, options: o.options, optionsJa: false, answer: o.answer };
  };
  /** Build the sentence from its tiles and a few spare ones (heard instead of read with `heard`). */
  const build = (s: BuiltSentence, heard: boolean): Exercise => {
    const own = new Set(s.tiles.map(plain));
    const spare = shuffle([...new Set(ctx.sentences.filter((o) => o !== s).flatMap((o) => o.tiles))].filter((t) => !own.has(plain(t))), rand).slice(
      0,
      Math.min(3, Math.max(2, Math.ceil(s.tiles.length / 2))),
    );
    return { kind: "build", en: s.en, tiles: shuffle([...s.tiles, ...spare], rand), answer: s.ja, accepted: [s.ja, ...s.accepted], ...(heard ? { say: s.ja } : {}) };
  };

  return {
    options,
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
    build,
  };
}
