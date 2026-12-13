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
};

export type GlossSegment = { text: string; entry?: GlossEntry };

const KANA_ONLY = /^[぀-ゟ]$/;

export function glossSegments(text: string, entries: readonly GlossEntry[]): GlossSegment[] {
  // One-letter hiragana words (は, を…) would match everywhere: leave them out.
  const byLabel = new Map<string, GlossEntry>();
  for (const e of entries) if (e.label && !e.label.includes("〜") && !KANA_ONLY.test(e.label) && !byLabel.has(e.label)) byLabel.set(e.label, e);
  const labels = [...byLabel.keys()].sort((a, b) => b.length - a.length);
  const out: GlossSegment[] = [];
  let plain = "";
  for (let i = 0; i < text.length; ) {
    const hit = labels.find((l) => text.startsWith(l, i));
    if (hit) {
      if (plain) out.push({ text: plain });
      plain = "";
      out.push({ text: hit, entry: byLabel.get(hit) });
      i += hit.length;
    } else {
      plain += text[i];
      i++;
    }
  }
  if (plain) out.push({ text: plain });
  return out;
}
