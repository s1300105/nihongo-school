/**
 * Vocabulary and kanji level analysis of a Japanese text, used by the syllabus check (lib/syllabus/check.ts, offline.ts).
 * Pure functions: tokens come from the tokenizer (lib/server/tokenizer.ts), entries from lookup_vocab().
 */

export type Level = "n5" | "n4" | "n3" | "n2" | "n1";
export const RANKS: Level[] = ["n5", "n4", "n3", "n2", "n1"];

/** Easiest JLPT level (5 = N5) a word may have and still count as "at the level". */
export const LEVEL_JLPT: Record<Level, number> = { n5: 5, n4: 4, n3: 3, n2: 2, n1: 1 };

export type Token = {
  surface: string;
  base: string; // dictionary form ("*" when unknown)
  reading: string; // katakana, may be empty
  pos: string; // 名詞, 動詞, ...
  pos1: string; // 一般, 固有名詞, 非自立, ...
  cform?: string; // conjugated form: 基本形, 連用形, 連用タ接続, ... ("*" when it does not inflect)
};

export type VocabEntry = {
  id: string;
  lemma: string;
  reading: string;
  variants: string[];
  jlpt: number | null;
  pos: string | null;
  meaning_en: string | null;
  common: boolean;
  frequency_rank: number | null;
  usually_kana: boolean;
  first_set_code: string | null;
};

export type WordStatus = "ok" | "above" | "unknown";

export type Word = {
  key: string; // lemma|reading, or the form when not in the list
  form: string; // dictionary form as written in the text
  lemma: string;
  reading: string;
  jlpt: number | null;
  status: WordStatus;
  meaning: string | null;
  common: boolean;
  frequencyRank: number | null;
  firstSet: string | null;
  katakana: boolean;
  ambiguous: boolean; // several list entries share this spelling (e.g. kana homophones)
  count: number;
};

export type Segment = { text: string; word?: string }; // word = Word.key
export type KanjiInfo = { char: string; jlpt: number | null; above: boolean; count: number };

export type Analysis = {
  level: Level;
  segments: Segment[];
  words: Word[];
  kanji: KanjiInfo[];
  summary: {
    wordTokens: number;
    okTokens: number;
    coverage: number; // share of word occurrences at or below the level (0..1)
    byLevel: Record<"5" | "4" | "3" | "2" | "1" | "none", number>; // distinct words
    above: number;
    unknown: number;
    kanjiAbove: number;
  };
};

const CONTENT_POS = new Set(["名詞", "動詞", "形容詞", "副詞", "連体詞", "感動詞", "接続詞"]);
const SKIP_POS1 = new Set(["数", "固有名詞", "非自立", "接尾", "特殊", "代名詞引用"]);
const KANJI = /[一-鿿々]/;
const KATAKANA_ONLY = /^[ァ-ヶー・]+$/;
const KANA_ONLY = /^[ぁ-ゖァ-ヶー]+$/;
const MAX_COMPOUND = 4;

export const toHiragana = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

const E_TO_U: Record<string, string> = { え: "う", け: "く", げ: "ぐ", せ: "す", て: "つ", ね: "ぬ", べ: "ぶ", め: "む", れ: "る" };
/** 書ける → 書く, 召し上がれる → 召し上がる: the list has the plain verb, not its potential form. */
export const plainOfPotential = (base: string) => {
  const m = base.match(/^(.+)([えけげせてねべめれ])る$/);
  return m ? m[1] + E_TO_U[m[2]] : null;
};

const isContent = (t: Token) => CONTENT_POS.has(t.pos) && !SKIP_POS1.has(t.pos1);
const baseOf = (t: Token) => (t.base && t.base !== "*" ? t.base : t.surface);
const canStartCompound = (t: Token) => !["助詞", "助動詞", "記号"].includes(t.pos);
/** Tokens i..i+n-1 as a compound candidate, or null when the span crosses punctuation. */
const spanAt = (tokens: Token[], i: number, n: number) => {
  const span = tokens.slice(i, i + n);
  return span.some((x) => x.pos === "記号" || /\s/.test(x.surface)) ? null : span;
};

/** Every spelling worth looking up: dictionary forms, surfaces, kana readings and short compounds. */
export function candidateForms(tokens: Token[]): string[] {
  const forms = new Set<string>();
  tokens.forEach((t, i) => {
    if (isContent(t)) {
      forms.add(baseOf(t));
      forms.add(t.surface);
      if (KANA_ONLY.test(baseOf(t))) forms.add(toHiragana(baseOf(t)));
      const plain = t.pos === "動詞" ? plainOfPotential(baseOf(t)) : null;
      if (plain) forms.add(plain);
    }
    if (!canStartCompound(t)) return;
    for (let n = 2; n <= MAX_COMPOUND && i + n <= tokens.length; n++) {
      const span = spanAt(tokens, i, n);
      if (!span) break;
      forms.add(span.map((x) => x.surface).join(""));
      forms.add(span.slice(0, -1).map((x) => x.surface).join("") + baseOf(span[n - 1]));
    }
  });
  for (let i = 0; i < tokens.length; i++) {
    let run = i;
    while (run < tokens.length && isContent(tokens[run]) && KATAKANA_ONLY.test(tokens[run].surface)) run++;
    if (run - i >= 2) forms.add(tokens.slice(i, run).map((x) => x.surface).join(""));
  }
  forms.delete("");
  return [...forms];
}

/** Picks the entry for a spelling: exact dictionary form first, then the easiest level. */
function pick(form: string, entries: VocabEntry[]): { entry: VocabEntry; ambiguous: boolean } | null {
  const hira = toHiragana(form);
  const matches = entries.filter((e) => e.lemma === form || e.variants.includes(form) || e.lemma === hira || e.variants.includes(hira));
  if (matches.length === 0) return null;
  const kana = KANA_ONLY.test(form);
  const rank = (e: VocabEntry) =>
    (e.lemma === form ? 0 : 4) + (kana && (e.usually_kana || e.lemma === hira) ? 0 : kana ? 2 : 0) - (e.jlpt ?? 0) * 0.1;
  matches.sort((a, b) => rank(a) - rank(b));
  const best = matches[0];
  const ambiguous = matches.some((e) => e.jlpt !== best.jlpt && rank(e) < rank(best) + 1);
  return { entry: best, ambiguous };
}

/** The entries by each way they are written; made once for a list (the content tools ask about every sentence with
 * the same one, all of N5–N1). */
const forms = new WeakMap<VocabEntry[], Map<string, VocabEntry[]>>();
function formsOf(entries: VocabEntry[]) {
  const made = forms.get(entries);
  if (made) return made;
  const byForm = new Map<string, VocabEntry[]>();
  for (const e of entries) {
    for (const f of [e.lemma, ...e.variants]) {
      const list = byForm.get(f) ?? [];
      list.push(e);
      byForm.set(f, list);
    }
  }
  forms.set(entries, byForm);
  return byForm;
}

export function analyze(tokens: Token[], entries: VocabEntry[], kanjiLevels: Map<string, number>, level: Level): Analysis {
  const min = LEVEL_JLPT[level];
  const byForm = formsOf(entries);
  const lookup = (form: string) => pick(form, [...(byForm.get(form) ?? []), ...(byForm.get(toHiragana(form)) ?? [])]);

  const words = new Map<string, Word>();
  const segments: Segment[] = [];
  let wordTokens = 0;
  let okTokens = 0;

  const addWord = (form: string, found: { entry: VocabEntry; ambiguous: boolean } | null, readingKata: string) => {
    const e = found?.entry;
    const key = e ? `${e.lemma}|${e.reading}` : form;
    const status: WordStatus = !e || e.jlpt == null ? "unknown" : e.jlpt < min ? "above" : "ok";
    const w = words.get(key) ?? {
      key,
      form,
      lemma: e?.lemma ?? form,
      reading: e?.reading ?? (KATAKANA_ONLY.test(form) ? readingKata : toHiragana(readingKata)),
      jlpt: e?.jlpt ?? null,
      status,
      meaning: e?.meaning_en ?? null,
      common: e?.common ?? false,
      frequencyRank: e?.frequency_rank ?? null,
      firstSet: e?.first_set_code ?? null,
      katakana: KATAKANA_ONLY.test(form),
      ambiguous: found?.ambiguous ?? false,
      count: 0,
    };
    w.count++;
    words.set(key, w);
    wordTokens++;
    if (status === "ok") okTokens++;
    return key;
  };

  for (let i = 0; i < tokens.length; ) {
    const t = tokens[i];
    // A run of katakana tokens (チェック + アウト) is one loanword: look it up whole, and if the list
    // does not have it, show it as one unlisted word rather than judging its parts.
    let run = i;
    while (run < tokens.length && isContent(tokens[run]) && KATAKANA_ONLY.test(tokens[run].surface)) run++;
    if (run - i >= 2) {
      const surface = tokens.slice(i, run).map((x) => x.surface).join("");
      segments.push({ text: surface, word: addWord(surface, lookup(surface), surface) });
      i = run;
      continue;
    }
    // Longest compound first (e.g. 大浴場, 相変わらず), only when it is a word in the list.
    let matched = 0;
    if (canStartCompound(t)) {
      for (let n = Math.min(MAX_COMPOUND, tokens.length - i); n >= 2; n--) {
        const span = spanAt(tokens, i, n);
        if (!span || !span.some(isContent)) continue;
        const surface = span.map((x) => x.surface).join("");
        const dict = span.slice(0, -1).map((x) => x.surface).join("") + baseOf(span[n - 1]);
        const found = lookup(surface) ?? lookup(dict);
        if (found) {
          const key = addWord(found.entry.lemma === surface ? surface : dict, found, span.map((x) => x.reading).join(""));
          segments.push({ text: surface, word: key });
          matched = n;
          break;
        }
      }
    }
    if (matched) {
      i += matched;
      continue;
    }
    if (isContent(t)) {
      const form = baseOf(t);
      const plain = t.pos === "動詞" ? plainOfPotential(form) : null;
      const found = lookup(form) ?? lookup(t.surface) ?? (plain ? lookup(plain) : null);
      segments.push({ text: t.surface, word: addWord(form, found, t.reading) });
    } else {
      segments.push({ text: t.surface });
    }
    i++;
  }

  // Merge neighbouring plain segments so the rendered text stays compact.
  const merged: Segment[] = [];
  for (const s of segments) {
    const last = merged[merged.length - 1];
    if (last && !last.word && !s.word) last.text += s.text;
    else merged.push({ ...s });
  }

  const kanjiCount = new Map<string, number>();
  for (const ch of tokens.map((t) => t.surface).join("")) {
    if (KANJI.test(ch) && ch !== "々") kanjiCount.set(ch, (kanjiCount.get(ch) ?? 0) + 1);
  }
  const kanji = [...kanjiCount.entries()]
    .map(([char, count]) => {
      const jlpt = kanjiLevels.get(char) ?? null;
      return { char, jlpt, above: jlpt == null || jlpt < min, count };
    })
    .sort((a, b) => (a.jlpt ?? 0) - (b.jlpt ?? 0) || b.count - a.count);

  const list = [...words.values()].sort(
    (a, b) => order(a.status) - order(b.status) || (a.jlpt ?? 0) - (b.jlpt ?? 0) || b.count - a.count,
  );
  const byLevel = { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0, none: 0 };
  for (const w of list) byLevel[w.jlpt == null ? "none" : (String(w.jlpt) as "5")]++;

  return {
    level,
    segments: merged,
    words: list,
    kanji,
    summary: {
      wordTokens,
      okTokens,
      coverage: wordTokens ? okTokens / wordTokens : 1,
      byLevel,
      above: list.filter((w) => w.status === "above").length,
      unknown: list.filter((w) => w.status === "unknown").length,
      kanjiAbove: kanji.filter((k) => k.above).length,
    },
  };
}

function order(s: WordStatus) {
  return s === "above" ? 0 : s === "unknown" ? 1 : 2;
}
