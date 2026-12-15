/**
 * Kappa's homework (the end of a memory review, docs/ゲームと学び方.md): two or three sentences from Kappa's diary,
 * each with one mistake to tap and put right. Made by rule, not by AI: a right sentence the student can read is
 * broken in one place — a particle swapped for one that cannot stand there, a word swapped for its opposite or for
 * another word of its kind (the English then says otherwise), or a verb or adjective put in a form the English
 * does not mean. The sentences are picked for the student's weak items of the day, and the kind of mistake for
 * what the item is (a grammar point → its particle, a verb or adjective → its form, a word → the word).
 *
 * The student fixes it with a reason card: the piece it should be and why — a particle with what it does, a word or
 * a form with what it means. The other cards are other pieces, each with its own (true) reason that does not fit.
 */
import type { BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { wordForms } from "@/lib/glossary";
import { shuffle, type Exercise } from "./build";
import { overlaps, PARTICLES, stillRight, SWAPS, tileSpots } from "./kit";

export type FixExercise = Extract<Exercise, { kind: "fix" }>;
export type ErrorType = FixExercise["errorType"];

/** What each particle does, for the explanation. */
const ROLE: Record<string, string> = {
  は: "は marks what you are talking about",
  が: "が marks who or what does it, or what there is",
  を: "the thing you act on takes を",
  に: "a time, a place you go to, or where something is takes に",
  へ: "the way you go takes へ",
  で: "the place where you do something, or what you use, takes で",
  と: "と means “and” or “with”",
  も: "も means “too”",
  の: "の joins two nouns: A の B is “A's B”",
  から: "から means “from”",
  まで: "まで means “until” or “as far as”",
  や: "や lists things: “and so on”",
};

export type HomeworkInput = {
  sentences: BuiltSentence[]; // sentences the student can read
  words: Map<string, BuiltWord>; // words in scope, by code
  known: BuiltWord[]; // words the student has met
  grammarLabels: Map<string, string>; // grammar points by code (their patterns)
  particles: Set<string>; // particles the student has seen
  weak: Map<string, number>; // today's items and how weak each is (higher: weaker)
  rand: () => number;
  count?: number;
};

/** What each particle does, short, for the reason cards. */
export const PARTICLE_REASON: Record<string, string> = {
  は: "marks what you are talking about",
  が: "marks who does it, or what there is",
  を: "marks the thing you act on",
  に: "a time, a place you go to, or where something is",
  へ: "the way you are going",
  で: "where you do something, or what you use",
  と: "“and” between things, or “with” someone",
  も: "“too”, “also”",
  の: "joins two nouns: A の B is “A's B”",
  から: "“from”",
  まで: "“until”, “as far as”",
  や: "“and so on”, in a list",
};

type Card = FixExercise["cards"][number];
type Made = { x: FixExercise; codes: string[] };

/** The homework: up to `count` (3) sentences, each with one mistake; fewer when not enough sentences can be broken. */
export function makeHomework(input: HomeworkInput): Made[] {
  const { rand } = input;
  const count = input.count ?? 3;
  // Kinds of form the student has met: only these may be the wrong (or the offered) form.
  const metKinds = metFormKinds(input.sentences, input.known);
  const weightOf = (s: BuiltSentence) => [...s.words, ...s.grammar.flat()].reduce((a, c) => a + (input.weak.get(c) ?? 0), 0);
  const ranked = shuffle(input.sentences, rand)
    .map((s) => ({ s, w: weightOf(s) }))
    .sort((a, b) => b.w - a.w);
  const out: Made[] = [];
  for (const { s } of ranked) {
    if (out.length >= count) break;
    for (const type of orderFor(s, input)) {
      const made = type === "particle" ? particleError(s, input) : type === "form" ? formError(s, input, metKinds) : wordError(s, input);
      if (made) {
        out.push(made);
        break;
      }
    }
  }
  return out;
}

/** The kinds of mistake to try for a sentence: the one that fits its weakest item first (a grammar point → its
 * particle; a verb, an adjective, or a noun said with です → its form; another word → the word). Equally weak items
 * take turns at random. */
function orderFor(s: BuiltSentence, input: HomeworkInput): ErrorType[] {
  const codes = [...new Set([...s.words, ...s.grammar.flat()])].filter((c) => input.weak.has(c));
  const most = Math.max(0, ...codes.map((c) => input.weak.get(c)!));
  const tied = codes.filter((c) => input.weak.get(c) === most);
  const top = tied.length ? tied[Math.floor(input.rand() * tied.length)] : undefined;
  const w = top ? input.words.get(top) : undefined;
  const first: ErrorType = !top || input.grammarLabels.has(top) ? "particle" : w && (isInflecting(w) || s.tiles.some((t) => t === `${w.label}です` || t === `${w.label}じゃないです`)) ? "form" : "word";
  return [first, ...(["particle", "form", "word"] as ErrorType[]).filter((t) => t !== first)];
}

const isInflecting = (w: BuiltWord) => /^(verb|i-adj|na-adj|な-adj)/.test((w.pos ?? "").toLowerCase()) || !!w.group;

/** The sentence in pieces, with piece `at` (a tile index) replaced: the parts and where the wrong one is. */
function partsWith(s: BuiltSentence, spots: { tile: string; at: number }[], at: number, text: string) {
  const parts: { text: string; tile: boolean }[] = [];
  let cursor = 0;
  let wrong = -1;
  spots.forEach((sp, k) => {
    if (sp.at > cursor) parts.push({ text: s.ja.slice(cursor, sp.at), tile: false });
    if (k === at) wrong = parts.length;
    parts.push({ text: k === at ? text : sp.tile, tile: true });
    cursor = sp.at + sp.tile.length;
  });
  if (cursor < s.ja.length) parts.push({ text: s.ja.slice(cursor), tile: false });
  return { parts, wrong };
}

/** The exercise: `right` is the card that puts it right, `others` the other cards (best first). The piece Kappa
 * wrote is offered only when there are no others (offering what is already there reads as "leave it"). */
function fix(s: BuiltSentence, spots: { tile: string; at: number }[], at: number, wrongText: string, right: Card, others: Card[], errorType: ErrorType, why: string, rand: () => number): FixExercise {
  const { parts, wrong } = partsWith(s, spots, at, wrongText);
  const seen = new Set([right.text]);
  const fresh = others.filter((c) => c.text !== wrongText && !seen.has(c.text) && seen.add(c.text));
  const pool = fresh.length ? fresh : others.filter((c) => c.text === wrongText);
  const cards = shuffle([right, ...pool.slice(0, 3)], rand);
  return { kind: "fix", parts, wrong, cards, answer: cards.indexOf(right), right: s.ja, en: s.en, say: s.ja, why, errorType };
}

const where = (s: BuiltSentence, spots: { tile: string; at: number }[], i: number) => ({
  before: s.ja.slice(0, spots[i].at),
  after: s.ja.slice(spots[i].at + spots[i].tile.length),
});

function particleError(s: BuiltSentence, input: HomeworkInput): Made | null {
  const spots = tileSpots(s);
  if (!spots) return null;
  const fits = spots.map((sp, i) => ({ ...sp, i })).filter((sp) => sp.i > 0 && PARTICLES.has(sp.tile));
  for (const spot of shuffle(fits, input.rand)) {
    const { before, after } = where(s, spots, spot.i);
    if (!PARTICLE_REASON[spot.tile]) continue;
    const wrongs = [...input.particles].filter(
      (x) => x !== spot.tile && PARTICLE_REASON[x] && !(SWAPS[spot.tile] ?? []).includes(x) && !(SWAPS[x] ?? []).includes(spot.tile) && !stillRight(s, before, after, x),
    );
    if (!wrongs.length) continue;
    const wrong = wrongs[Math.floor(input.rand() * wrongs.length)];
    // (early on few particles are known: the right one and one wrong one are enough to choose from)
    const others = shuffle(wrongs, input.rand);
    const why = `Kappa wrote ${wrong}, but here it's ${spot.tile}${ROLE[spot.tile] ? `: ${ROLE[spot.tile]}` : ""}.`;
    const codes = s.grammar.map((alts) => alts[0]).filter((c) => (input.grammarLabels.get(c) ?? "").includes(spot.tile));
    const card = (p: string): Card => ({ text: p, why: PARTICLE_REASON[p] });
    return { x: fix(s, spots, spot.i, wrong, card(spot.tile), others.map(card), "particle", why, input.rand), codes: codes.length ? codes : s.grammar.map((alts) => alts[0]) };
  }
  return null;
}

function wordError(s: BuiltSentence, input: HomeworkInput): Made | null {
  const spots = tileSpots(s);
  if (!spots) return null;
  const byLabel = new Map(s.words.map((c) => input.words.get(c)).filter((w): w is BuiltWord => !!w).map((w) => [w.label, w] as const));
  const fits = spots.map((sp, i) => ({ ...sp, i, w: byLabel.get(sp.tile) })).filter((sp) => sp.w && !sp.tile.includes("〜"));
  const own = new Set(s.tiles);
  for (const spot of shuffle(fits, input.rand)) {
    const w = spot.w!;
    const { before, after } = where(s, spots, spot.i);
    const ok = (k: BuiltWord) => k.code !== w.code && !k.label.includes("〜") && !own.has(k.label) && !overlaps(k.meaning, w.meaning) && !stillRight(s, before, after, k.label);
    const opposite = input.known.filter((k) => (w.opposite ?? []).includes(k.label) && ok(k));
    const kin = input.known.filter((k) => w.category && k.category === w.category && ok(k));
    const wrongWord = shuffle(opposite, input.rand)[0] ?? shuffle(kin, input.rand)[0];
    if (!wrongWord) continue;
    const others = shuffle([...new Set([...kin, ...opposite].filter((k) => k !== wrongWord))], input.rand);
    const fillers = shuffle(input.known.filter((k) => ok(k) && k !== wrongWord && k.tier === "use"), input.rand);
    const pool = [...new Set([wrongWord, ...others, ...fillers])].filter((k) => k.label !== w.label);
    if (pool.length < 3) continue;
    const card = (k: BuiltWord): Card => ({ text: k.label, why: `means “${k.meaning}”` });
    const why = `Kappa wrote ${wrongWord.label} (“${wrongWord.meaning}”), but Kappa wanted to say “${w.meaning}”: ${w.label}.`;
    return { x: fix(s, spots, spot.i, wrongWord.label, card(w), pool.map(card), "word", why, input.rand), codes: [w.code] };
  }
  return null;
}

/** A word's kind for its forms: verb, i-adjective, na-adjective, or a noun (with です / じゃないです). */
const classOf = (w: BuiltWord) => {
  const pos = (w.pos ?? "").toLowerCase();
  return pos.startsWith("verb") || w.group ? "verb" : pos.startsWith("i-adj") ? "i-adj" : /^(na-adj|な-adj)/.test(pos) ? "na-adj" : "noun";
};
/** The forms a sentence piece could take: a verb's or an adjective's, or a noun with です / じゃないです. */
const formsOf = (w: BuiltWord): [string, string][] =>
  classOf(w) === "noun" ? [["Is", `${w.label}です`], ["Is not", `${w.label}じゃないです`]] : wordForms(w).filter(([, f]) => !f.includes("＋"));

/** The kinds of form the student has met (on any word of a class): only these may be offered or put wrong. */
export function metFormKinds(sentences: readonly BuiltSentence[], known: readonly BuiltWord[]): Set<string> {
  const tiles = new Set(sentences.flatMap((s) => s.tiles));
  const out = new Set<string>();
  for (const w of known) for (const [kind, f] of formsOf(w)) if (tiles.has(f)) out.add(`${classOf(w)}:${kind}`);
  // (a noun's じゃないです stands as a tile of its own: パン｜じゃないです)
  if (tiles.has("じゃないです")) out.add("noun:Is not");
  return out;
}

function formError(s: BuiltSentence, input: HomeworkInput, metKinds: Set<string>): Made | null {
  const spots = tileSpots(s);
  if (!spots) return null;
  const inSentence = s.words.map((c) => input.words.get(c)).filter((w): w is BuiltWord => !!w && !w.label.includes("〜"));
  for (const w of shuffle(inSentence, input.rand)) {
    const cls = classOf(w);
    const forms = formsOf(w).filter(([kind]) => metKinds.has(`${cls}:${kind}`));
    const i = spots.findIndex((sp) => forms.some(([, f]) => f === sp.tile));
    if (i < 0) continue;
    const [kind, right] = forms.find(([, f]) => f === spots[i].tile)!;
    const { before, after } = where(s, spots, i);
    const wrongs = forms.filter(([, f]) => f !== right && !stillRight(s, before, after, f));
    if (!wrongs.length) continue;
    const [wrongKind, wrong] = wrongs[Math.floor(input.rand() * wrongs.length)];
    const says = (k: string) => FORM_EN[k] ?? k.toLowerCase();
    const card = ([k, f]: [string, string]): Card => ({ text: f, why: `says “${says(k)}”` });
    const why = `Kappa wrote ${wrong} (“${says(wrongKind)}”), but Kappa wanted to say “${says(kind)}”: ${right}.`;
    return { x: fix(s, spots, i, wrong, card([kind, right]), shuffle(wrongs, input.rand).map(card), "form", why, input.rand), codes: [w.code] };
  }
  return null;
}

/** What each form says, for the explanation. */
const FORM_EN: Record<string, string> = {
  Is: "it is",
  "Is not": "it is not",
  Was: "it was",
  "Dictionary form": "the plain form",
  Polite: "does",
  Not: "does not",
  Did: "did",
  "Didn't": "did not",
};
