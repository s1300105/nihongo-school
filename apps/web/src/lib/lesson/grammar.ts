/**
 * The grammar behind a lesson's questions, for the student who wants to read about it (the user, 2026-12-25): no
 * explanation stands in the way of the lesson; once a question is answered, a button opens the points in its sentence.
 * Pure.
 */
import type { BuiltPlace } from "@/lib/syllabus/content";
import type { Exercise, Tip } from "./build";
import { headed } from "./explain";
import { plain } from "./tiles";

/** A point as the button opens it. `detail` comes with the points of the lesson's own place; the others' is asked for when opened. */
export type GrammarNote = Tip & { code: string; isNew: boolean };
/** The points of a lesson, and for each exercise which of them its sentence has (by their place in `notes`). */
export type LessonGrammar = { notes: GrammarNote[]; of: number[][] };

/** The most points one question offers: more is a page to search, not an explanation. */
export const POINTS_EACH = 3;

/** The Japanese sentences of an exercise that are on the screen, or heard, once it is answered. */
function textsOf(x: Exercise): string[] {
  switch (x.kind) {
    case "choice":
      return [...(x.promptJa ? [x.prompt] : []), ...(x.sayAfter ? [x.sayAfter] : [])];
    case "build":
      return [x.answer];
    case "listen":
    case "fill":
    case "spot":
      return [x.say];
    case "type":
      return x.say ? [x.say] : [];
    case "comprehend":
      return x.lines.map((l) => l.ja);
    case "say":
      return x.items.map((i) => i.text);
    default:
      return [];
  }
}

/** For each point, the lesson's new words whose cards come only after the first question it can be opened from: its
 * examples would have them before they are met (これはパンです, two screens before パン). */
export function hiddenFrom<W extends { code: string }>(exercises: readonly Exercise[], { notes, of }: LessonGrammar, words: readonly W[]): Map<string, W[]> {
  const card = new Map(exercises.flatMap((x, i) => (x.kind === "intro" && x.phrase.code ? [[x.phrase.code, i] as const] : [])));
  return new Map(notes.map((n, at) => {
    const first = of.findIndex((ns) => ns.includes(at));
    return [n.code, words.filter((w) => (card.get(w.code) ?? -1) > first)] as const;
  }));
}

type Content = Pick<BuiltPlace, "grammar" | "sentences" | "dialogue" | "words">;

/** `places`: this rank's up to this one, in order. `known`: the points taught by this lesson. `fresh`: those it brings.
 * `later`: the words not taught yet, which a point's name leaves out; `hidden`: for a point, more of them (hiddenFrom). */
export function grammarOf(exercises: readonly Exercise[], places: readonly Content[], known: ReadonlySet<string>, fresh: ReadonlySet<string>, later: readonly Pick<BuiltPlace["words"][number], "label" | "reading" | "pos">[] = [], hidden: ReadonlyMap<string, readonly Pick<BuiltPlace["words"][number], "label" | "reading" | "pos">[]> = new Map()): LessonGrammar {
  const points = new Map(places.flatMap((p) => p.grammar).map((g, at) => [g.code, { g, at }] as const));
  const inText = new Map<string, Set<string>>();
  const tag = (ja: string, grammar: readonly (readonly string[])[]) => {
    const codes = grammar.flatMap((alts) => alts.find((c) => known.has(c)) ?? []).filter((c) => points.has(c));
    inText.set(plain(ja), new Set([...(inText.get(plain(ja)) ?? []), ...codes]));
  };
  for (const p of places) {
    for (const s of [...p.sentences, ...p.dialogue]) tag(s.ja, s.grammar);
    for (const w of p.words) if (w.ja && w.uses) tag(w.ja, w.uses.grammar);
  }
  // (this place's points come with their full explanation as it stands in this lesson: asked for later it would be whole)
  const own = new Set(places.at(-1)?.grammar.map((g) => g.code));
  const notes: GrammarNote[] = [];
  const at = new Map<string, number>();
  const noteOf = (code: string) => {
    if (!at.has(code)) {
      const { g } = points.get(code)!;
      const isNew = fresh.has(code);
      at.set(code, notes.length);
      notes.push({ code, isNew, pattern: headed(g.label, [...later, ...(hidden.get(code) ?? [])]), explanation: g.explain, examples: g.examples.slice(0, 2), ...((isNew || own.has(code)) && g.detail ? { detail: g.detail } : {}) });
    }
    return at.get(code)!;
  };
  // (what the lesson brings first, then the points learned last)
  const rank = (c: string) => (fresh.has(c) ? 1e6 : 0) + points.get(c)!.at;
  const of = exercises.map((x) => {
    const codes = [...new Set(textsOf(x).flatMap((t) => [...(inText.get(plain(t)) ?? [])]))];
    return codes.sort((a, b) => rank(b) - rank(a)).slice(0, POINTS_EACH).map(noteOf);
  });
  return { notes, of };
}
