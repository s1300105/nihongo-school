/**
 * Bringing back words learned at earlier places (docs/教材の構成.md, 2): which of them wait most, and sentences that
 * use them. Pure; the server reads the student's memory.
 */
import type { BuiltSentence } from "@/lib/syllabus/content";
import type { Memory } from "@/lib/memory";

/**
 * How much each item waits to be met again: the time since it was last asked, as a share of the time it can be left
 * for (1: due now). What was just learned comes back within days and then less and less often; an item missed last time
 * waits more. An item met but not in memory yet counts as due.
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
    const span = Math.max(1, new Date(m.due_at).getTime() - last);
    // (at most 3, so one item long overdue does not take every place)
    out.set(code, Math.min(3, Math.max(0, now.getTime() - last) / span) + (m.last_grade === 1 ? 1 : 0));
  }
  return out;
}

/** `n` sentences for the words that wait most, each for words the ones before it did not bring. `own`: codes that do
 * not count (this place's). Fewer when nothing waits. */
export function pickWaiting(sentences: readonly BuiltSentence[], waiting: ReadonlyMap<string, number>, own: ReadonlySet<string>, n: number, rand: () => number): { s: BuiltSentence; code: string }[] {
  const out: { s: BuiltSentence; code: string }[] = [];
  const brought = new Set<string>();
  while (out.length < n) {
    let best: { s: BuiltSentence; code: string } | null = null;
    let top = 0;
    for (const s of sentences) {
      if (out.some((o) => o.s.ja === s.ja)) continue;
      const codes = [...new Set(s.words)].filter((c) => !own.has(c) && !brought.has(c) && (waiting.get(c) ?? 0) > 0);
      if (!codes.length) continue;
      const code = codes.reduce((a, b) => (waiting.get(b)! > waiting.get(a)! ? b : a));
      const score = codes.reduce((a, c) => a + waiting.get(c)!, 0) / Math.sqrt(new Set(s.words).size) + rand() * 0.3;
      if (score > top) {
        top = score;
        best = { s, code };
      }
    }
    if (!best) break;
    out.push(best);
    for (const c of best.s.words) brought.add(c);
  }
  return out;
}
