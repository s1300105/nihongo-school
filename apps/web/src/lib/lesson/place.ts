/**
 * Builds one lesson of a syllabus place (docs/教材の構成.md), in the same exercise types as set lessons.
 * Every lesson has the same shape: review → new words (each shown, then asked) → grammar tip → match →
 * sentences → (lesson 3) the place's dialogue. Sentences come from this place and recent places and are picked
 * by how much the student still needs to meet their words: this place's words weigh most, the last few places'
 * next, older ones least. Pure and seeded.
 */
import type { BuiltPlace, BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { rng, shuffle, type Exercise, type Line, type Phrase } from "./build";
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

  const out: Exercise[] = [];

  // 1. Review: two earlier words that most need meeting again.
  const reviewable = known
    .filter((w) => seqOf(w.code) < place.seq)
    .sort((a, b) => need(b.code) * weight(b.code) - need(a.code) * weight(a.code) + (rand() - 0.5));
  reviewable.slice(0, 2).forEach((w, i) => {
    out.push(i === 0 ? (pictureOf(w) ?? meaningOf(w)) : hear(w));
    meet([w.code]);
  });

  // 2. New words: shown then asked (a replay only asks).
  const fresh = lesson === 3 ? [] : here.words.filter((w) => w.lesson === lesson);
  fresh.forEach((w, i) => {
    if (firstTime) out.push({ kind: "intro", phrase: phrase(w, i) });
    out.push(w.tier === "know" || i % 2 === 0 ? (pictureOf(w) ?? meaningOf(w)) : wordFor(w));
    meet([w.code, w.code]);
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
  const pool: { s: BuiltSentence; seq: number }[] = [];
  for (const p of [place, ...earlier]) {
    for (const s of p.content.sentences) {
      const ok = s.words.every((c) => taught.has(c)) && s.grammar.every((alts) => alts.some((c) => taught.has(c)));
      if (ok) pool.push({ s, seq: p.seq });
    }
  }
  const freshCodes = new Set(fresh.map((w) => w.code));
  const chosen: BuiltSentence[] = [];
  for (let k = 0; k < SENTENCES[lesson] && pool.length; k++) {
    let best = -1;
    let bestScore = -Infinity;
    pool.forEach(({ s }, i) => {
      if (chosen.includes(s)) return;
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
  chosen.forEach((s, i) => {
    if (i % 2 === 0) {
      const o = options(s.en, others.map((x) => x.en));
      out.push({ kind: "choice", label: "What does this mean?", prompt: s.ja, promptJa: true, say: s.ja, options: o.options, optionsJa: false, answer: o.answer });
    } else {
      const own = new Set(s.tiles.map(plain));
      const spare = shuffle([...new Set(others.filter((o) => o !== s).flatMap((o) => o.tiles))].filter((t) => !own.has(plain(t))), rand).slice(
        0,
        Math.min(3, Math.max(2, Math.ceil(s.tiles.length / 2))),
      );
      out.push({ kind: "build", en: s.en, tiles: shuffle([...s.tiles, ...spare], rand), answer: s.ja, accepted: [s.ja, ...s.accepted] });
    }
  });

  // 6. Lesson 3 ends with the place's scene and two questions on it.
  if (lesson === 3 && here.dialogue.length) {
    const lines: Line[] = here.dialogue.map((l) => ({ name: SPEAKER[l.who] ?? l.who, side: l.who === "you" ? "a" : "b", ja: l.ja, en: l.en }));
    out.push({ kind: "story", lines });
    for (const l of shuffle(here.dialogue, rand).slice(0, 2)) {
      const o = options(l.en, here.dialogue.map((x) => x.en));
      out.push({ kind: "choice", label: l.who === "you" ? "What do you say?" : `What does ${SPEAKER[l.who] ?? l.who} say?`, prompt: l.ja, promptJa: true, say: l.ja, options: o.options, optionsJa: false, answer: o.answer });
    }
    for (const l of here.dialogue) meet([...l.words, ...l.grammar.map((alts) => alts[0])]);
  }
  return { exercises: out, items };
}
