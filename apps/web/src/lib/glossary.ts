/**
 * Words a learner can tap for a short explanation (in lessons, the dictionary and readings). A text is cut into
 * plain runs and known words, longest word first, so 食べ物 wins over 物.
 */
export type GlossEntry = {
  code: string;
  label: string;
  reading: string;
  meaning: string;
  picture?: string;
  example?: { ja: string; en: string };
  level?: string; // "N5" … "N1"
  where?: string; // where it was taught, e.g. "Tanuki's Market · Fruit stall"
  seen?: number; // how often the student has met it
  forms?: string[]; // other ways it is written (買います for 買う)
  pos?: string;
  note?: string;
  opposite?: string[];
  related?: string[];
  group?: "ru" | "u";
  more?: { ja: string; en: string }[];
  formsNotYet?: string[]; // rows of its forms whose grammar is not taught yet (left off its card): see FORM_GRAMMAR
};

/** The N5 grammar point each row of a word's forms (wordForms) shows: a card leaves a row off until it is taught
 * (高くないです waits for G32). Rows not here (the dictionary form) are always shown. */
export const FORM_GRAMMAR: Record<string, Record<string, string>> = {
  verb: { Polite: "G17", Not: "G18", Did: "G19", "Didn't": "G19" },
  "i-adjective": { Is: "G31", "Is not": "G32", Was: "G33", "Before a noun": "G31" },
  "na-adjective": { Is: "G34", "Is not": "G35", "Before a noun": "G34" },
};
/** The rows of a word's forms that need grammar not in `known` (none when `known` is not given). */
export function formsNotYet(e: Pick<GlossEntry, "label" | "pos" | "group"> & { reading?: string }, known?: Set<string>): string[] {
  if (!known) return [];
  const pos = (e.pos ?? "").toLowerCase();
  const table = pos.startsWith("verb") || e.group ? FORM_GRAMMAR.verb : pos.startsWith("i-adj") ? FORM_GRAMMAR["i-adjective"] : pos.startsWith("na-adj") || pos.startsWith("な-adj") ? FORM_GRAMMAR["na-adjective"] : {};
  return wordForms(e)
    .map(([k]) => k)
    .filter((k) => table[k] && !known.has(table[k]));
}

/** The entries whose word (or picture) comes up somewhere in what a page shows, in their order: only these are sent to
 * the page, as a word that is not in its texts can never be tapped (a whole rank's cards weigh more than a review). */
export function entriesIn(shown: unknown, entries: readonly GlossEntry[]): GlossEntry[] {
  const text = JSON.stringify(shown) ?? "";
  // (a word may also be cut over the pieces of a sentence: ["電", "車"])
  const joined = text.replaceAll('","', "");
  const has = (w: string) => text.includes(w) || joined.includes(w);
  return entries.filter((e) => [e.label, ...(e.forms ?? [])].some(has) || (!!e.picture && text.includes(e.picture)));
}

export type GlossSegment = { text: string; entry?: GlossEntry };
// (a word is found by its label or any of its forms; the segment keeps the text as written)

const KANA_ONLY = /^[\u3040-\u309f]$/;
const ENDINGS = ["ませんでした", "ましょう", "ました", "ません", "ます"];

/** `alone`: whether a word found from one place to another is that word there (lib/furigana.ts, standsAlone: 車 in 電車 is not). */
export function glossSegments(text: string, entries: readonly GlossEntry[], alone: (from: number, to: number) => boolean = () => true): GlossSegment[] {
  // One-letter hiragana words (は, を…) would match everywhere: leave them out.
  const byLabel = new Map<string, GlossEntry>();
  // Counters (〜本, 〜枚) are left out: written alone, 本 is as likely "book" as the counter.
  for (const e of entries)
    for (const form of e.label.startsWith("〜") ? [] : [e.label, ...(e.forms ?? [])])
      if (form && !form.includes("〜") && !KANA_ONLY.test(form) && !byLabel.has(form)) byLabel.set(form, e);
  const labels = [...byLabel.keys()].sort((a, b) => b.length - a.length);
  const out: GlossSegment[] = [];
  let plain = "";
  for (let i = 0; i < text.length; ) {
    const hit = labels.find((l) => text.startsWith(l, i) && alone(i, i + l.length));
    if (hit) {
      if (plain) out.push({ text: plain });
      plain = "";
      const entry = byLabel.get(hit)!;
      // A verb's stem keeps its polite ending with it (買い + ます is one word to tap).
      const ending = hit !== entry.label ? ENDINGS.find((x) => text.startsWith(x, i + hit.length)) ?? "" : "";
      out.push({ text: hit + ending, entry });
      i += hit.length + ending.length;
    } else {
      plain += text[i];
      i++;
    }
  }
  if (plain) out.push({ text: plain });
  return out;
}

/** The polite forms of a verb or an adjective, for its card: [label, form] pairs; none for other words. */
export function wordForms(e: Pick<GlossEntry, "label" | "pos" | "group"> & { reading?: string }): [string, string][] {
  const w = e.label;
  const pos = (e.pos ?? "").toLowerCase();
  if (pos.startsWith("verb") || e.group) {
    const stem = verbStem(w, e.group ?? guessGroup(w, e.reading));
    if (!stem) return [];
    return [
      ["Dictionary form", w],
      ["Polite", `${stem}ます`],
      ["Not", `${stem}ません`],
      ["Did", `${stem}ました`],
      ["Didn't", `${stem}ませんでした`],
    ];
  }
  if (pos.startsWith("i-adj") && w.endsWith("い")) {
    const base = w === "いい" ? "よ" : w.slice(0, -1);
    return [
      ["Is", `${w}です`],
      ["Is not", `${base}くないです`],
      ["Was", `${base}かったです`],
      ["Before a noun", `${w} ＋ noun`],
    ];
  }
  if (pos.startsWith("na-adj") || pos.startsWith("な-adj")) {
    return [
      ["Is", `${w}です`],
      ["Is not", `${w}じゃないです`],
      ["Before a noun", `${w}な ＋ noun`],
    ];
  }
  return [];
}

// A verb's group when no one wrote it down: ending in いる or える (by reading) is usually a る-verb.
const U_VERBS_IN_ERU_IRU = new Set(["帰る", "入る", "知る", "走る", "切る", "要る", "減る", "照る", "散る", "握る", "参る", "滑る", "限る", "喋る", "蹴る", "茂る", "湿る", "焦る", "混じる", "嘲る", "覆る", "遮る", "翻る", "罵る", "練る", "捻る", "裏切る", "区切る", "横切る", "千切る", "契る", "斬る", "返る", "反る", "蘇る", "煎る", "炒る", "弄る", "交じる", "詰る", "捩る", "抓る", "しゃべる", "かじる", "噛る"]);
/** A verb's group, written down or guessed; none for other words. */
export function verbGroup(e: Pick<GlossEntry, "label" | "pos" | "group"> & { reading?: string }): "ru" | "u" | undefined {
  return e.group ?? ((e.pos ?? "").toLowerCase().startsWith("verb") ? guessGroup(e.label, e.reading) : undefined);
}
const E_I_ROW = /[いきぎしじちぢにひびぴみりえけげせぜてでねへべぺめれ]$/;
function guessGroup(w: string, reading?: string): "ru" | "u" {
  if (!w.endsWith("る") || U_VERBS_IN_ERU_IRU.has(w)) return "u";
  const r = reading || w;
  return E_I_ROW.test(r.slice(0, -1)) ? "ru" : "u";
}

// The ます stem: る-verbs drop る; う-verbs move the last sound to the い-row. (する and くる are irregular.)
const I_ROW: Record<string, string> = { う: "い", く: "き", ぐ: "ぎ", す: "し", つ: "ち", ぬ: "に", ぶ: "び", む: "み", る: "り" };
/** The honorific verbs whose ます-stem ends in い, not り (くださいます, いらっしゃいます, おっしゃいます, なさいます,
 * ございます). */
const HONORIFIC_I = ["くださる", "下さる", "いらっしゃる", "おっしゃる", "仰る", "なさる", "ござる"];

function verbStem(w: string, group?: "ru" | "u"): string | null {
  if (HONORIFIC_I.includes(w)) return `${w.slice(0, -1)}い`;
  if (w.endsWith("する")) return `${w.slice(0, -2)}し`;
  if (w === "来る" || w === "くる") return w === "来る" ? "来" : "き";
  const last = w.slice(-1);
  if (!I_ROW[last]) return null;
  return group === "ru" ? w.slice(0, -1) : `${w.slice(0, -1)}${I_ROW[last]}`;
}
