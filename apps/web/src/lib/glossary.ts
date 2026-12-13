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
};

export type GlossSegment = { text: string; entry?: GlossEntry };
// (a word is found by its label or any of its forms; the segment keeps the text as written)

const KANA_ONLY = /^[\u3040-\u309f]$/;
const ENDINGS = ["ませんでした", "ましょう", "ました", "ません", "ます"];

export function glossSegments(text: string, entries: readonly GlossEntry[]): GlossSegment[] {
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
    const hit = labels.find((l) => text.startsWith(l, i));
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
