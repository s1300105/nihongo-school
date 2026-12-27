/**
 * The last check of example sentences by the admin (/admin/sentences): a place's sentences word by word, the odd ones
 * ticked. Two sets: the drafts (content/drafts/<rank>/<town>-<place>.json), which go into the lessons only once passed,
 * and what the lessons hold now. The answers are rows of content_reviews. Pure (no server code).
 */
import type { Review, Shown } from "@/lib/admin-review";
import type { BuiltPlace } from "@/lib/syllabus/content";

/** A draft file: each new word, in the order taught, with its sentences ([Japanese, English]). */
export type DraftFile = Record<string, [string, string][]>;

export const SETS = ["draft", "now"] as const;
export type SentenceSet = (typeof SETS)[number];

/** A sentence to check. `item` is the key its answer is kept under: the sentence itself, so a sentence that was
 * rewritten is a new one, still to be checked. The same sentence under two words is one answer. */
export type CheckSentence = { item: string; ja: string; en: string };
export type WordSentences = { word: string; reading?: string; meaning?: string; sentences: CheckSentence[] };

export const DRAFT = "draft:";
export const isSentenceItem = (item: string) => item.startsWith(DRAFT) || item.startsWith("sentence:");

const row = (prefix: string, ja: string, en: string): CheckSentence => ({ item: `${prefix}${ja}`.slice(0, 600), ja, en });
/** Each sentence once in its word's list. */
const once = (xs: CheckSentence[]) => [...new Map(xs.map((x) => [x.item, x])).values()];
type Words = readonly Pick<BuiltPlace["words"][number], "label" | "reading" | "meaning">[];
const head = (word: string, words: Words) => {
  const w = words.find((x) => x.label === word);
  return { word, ...(w ? { meaning: w.meaning, ...(w.reading !== w.label ? { reading: w.reading } : {}) } : {}) };
};

export function draftWords(file: DraftFile, words: Words = []): WordSentences[] {
  return Object.entries(file).map(([word, list]) => ({ ...head(word, words), sentences: once(list.map(([ja, en]) => row(DRAFT, ja, en))) }));
}

/** What a place's lessons hold: each word it teaches with its card's example and the place's sentences that use it;
 * at the end, the sentences with none of its words. */
export function placeWords(content: Pick<BuiltPlace, "words" | "sentences">): WordSentences[] {
  const mine = new Set(content.words.map((w) => w.code));
  const rows = (xs: readonly { ja: string; en: string }[]) => once(xs.map((x) => row("sentence:", x.ja, x.en)));
  const rest = rows(content.sentences.filter((x) => !x.words.some((c) => mine.has(c))));
  return [
    ...content.words.map((w) => ({ ...head(w.label, [w]), sentences: rows([w, ...content.sentences.filter((x) => x.words.includes(w.code))]) })),
    ...(rest.length ? [{ word: "そのほかの文", sentences: rest }] : []),
  ].filter((w) => w.sentences.length);
}

export type Answer = Pick<Review, "verdict" | "issues" | "comment">;

/** The answer that still holds for a sentence: none once its English was changed after it (the key has only the
 * Japanese), or once its problem was marked as dealt with. The sentence is then to be checked again. */
export function answerOf(x: CheckSentence, r: (Answer & { resolved: boolean; shown: Partial<Shown> }) | undefined): Answer | null {
  if (!r || r.resolved || (r.shown.answer !== undefined && r.shown.answer !== x.en)) return null;
  return { verdict: r.verdict, issues: r.issues, comment: r.comment };
}

export const shownOfSentence = (x: CheckSentence): Shown => {
  const kind = x.item.startsWith(DRAFT) ? "例文の下書き" : "例文";
  return { where: kind, kind, text: x.ja, answer: x.en };
};

export type Tally = { all: number; left: number; wrong: number; ok: number };
/** How far the check is, each sentence counted once. */
export function tally(words: readonly WordSentences[], answer: (x: CheckSentence) => Answer | null | undefined): Tally {
  const all = once(words.flatMap((w) => w.sentences));
  const of = (v: Answer["verdict"]) => all.filter((x) => answer(x)?.verdict === v).length;
  const wrong = of("problem");
  const ok = of("ok");
  return { all: all.length, left: all.length - wrong - ok, wrong, ok };
}
