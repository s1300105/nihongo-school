/**
 * Speed review (Practice): quick questions on words the student has met, as many as fit in a minute. Pure and
 * seeded. Words are asked in sentences (the word highlighted, its meaning a tap away): what a sentence means, or
 * which sentence says this (the same sentence with other words in the word's place).
 */
import type { BuiltSentence, BuiltWord } from "@/lib/syllabus/content";
import { type Readings, rng } from "./build";
import { makeKit, PARTICLES } from "./kit";

export type SpeedQuestion = {
  code: string;
  prompt: string;
  promptJa: boolean;
  mark?: string; // the word to highlight in a Japanese prompt
  picture?: string;
  say?: string;
  options: string[];
  readings?: Readings;
  optionsJa: boolean;
  answer: number;
};

/** Seconds a round lasts, and the fewest words it needs. */
export const SPEED_SECONDS = 60;
export const SPEED_MIN_WORDS = 6;

export function speedQuestions(words: readonly BuiltWord[], seed: number, count = 80, sentences: readonly BuiltSentence[] = []): SpeedQuestion[] {
  const rand = rng(seed);
  const pool = [...new Map(words.filter((w) => !w.label.includes("〜")).map((w) => [w.code, w])).values()];
  if (pool.length < SPEED_MIN_WORDS) return [];
  const kit = makeKit({
    rand,
    known: pool,
    wordByCode: new Map(pool.map((w) => [w.code, w])),
    isCore: (k) => k.tier === "use",
    particles: new Set(sentences.flatMap((s) => s.tiles.filter((t) => PARTICLES.has(t)))),
    sentences: [...sentences],
    gated: false,
    koreKnown: false,
  });
  const out: SpeedQuestion[] = [];
  let last = "";
  for (let i = 0; out.length < count && i < count * 3; i++) {
    const w = pool[Math.floor(rand() * pool.length)];
    if (w.code === last) continue;
    last = w.code;
    const x = rand() < 0.5 ? kit.meaningOf(w) : kit.sentenceFor(w);
    if (x.kind !== "choice" || x.options.length < 4) continue;
    out.push({
      code: w.code,
      prompt: x.prompt,
      promptJa: x.promptJa,
      ...(x.mark ? { mark: x.mark } : {}),
      ...(x.readings ? { readings: x.readings } : {}),
      ...(x.say ? { say: x.say } : {}),
      options: x.options,
      optionsJa: x.optionsJa,
      answer: x.answer,
    });
  }
  return out;
}
