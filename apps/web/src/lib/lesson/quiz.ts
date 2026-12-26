/**
 * Word quiz (Words → Quiz): ten questions with four choices on a set of words (the ones met in lessons, or a JLPT
 * level's). Each asks what a word means, which word means something, or which word a picture shows. Pure, seeded.
 */
import type { GlossEntry } from "@/lib/glossary";
import { wordSpeechText } from "@/lib/speech";
import { readingNear, wordNear } from "./near";
import { type Exercise, readingsOf, rng, shuffle } from "./build";

export const QUIZ_LENGTH = 10;
export const QUIZ_MIN_WORDS = 6;

/** What the dictionary marks a word with in brackets, which says nothing of what it means: (abbr), (uk), (1). */
const MARKS = /\((?:\d+|n|s|abbr|uk|hon|hum|col|conj|math|num|neg|sl|phrase|pt:?)\)\s*/g;

/** A dictionary meaning cut to its first sense ("1. (abbr) puncture, bursting, 2. punk" → "puncture, bursting"). A
 * short note in brackets stays, as it may be all that tells two words apart: "to stand (something) up" (立てる) and
 * "to stand up" (立つ), "that (near you)" and "that (over there)". Not when it gives Japanese away ("what (なに; なん
 * before です)"), or makes the meaning long. */
export function shortMeaning(m: string): string {
  const firstOf = (t: string) => t.replace(/\s+(?=[,;])/g, "").split(/;|\s\d+\.\s/)[0].replace(/^\s*1\.\s*/, "").trim();
  const noted = firstOf(m.replace(MARKS, ""));
  const whole = noted.split("(").length === noted.split(")").length;
  if (noted && noted.length <= 48 && whole && !/[ぁ-ヿ一-鿿]/.test(noted)) return noted;
  const first = firstOf(m.replace(/\([^)]*\)\s*/g, ""));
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

export function quizExercises(words: readonly GlossEntry[], seed: number, n = QUIZ_LENGTH): { exercises: Exercise[]; items: string[] } {
  const rand = rng(seed);
  const all = [...new Map(words.filter((w) => w.label && w.meaning && !w.label.includes("〜")).map((w) => [`${w.label}|${w.reading}`, w])).values()];
  if (all.length < QUIZ_MIN_WORDS) return { exercises: [], items: [] };
  const pool = all.map((w) => ({ ...w, meaning: shortMeaning(w.meaning), senses: senses(w.meaning) }));
  const exercises: Exercise[] = [];
  const items: string[] = [];
  for (const w of shuffle(pool, rand)) {
    if (exercises.length >= n) break;
    const i = exercises.length;
    const say = wordSpeechText(w.label, w.reading);
    const spoken = w.reading || w.label;
    const turn = w.picture && i % 3 === 2 ? 2 : i % 2;
    // Three wrong choices that are wrong (no sense in common with the word), and that read differently: words mixed up
    // with it first, then those of the same part of speech.
    const near = (k: (typeof pool)[number]) => wordNear(w, k) + 0.5 * readingNear(w.reading || w.label, k.reading || k.label) + 0.4 * rand();
    const opts: typeof pool = [];
    for (const { k } of shuffle(pool, rand).map((k) => ({ k, at: near(k) })).sort((a, b) => b.at - a.at)) {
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
    else if (turn === 2) exercises.push({ kind: "choice", label: "What is this?", prompt: "", promptJa: true, picture: w.picture, sayAfter: say, spoken, options: choices.map((k) => k.label), optionsJa: true, answer, correct: `${word} — ${w.meaning}`, ...readingsOf(choices) });
    else exercises.push({ kind: "choice", label: "Which word means this?", prompt: w.meaning, promptJa: false, options: choices.map((k) => k.label), optionsJa: true, answer, correct: `${word} — ${w.meaning}`, ...readingsOf(choices) });
  }
  return { exercises, items };
}
