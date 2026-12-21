/**
 * Grammar a sentence is tagged with only so it counts as an example (docs/依頼/app/2026-12-21_reviewからapp_N4の復習候補と文法の印.md):
 * a sentence with one verb of a transitive/intransitive pair (G128: 届ける) or with an intransitive verb in 〜ている
 * (G129: 付いている, which reads as 〜ている for doing too, N5) needs nothing new to read. So the student meets it
 * before those points are taught; the points still count it as theirs (the checks of how many examples each has).
 */
export const TAG_ONLY_GRAMMAR: ReadonlySet<string> = new Set(["G128", "G129"]);

/** Whether the student can read a sentence's grammar: some known form of each point, or a point that is only a tag. */
export const knowsGrammar = (grammar: readonly (readonly string[])[], known: ReadonlySet<string>) =>
  grammar.every((alts) => alts.some((c) => known.has(c)) || alts.every((c) => TAG_ONLY_GRAMMAR.has(c)));

/** Whether the student can read a sentence (readsSentence): every word met, and its grammar (knowsGrammar). */
export const readsSentence = (s: { words: readonly string[]; grammar: readonly (readonly string[])[] }, known: ReadonlySet<string>) =>
  s.words.every((c) => known.has(c)) && knowsGrammar(s.grammar, known);
