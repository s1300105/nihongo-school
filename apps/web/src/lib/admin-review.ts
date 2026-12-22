/**
 * The admins' review of lesson content (/admin/content, table content_reviews): the steps of a place in the order a
 * student meets them, the key each reviewed thing is kept under, and the kinds of problem. Pure (no server code), so
 * the page, the actions and the tests share it.
 */
import { exerciseSummary } from "@/lib/admin";
import type { Exercise } from "@/lib/lesson/build";

/** Kinds of problem (Japanese, as the admin screens are). The codes are checked by the table too. */
export const ISSUES = [
  ["ja", "日本語が不自然・誤り"],
  ["en", "英語・訳がおかしい"],
  ["answer", "正解が違う・正解が2つある"],
  ["choices", "選択肢がおかしい"],
  ["untaught", "まだ習っていない語・文法"],
  ["explain", "説明・理由がおかしい"],
  ["audio", "音声・読み方"],
  ["picture", "絵"],
  ["display", "表示・操作"],
  ["other", "その他"],
] as const;
export type Issue = (typeof ISSUES)[number][0];
export const ISSUE_LABEL: Record<string, string> = Object.fromEntries(ISSUES);
export const isIssue = (x: string): x is Issue => ISSUES.some(([c]) => c === x);

export type Verdict = "ok" | "problem";
/** What a reviewed thing looked like, kept with the review: where it is, what it showed, its answer. */
export type Shown = { where: string; kind: string; text: string; answer?: string };
export type Review = { item: string; verdict: Verdict; issues: Issue[]; comment: string; resolved: boolean; updatedAt: string; shown: Shown };

const MAX_KEY = 600;
const clip = (s: string) => (s.length > MAX_KEY ? s.slice(0, MAX_KEY) : s);

/** A screen of a lesson: the key is its kind, what it asks and its answer (the same for the same content and seed). */
export function exerciseKey(lesson: number, e: Exercise): string {
  const x = exerciseSummary(e);
  return clip(`L${lesson}:${e.kind}:${x.prompt}→${x.answer}`);
}

/** One step of the walk through a place, in a student's order. */
export type Step =
  | { kind: "exercise"; key: string; part: string; n: number; x: Exercise; lesson: number }
  | { kind: "call"; key: string; part: string; n: number }
  | { kind: "meet"; key: string; part: string; n: number }
  | { kind: "notebook"; key: string; part: string; n: number; x: Exercise };

/** The parts a place's steps fall into, in order: its lessons (`Lesson 1` first, as the student counts them), the phone
 * call after them (places 3, 6, 9), the yokai met on the road on the next walk, Kappa's notebook in reviews. */
const lessonPart = (i: number) => `レッスン${i + 1}`;
const AFTER = { call: "電話", meet: "出会い（道で）", notebook: "河童のノート（復習）" };

/** `lessons`: each with its number (lib/lesson/order.ts), in the order they are played. */
export function stepsOf(lessons: { lesson: number; exercises: Exercise[] }[], call: boolean, notebook: { key: string; x: Exercise }[], meet = false): Step[] {
  const steps: Step[] = [];
  lessons.forEach(({ lesson, exercises }, i) => {
    exercises.forEach((x, n) => steps.push({ kind: "exercise", key: exerciseKey(lesson, x), part: lessonPart(i), n: n + 1, x, lesson }));
  });
  if (call) steps.push({ kind: "call", key: "call", part: AFTER.call, n: 1 });
  if (meet) steps.push({ kind: "meet", key: "meet", part: AFTER.meet, n: 1 });
  notebook.forEach((p, n) => steps.push({ kind: "notebook", key: clip(p.key), part: AFTER.notebook, n: n + 1, x: p.x }));
  return steps;
}

/** The snapshot kept with a review of a step. */
export function shownOf(step: Step, callText = ""): Shown {
  const where = `${step.part}・${step.n}`;
  if (step.kind === "call") return { where, kind: "電話", text: callText };
  if (step.kind === "meet") return { where, kind: "出会い", text: callText };
  const x = exerciseSummary(step.x);
  return { where, kind: x.kind, text: x.prompt, answer: x.answer || undefined };
}

/** Open problems as plain text, to hand to whoever fixes the content. */
export function issuesText(rows: { place: string; review: Review }[]): string {
  return rows
    .map(({ place, review: r }) => {
      const lines = [`■ ${place}・${r.shown.where}（${r.shown.kind}）`, `  内容：${r.shown.text}`];
      if (r.shown.answer) lines.push(`  答え：${r.shown.answer}`);
      lines.push(`  問題：${r.issues.map((i) => ISSUE_LABEL[i] ?? i).join("、") || "（種類なし）"}`);
      if (r.comment.trim()) lines.push(`  コメント：${r.comment.trim()}`);
      return lines.join("\n");
    })
    .join("\n\n");
}
