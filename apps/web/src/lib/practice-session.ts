/**
 * A practice session from the student's review cards: each card becomes one question. A phrase card asks for
 * the phrase from its meaning (or, every third one, what was heard); a mistake card asks which way is right.
 */
import { type Exercise, rng, shuffle } from "@/lib/lesson/build";
import { plain } from "@/lib/lesson/tiles";

export type CardRow = { id: string; kind: string; front: string; back: string };

/** "予約している（よやくしている）\n例文" → "予約している" */
export const phraseOf = (back: string) => back.split("\n")[0].replace(/（.*?）$/, "").trim();

function pick(answer: string, pool: string[], rand: () => number) {
  const others = shuffle([...new Set(pool.filter((p) => plain(p) !== plain(answer)))], rand).slice(0, 3);
  const options = shuffle([answer, ...others], rand);
  return { options, answer: options.indexOf(answer) };
}

export function buildPractice(cards: CardRow[], pool: CardRow[], seed: number): { exercises: Exercise[]; cardOf: string[] } {
  const rand = rng(seed);
  const phrases = [...cards, ...pool].filter((c) => c.kind === "expression").map((c) => phraseOf(c.back));
  const corrections = [...cards, ...pool].filter((c) => c.kind === "mistake").map((c) => c.back);
  const exercises: Exercise[] = [];
  const cardOf: string[] = [];
  cards.forEach((c, i) => {
    if (c.kind === "mistake") {
      const { options, answer } = pick(c.back, [c.front, ...corrections, ...phrases], rand);
      exercises.push({ kind: "choice", label: "Which is right?", prompt: `You said: ${c.front}`, promptJa: true, options, optionsJa: true, answer });
    } else {
      const phrase = phraseOf(c.back);
      const { options, answer } = pick(phrase, phrases, rand);
      if (options.length < 2) return;
      exercises.push(
        i % 3 === 2
          ? { kind: "listen", say: phrase, options, answer, meaning: c.front }
          : { kind: "choice", label: "How do you say this?", prompt: c.front, promptJa: false, options, optionsJa: true, answer },
      );
    }
    cardOf.push(c.id);
  });
  return { exercises, cardOf };
}
