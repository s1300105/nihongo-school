/** AI practice: step control, prompt assembly and message history. Pure functions (unit tested). */

export type Expression = {
  position: number;
  expression: string;
  reading: string;
  meaning_en: string;
  example_ja: string;
  example_en: string;
};

export type Recall = { en: string; ja: string; expression_position: number; accepted: string[]; hint_en: string };
export type Roleplay = {
  title_en: string;
  situation_en: string;
  ai_role: string;
  learner_role: string;
  goal_en: string;
  opening_ja: string;
  checklist_positions: number[];
};
export type WeakItem = { expression: string; reading: string; meaning_en: string };
export type PracticeContext = { recall_positions?: number[]; weak?: WeakItem[]; roleplay?: number };
export type StoredMessage = { role: "user" | "assistant"; content: string };

export const RECALL_DONE = "Recall done!";
export const ROLEPLAY_DONE = "(Role-play finished)";

/** Six of this week's recall items (skipping ones the learner marked as known), easiest first. */
export function chooseRecall(recall: Recall[], knownPositions: number[], count = 6): number[] {
  const unknown = recall.filter((r) => !knownPositions.includes(r.expression_position));
  const known = recall.filter((r) => knownPositions.includes(r.expression_position));
  return [...unknown, ...known].slice(0, count).map((r) => r.expression_position);
}

export function setBlock(input: {
  title: string;
  level: string;
  expressions: Expression[];
  grammar: { pattern: string; explanation_en: string } | null;
  recall: Recall[];
  roleplays: Roleplay[];
}): string {
  const lines = [
    `SET: ${input.title} (level: ${input.level})`,
    "",
    "Expressions:",
    ...input.expressions.map((e) => `${e.position}. ${e.expression} (${e.reading}): ${e.meaning_en}`),
    "",
    input.grammar ? `Grammar: ${input.grammar.pattern}: ${input.grammar.explanation_en}` : "Grammar: none",
    "",
    "Recall list (position: English -> model answer | also accepted | hint):",
    ...input.recall.map(
      (r) => `${r.expression_position}: ${r.en} -> ${r.ja} | ${r.accepted.join(" / ") || "-"} | ${r.hint_en}`,
    ),
    "",
    ...input.roleplays.flatMap((rp, i) => [
      `Role-play ${i + 1}: ${rp.title_en}`,
      `  Situation: ${rp.situation_en}`,
      `  AI plays: ${rp.ai_role}; learner plays: ${rp.learner_role}`,
      `  Learner's goal: ${rp.goal_en}`,
      `  Opening line: ${rp.opening_ja}`,
      `  Expressions to try: ${rp.checklist_positions.join(", ")}`,
    ]),
  ];
  return lines.join("\n");
}

export function kickoff(ctx: PracticeContext): string {
  const order = ctx.recall_positions?.length ? ctx.recall_positions.join(", ") : "1-6";
  const weak = ctx.weak ?? [];
  const weakText = weak.length
    ? `Then items 7-${6 + weak.length}: write your own short English sentence for each of these expressions ` +
      `from earlier weeks (the learner found them hard): ` +
      weak.map((w) => `${w.expression} (${w.reading}, ${w.meaning_en})`).join("; ") + "."
    : "There are no earlier weak expressions; use the remaining recall items.";
  return `[STEP 1] Session start. Use recall items in this order: ${order}. ${weakText} ` +
    `Greet the learner in one short English line and give the first sentence.`;
}

export function stepMarker(step: number, roleplay = 0): string {
  if (step === 1) return "[STEP 1]";
  if (step === 2) return `[STEP 2, ROLE-PLAY ${roleplay + 1}]`;
  return "[STEP 3]";
}

/** Updates step / role-play after an AI reply. */
export function advance(step: number, roleplay: number, reply: string, roleplayCount: number) {
  if (step === 1 && reply.includes(RECALL_DONE)) return { step: 2, roleplay: 0, phaseDone: true };
  if (step === 2 && reply.includes(ROLEPLAY_DONE)) {
    if (roleplay + 1 < roleplayCount) return { step: 2, roleplay: roleplay + 1, phaseDone: true };
    return { step: 3, roleplay, phaseDone: true };
  }
  return { step, roleplay, phaseDone: false };
}

/** Text the learner can send to move on (the app shows it as a button). */
export function controlMessage(step: number, roleplay: number): string {
  if (step === 2) return `(Start role-play ${roleplay + 1})`;
  if (step === 3) return "(I'm done)";
  return "(Next)";
}

/**
 * Messages for the API: a fixed kickoff, then the stored history, then the new learner message
 * with its step marker. Consecutive messages of the same role are merged so roles alternate.
 */
export function buildMessages(kickoffText: string, history: StoredMessage[], newUser?: { content: string; marker: string }) {
  const all: StoredMessage[] = [{ role: "user", content: kickoffText }, ...history];
  if (newUser) all.push({ role: "user", content: `${newUser.marker} ${newUser.content}` });
  const merged: StoredMessage[] = [];
  for (const m of all) {
    const last = merged[merged.length - 1];
    if (last && last.role === m.role) last.content += `\n\n${m.content}`;
    else merged.push({ ...m });
  }
  return merged;
}

/** Whether the learner's text uses an expression (rough: the expression without 〜, or its verb stem). */
export function usesExpression(text: string, expression: string): boolean {
  const core = expression.replace(/[〜~]/g, "").trim();
  if (!core) return false;
  if (text.includes(core)) return true;
  // Verb or adjective: try the stem (drop the last kana), e.g. 預ける -> 預け (預けて, 預けます).
  const stem = core.replace(/(いる|ている|る|う|く|ぐ|す|つ|ぬ|ぶ|む|い)$/, "");
  return stem.length >= 1 && stem !== core && /[一-鿿]/.test(stem) && text.includes(stem);
}
