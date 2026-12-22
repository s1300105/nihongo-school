/**
 * Word quiz (Words → Quiz): ten questions with four choices on a set of words (the ones met in lessons, or a JLPT
 * level's). Each asks what a word means, which word means something, or which word a picture shows. Pure, seeded.
 */
import type { GlossEntry } from "@/lib/glossary";
import { wordSpeechText } from "@/lib/speech";
import { type Exercise, readingsOf, rng, shuffle } from "./build";

export const QUIZ_LENGTH = 10;
export const QUIZ_MIN_WORDS = 6;

/** A dictionary meaning cut to its first sense ("1. (abbr) puncture, bursting, 2. punk" → "puncture, bursting"). */
export function shortMeaning(m: string): string {
  const first = m.replace(/\([^)]*\)\s*/g, "").split(/;|\s\d+\.\s/)[0].replace(/^\s*1\.\s*/, "").trim();
  return first.length > 48 ? `${first.slice(0, 45).replace(/[,\s]+\S*$/, "")}…` : first || m.slice(0, 48);
}

/** The senses of a meaning, to tell whether two words could answer the same question: "that (over there); yonder" →
 * that, yonder. */
function senses(m: string): string[] {
  return m
    .replace(/\([^)]*\)/g, " ")
    .split(/[;,/]|(?:^|\s)\d+\.\s/)
    .map((x) => x.toLowerCase().replace(/[.!?…]/g, "").replace(/\s+/g, " ").trim().replace(/^(to|a|an|the) /, ""))
    .filter(Boolean);
}

/** A meaning's first sense with what is in brackets kept: "that (over there)". Not when that is long, cuts the
 * brackets, or gives Japanese away ("what (なに; なん before です)"). */
function fullMeaning(m: string): string {
  const first = m.split(/;|\s\d+\.\s/)[0].replace(/^\s*1\.\s*/, "").trim();
  const whole = first.split("(").length === first.split(")").length;
  return first.length > 48 || !whole || /[ぁ-ヿ一-鿿]/.test(first) ? shortMeaning(m) : first;
}

export function quizExercises(words: readonly GlossEntry[], seed: number, n = QUIZ_LENGTH): { exercises: Exercise[]; items: string[] } {
  const rand = rng(seed);
  const all = [...new Map(words.filter((w) => w.label && w.meaning && !w.label.includes("〜")).map((w) => [`${w.label}|${w.reading}`, w])).values()];
  if (all.length < QUIZ_MIN_WORDS) return { exercises: [], items: [] };
  // Words whose short meanings read the same keep their brackets: それ is "that (near you)", あれ "that (over there)".
  const times = new Map<string, number>();
  for (const w of all) times.set(shortMeaning(w.meaning), (times.get(shortMeaning(w.meaning)) ?? 0) + 1);
  const pool = all.map((w) => ({ ...w, meaning: times.get(shortMeaning(w.meaning))! > 1 ? fullMeaning(w.meaning) : shortMeaning(w.meaning), senses: senses(w.meaning) }));
  const exercises: Exercise[] = [];
  const items: string[] = [];
  for (const w of shuffle(pool, rand)) {
    if (exercises.length >= n) break;
    const i = exercises.length;
    const say = wordSpeechText(w.label, w.reading);
    const spoken = w.reading || w.label;
    const turn = w.picture && i % 3 === 2 ? 2 : i % 2;
    // Three wrong choices that are wrong (no sense in common with the word), and that read differently.
    const opts: typeof pool = [];
    for (const k of shuffle(pool, rand)) {
      if (opts.length === 3) break;
      if (k.label === w.label || k.senses.some((x) => w.senses.includes(x)) || (turn === 2 && k.picture === w.picture)) continue;
      if (opts.some((o) => (turn === 0 ? o.meaning === k.meaning : o.label === k.label))) continue;
      opts.push(k);
    }
    if (opts.length < 3) continue;
    const choices = shuffle([w, ...opts], rand);
    const answer = choices.indexOf(w);
    const word = `${w.label}${w.reading && w.reading !== w.label ? `（${w.reading}）` : ""}`;
    items.push(w.code);
    if (turn === 0) exercises.push({ kind: "choice", label: "What does this mean?", prompt: w.label, promptJa: true, say, spoken, options: choices.map((k) => k.meaning), optionsJa: false, answer, correct: `${w.meaning} — ${word}`, ...readingsOf([w]) });
    else if (turn === 2) exercises.push({ kind: "choice", label: "What is this?", prompt: "", promptJa: true, picture: w.picture, sayAfter: w.label, options: choices.map((k) => k.label), optionsJa: true, answer, correct: `${word} — ${w.meaning}`, ...readingsOf(choices) });
    else exercises.push({ kind: "choice", label: "Which word means this?", prompt: w.meaning, promptJa: false, options: choices.map((k) => k.label), optionsJa: true, answer, correct: `${word} — ${w.meaning}`, ...readingsOf(choices) });
  }
  return { exercises, items };
}
