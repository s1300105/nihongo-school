/**
 * Word quiz (Words → Quiz): ten questions with four choices on a set of words (the ones met in lessons, or a JLPT
 * level's). Each asks what a word means, which word means something, or which word a picture shows. Pure, seeded.
 */
import type { GlossEntry } from "@/lib/glossary";
import { wordSpeechText } from "@/lib/speech";
import { type Exercise, rng, shuffle } from "./build";

export const QUIZ_LENGTH = 10;
export const QUIZ_MIN_WORDS = 6;

/** A dictionary meaning cut to its first sense ("1. (abbr) puncture, bursting, 2. punk" → "puncture, bursting"). */
export function shortMeaning(m: string): string {
  const first = m.split(/;|\s\d+\.\s/)[0].replace(/^\s*1\.\s*/, "").replace(/\([^)]*\)\s*/g, "").trim();
  return first.length > 48 ? `${first.slice(0, 45).replace(/[,\s]+\S*$/, "")}…` : first || m.slice(0, 48);
}

export function quizExercises(words: readonly GlossEntry[], seed: number, n = QUIZ_LENGTH): { exercises: Exercise[]; items: string[] } {
  const rand = rng(seed);
  const pool = [...new Map(words.filter((w) => w.label && w.meaning && !w.label.includes("〜")).map((w) => [`${w.label}|${w.reading}`, { ...w, meaning: shortMeaning(w.meaning) }])).values()];
  if (pool.length < QUIZ_MIN_WORDS) return { exercises: [], items: [] };
  const targets = shuffle(pool, rand).slice(0, Math.min(n, pool.length));
  const exercises: Exercise[] = targets.map((w, i) => {
    const others = shuffle(pool.filter((k) => k !== w), rand);
    const say = wordSpeechText(w.label, w.reading);
    const spoken = w.reading || w.label;
    const turn = w.picture && i % 3 === 2 ? 2 : i % 2;
    if (turn === 0) {
      const opts = others.filter((k) => k.meaning !== w.meaning).slice(0, 3);
      const all = shuffle([w, ...opts], rand);
      return { kind: "choice", label: "What does this mean?", prompt: w.label, promptJa: true, say, spoken, options: all.map((k) => k.meaning), optionsJa: false, answer: all.indexOf(w), correct: `${w.meaning} — ${w.label}${w.reading && w.reading !== w.label ? `（${w.reading}）` : ""}` };
    }
    const opts = others.filter((k) => k.label !== w.label && (turn !== 2 || k.picture !== w.picture)).slice(0, 3);
    const all = shuffle([w, ...opts], rand);
    const correct = `${w.label}${w.reading && w.reading !== w.label ? `（${w.reading}）` : ""} — ${w.meaning}`;
    return turn === 2
      ? { kind: "choice", label: "What is this?", prompt: "", promptJa: true, picture: w.picture, sayAfter: w.label, options: all.map((k) => k.label), optionsJa: true, answer: all.indexOf(w), correct }
      : { kind: "choice", label: "Which word means this?", prompt: w.meaning, promptJa: false, options: all.map((k) => k.label), optionsJa: true, answer: all.indexOf(w), correct };
  });
  return { exercises, items: targets.map((w) => w.code) };
}
