/** Level check: up to 15 multiple-choice questions, five per level band. */
export type Question = { q: string; options: string[]; answer: number; band: 1 | 2 | 3 };

export const QUESTIONS: Question[] = [
  { band: 1, q: "What does こんにちは mean?", options: ["Thank you", "Hello", "Goodbye", "Sorry"], answer: 1 },
  { band: 1, q: "わたし＿＿ がくせいです。", options: ["を", "は", "に", "で"], answer: 1 },
  { band: 1, q: "How do you read 水?", options: ["みず", "ひ", "き", "やま"], answer: 0 },
  { band: 1, q: "コーヒー＿＿ のみます。", options: ["が", "に", "を", "へ"], answer: 2 },
  { band: 1, q: "“What time is it now?”", options: ["いま なんじですか。", "いま どこですか。", "いま だれですか。", "いま なにですか。"], answer: 0 },
  { band: 2, q: "Choose the polite request: “Please wait a moment.”", options: ["ちょっと まって。", "ちょっと まってください。", "ちょっと まつ。", "ちょっと まった。"], answer: 1 },
  { band: 2, q: "ここで しゃしんを とっても＿＿ですか。", options: ["いい", "よく", "いく", "いる"], answer: 0 },
  { band: 2, q: "きのう 雨が ふった＿＿、いえに いました。（It rained, so I stayed home.）", options: ["けど", "ので", "のに", "ても"], answer: 1 },
  { band: 2, q: "How do you read 予約?", options: ["よてい", "よやく", "よやき", "やくそく"], answer: 1 },
  { band: 2, q: "日本へ 行った ＿＿ が ありますか。", options: ["もの", "こと", "ところ", "とき"], answer: 1 },
  { band: 3, q: "電車が遅れた＿＿、会議に間に合わなかった。", options: ["せいで", "おかげで", "くせに", "うちに"], answer: 0 },
  { band: 3, q: "この店は、週末＿＿とても混んでいる。（This shop gets very busy every weekend.）", options: ["にかけて", "になると", "によって", "について"], answer: 1 },
  { band: 3, q: "Most natural: “I'm thinking of changing jobs.”", options: ["仕事を変えると思います。", "仕事を変えようと思っています。", "仕事を変えたと思います。", "仕事を変えるつもりでした。"], answer: 1 },
  { band: 3, q: "How do you read 経験?", options: ["けいけん", "けんけい", "けいかく", "しけん"], answer: 0 },
  { band: 3, q: "先生に資料を＿＿。（humble: I received）", options: ["くれました", "いただきました", "さしあげました", "もらわれました"], answer: 1 },
];

export function scorePlacement(answers: (number | null)[]): { score: number; level: "n5" | "n4" | "n3" } {
  const score = QUESTIONS.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
  const band = (b: number) => QUESTIONS.filter((q, i) => q.band === b && answers[i] === q.answer).length;
  // Intermediate needs most of band 2 and some of band 3; beginner needs most of band 1.
  if (band(2) >= 4 && band(3) >= 3) return { score, level: "n3" };
  if (band(1) >= 4 && band(2) >= 2) return { score, level: "n4" };
  return { score, level: "n5" };
}

/** Whether the answers so far already settle the level: the same whether every question left goes right or wrong
 * (a beginner is not asked all of N3's questions). */
export function placementSettled(answers: readonly (number | null)[]): boolean {
  const best = QUESTIONS.map((q, i) => (i < answers.length ? answers[i] : q.answer));
  return scorePlacement([...answers]).level === scorePlacement(best).level;
}
