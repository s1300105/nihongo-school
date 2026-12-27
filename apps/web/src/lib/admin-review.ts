/**
 * The admins' review of lesson content (/admin/content, table content_reviews): the steps of a place in the order a
 * student meets them, the key each reviewed thing is kept under, and the kinds of problem. Pure (no server code), so
 * the page, the actions and the tests share it.
 */
import { exerciseSummary } from "@/lib/admin";
import type { Exercise } from "@/lib/lesson/build";
import { lessonName, squaresOf } from "@/lib/lesson/order";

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

/** Every text a screen holds (its choices too), in no order: the same screen with its choices shuffled is the same. */
function textsOf(x: unknown): string[] {
  if (typeof x === "string") return [x];
  return x && typeof x === "object" ? Object.values(x).flatMap(textsOf) : [];
}
/** A short mark of some texts (FNV-1a, 32 bits). */
function markOfTexts(texts: string[]): string {
  let h = 0x811c9dc5;
  for (const c of [...texts].sort().join("\u0000")) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(36);
}

/** A screen of a lesson: the key is its kind, what it asks, its answer, and a mark of all it shows, so that the same
 * question with other choices is another screen, still to be checked. */
export function exerciseKey(lesson: number, e: Exercise): string {
  const x = exerciseSummary(e);
  const mark = `#${markOfTexts(textsOf(e))}`;
  return `L${lesson}:${e.kind}:${x.prompt}→${x.answer}`.slice(0, MAX_KEY - mark.length) + mark;
}

/** Whose a lesson's screen is: everyone's (the same for every student the first time through), the student's own review
 * in it, or of a lesson played again, which follows the student as a whole (lib/lesson/place.ts). */
export type Scope = "shared" | "review" | "replay";
export const SCOPE_LABEL: Record<Scope, string> = { shared: "全員共通", review: "生徒ごとの復習", replay: "2回目から（生徒ごと）" };

/** One step of the walk through a place, in a student's order. */
export type Step =
  | { kind: "exercise"; key: string; part: string; n: number; x: Exercise; lesson: number; /** The lesson's place in the order played, as in its code. */ nth: number; scope: Scope }
  | { kind: "call"; key: string; part: string; n: number }
  | { kind: "meet"; key: string; part: string; n: number }
  | { kind: "notebook"; key: string; part: string; n: number; x: Exercise };

/** The first square on the town's map of each place, by the place's number (`practice`: its lessons of practice alone).
 * Counted through the town, as the map counts them ("Square 5 of 27"). */
export function firstSquares(places: readonly { number: number; practice?: number }[]): Map<number, number> {
  let at = 1;
  return new Map(
    [...places]
      .sort((a, b) => a.number - b.number)
      .map((p) => {
        const first = at;
        at += squaresOf(p.practice).length;
        return [p.number, first] as const;
      }),
  );
}

/** The squares a place takes, in words: Square 4, or Square 4〜6. */
export const squaresLabel = (first: number, practice = 0) => {
  const n = squaresOf(practice).length;
  return n > 1 ? `Square ${first}〜${first + n - 1}` : `Square ${first}`;
};

/** A place's lessons in the order they are played, on their squares: `n` is the lesson's place in that order (from 1; its
 * number is another thing: lib/lesson/order.ts), `name` what the map calls a lesson of practice. */
export type SquareLessons = { square: number; lessons: { lesson: number; n: number; name: string | null }[] };
export function lessonSquares(first: number, practice = 0, fresh?: readonly number[]): SquareLessons[] {
  let n = 0;
  return squaresOf(practice).map((lessons, i) => ({ square: first + i, lessons: lessons.map((lesson) => ({ lesson, n: ++n, name: lessonName(lesson, practice, fresh) })) }));
}

/** The parts a place's steps fall into, in order: its lessons (each with its square), the phone call after them (places
 * 3, 6, 9), the yokai met on the road on the next walk, Kappa's notebook in reviews. */
const lessonPart = (square: number, l: { n: number; name: string | null }) => `Square ${square}・Lesson ${l.n}${l.name ? `「${l.name}」` : ""}`;
const AFTER = { call: "電話", meet: "出会い（道で）", notebook: "河童のノート（復習）" };

/** Whether every student gets this screen, so that checking it once is enough: all but what a lesson makes for each. */
export const forEveryone = (s: Step) => s.kind !== "exercise" || s.scope === "shared";

/** A lesson as it was made: its screens, which of them are everyone's, and how often the viewer has played it. */
export type MadeLesson = { exercises: Exercise[]; shared: boolean[]; plays: number };

/** `lessons`: the screens of each, by the lesson's number (lib/lesson/order.ts); `squares`: the order they are played in. */
export function stepsOf(squares: SquareLessons[], lessons: ReadonlyMap<number, MadeLesson>, call: boolean, notebook: { key: string; x: Exercise }[], meet = false): Step[] {
  const steps: Step[] = [];
  for (const { square, lessons: on } of squares)
    for (const l of on) {
      const made = lessons.get(l.lesson);
      made?.exercises.forEach((x, i) =>
        steps.push({ kind: "exercise", key: exerciseKey(l.lesson, x), part: lessonPart(square, l), n: i + 1, x, lesson: l.lesson, nth: l.n, scope: made.plays ? "replay" : made.shared[i] ? "shared" : "review" }),
      );
    }
  if (call) steps.push({ kind: "call", key: "call", part: AFTER.call, n: 1 });
  if (meet) steps.push({ kind: "meet", key: "meet", part: AFTER.meet, n: 1 });
  notebook.forEach((p, n) => steps.push({ kind: "notebook", key: clip(p.key), part: AFTER.notebook, n: n + 1, x: p.x }));
  return steps;
}

/** The code of the lesson a step is in (lib/lesson/code.ts), or of the place for what comes after its lessons. */
export const stepCode = (place: string, step: Step) => (step.kind === "exercise" ? `${place}-${step.nth}` : place);

/** The number of the lesson a review was made in, from the key it is kept under; null for what is in no lesson. */
export const lessonOfItem = (item: string): number | null => Number(/^L(\d+):/.exec(item)?.[1]) || null;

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
