/**
 * Bringing back words and grammar learned at earlier places (docs/教材の構成.md, 2): which of them wait most, and sentences that
 * use them. Pure; the server reads the student's memory.
 */
import type { BuiltSentence } from "@/lib/syllabus/content";
import type { Memory } from "@/lib/memory";

/** The most days an item is left before it is due to be met again, however well it is held. */
const LONGEST = 14;
/** How much the other waiting words of a sentence count, beside the one it is picked for. */
const OTHERS = 0.2;
/** How much more an item waits when all of its meetings are still missing (a half of them: half as much more). */
const SHORT = 4;

/**
 * How much each item waits to be met again: the time since it was last asked, as a share of the time it can be left
 * for (1: due now). What was just learned comes back within days and then less and less often; an item missed last time
 * waits more. An item met but not in memory yet counts as due. A word practised much at its
 * place is left for months by its memory; here it still comes back every LONGEST days, so that it goes on being used.
 */
export function waitingOf(met: Iterable<string>, memory: ReadonlyMap<string, Pick<Memory, "due_at" | "last_review_at" | "last_grade">>, now: Date): Map<string, number> {
  const out = new Map<string, number>();
  for (const code of met) {
    const m = memory.get(code);
    if (!m?.last_review_at) {
      out.set(code, 1);
      continue;
    }
    const last = new Date(m.last_review_at).getTime();
    const span = Math.max(1, Math.min(LONGEST * 86_400_000, new Date(m.due_at).getTime() - last));
    // (at most 3, so one item long overdue does not take every place)
    out.set(code, Math.min(3, Math.max(0, now.getTime() - last) / span) + (m.last_grade === 1 ? 1 : 0));
  }
  return out;
}

/** The same, with what is still short of the meetings to aim for ahead of what has had them: one with none of its
 * meetings yet waits (1 + SHORT) times as much. `aims`: the meetings to aim for, by code (an item not in it stays as it is). */
export function shortFirst(waiting: ReadonlyMap<string, number>, seen: ReadonlyMap<string, number>, aims: ReadonlyMap<string, number>): Map<string, number> {
  return new Map([...waiting].map(([code, w]) => {
    const aim = aims.get(code) ?? 0;
    return [code, aim ? w * (1 + SHORT * Math.max(0, 1 - (seen.get(code) ?? 0) / aim)) : w];
  }));
}

/** `n` sentences for the items that wait most, each for items the ones before it did not bring. `own`: codes that do
 * not count (this place's). `codesOf`: the items a sentence brings back (its words; a lesson adds its grammar). Fewer
 * when nothing waits. */
export function pickWaiting(
  sentences: readonly BuiltSentence[],
  waiting: ReadonlyMap<string, number>,
  own: ReadonlySet<string>,
  n: number,
  rand: () => number,
  codesOf: (s: BuiltSentence) => readonly string[] = (s) => s.words,
): { s: BuiltSentence; code: string }[] {
  const out: { s: BuiltSentence; code: string }[] = [];
  const brought = new Set<string>();
  while (out.length < n) {
    let best: { s: BuiltSentence; code: string } | null = null;
    let top = 0;
    for (const s of sentences) {
      if (out.some((o) => o.s.ja === s.ja)) continue;
      const codes = [...new Set(codesOf(s))].filter((c) => !own.has(c) && !brought.has(c) && (waiting.get(c) ?? 0) > 0);
      if (!codes.length) continue;
      const code = codes.reduce((a, b) => (waiting.get(b)! > waiting.get(a)! ? b : a));
      // (the word that waits most leads: a sentence of many common words does not come before one word long unmet)
      const most = waiting.get(code)!;
      const score = most + OTHERS * (codes.reduce((a, c) => a + waiting.get(c)!, 0) - most) + rand() * 0.1;
      if (score > top) {
        top = score;
        best = { s, code };
      }
    }
    if (!best) break;
    out.push(best);
    for (const c of codesOf(best.s)) brought.add(c);
  }
  return out;
}
