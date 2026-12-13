/**
 * Speed review (Practice): quick questions on words the student has met, as many as fit in a minute. Pure and
 * seeded. Each question is one of: what a word means, which word means this, or which word a picture shows.
 */
import type { BuiltWord } from "@/lib/syllabus/content";
import { rng, shuffle } from "./build";

export type SpeedQuestion = { code: string; prompt: string; promptJa: boolean; picture?: string; say?: string; options: string[]; optionsJa: boolean; answer: number };

/** Seconds a round lasts, and the fewest words it needs. */
export const SPEED_SECONDS = 60;
export const SPEED_MIN_WORDS = 6;

export function speedQuestions(words: readonly BuiltWord[], seed: number, count = 80): SpeedQuestion[] {
  const rand = rng(seed);
  const pool = [...new Map(words.filter((w) => !w.label.includes("〜")).map((w) => [w.code, w])).values()];
  if (pool.length < SPEED_MIN_WORDS) return [];
  const out: SpeedQuestion[] = [];
  let last = "";
  for (let i = 0; out.length < count && i < count * 3; i++) {
    const w = pool[Math.floor(rand() * pool.length)];
    if (w.code === last) continue;
    last = w.code;
    const others = shuffle(pool.filter((k) => k.code !== w.code), rand);
    const kind = w.picture && rand() < 0.3 ? 2 : rand() < 0.5 ? 0 : 1;
    if (kind === 2) {
      const opts = others.filter((k) => k.picture !== w.picture).slice(0, 3);
      const all = shuffle([w, ...opts], rand);
      out.push({ code: w.code, prompt: "", promptJa: false, picture: w.picture, options: all.map((k) => k.label), optionsJa: true, answer: all.indexOf(w) });
    } else if (kind === 0) {
      const opts = others.filter((k) => k.meaning !== w.meaning).slice(0, 3);
      const all = shuffle([w, ...opts], rand);
      out.push({ code: w.code, prompt: w.label, promptJa: true, say: w.label, options: all.map((k) => k.meaning), optionsJa: false, answer: all.indexOf(w) });
    } else {
      const opts = others.filter((k) => k.label !== w.label).slice(0, 3);
      const all = shuffle([w, ...opts], rand);
      out.push({ code: w.code, prompt: w.meaning, promptJa: false, options: all.map((k) => k.label), optionsJa: true, answer: all.indexOf(w) });
    }
  }
  return out;
}
