/**
 * The syllabus check (docs/教材の構成.md): a text for a place may use only the words, grammar and kana taught
 * up to that place, plus the rank's exceptions (names of characters and towns).
 * Pure functions: tokens come from the tokenizer, the word analysis from lib/levels/analyze.ts, the syllabus
 * from the syllabus tables (lib/server/syllabus.ts).
 *
 * Grammar is found from the main forms only (〜ます, 〜ません, て形, ない形, た形, 〜たい, particles ...); a pattern
 * the detector does not know is not checked.
 */
import type { Analysis, Token } from "@/lib/levels/analyze";
import { detectN4Grammar } from "./grammar-n4";
import { plainOfPotential, toHiragana } from "@/lib/levels/analyze";

export type SyllabusItem = {
  kind: "word" | "grammar" | "kana";
  code: string; // V0001, G01, K001
  label: string; // written form, grammar pattern, kana (or rule mark)
  reading: string | null;
  tier: "use" | "know";
  seq: number; // order of the place that teaches it
  place: string; // where it is taught, e.g. "渡し場 3"
  vocab: { lemma: string; reading: string } | null; // the linked vocab entry
  script?: "hiragana" | "katakana"; // kana
  rule?: boolean; // kana: a rule (゛, small ゃ, っ ...) rather than a character
};

export type Syllabus = { items: SyllabusItem[]; exceptions: string[] };

export type Problem = {
  kind: "word" | "grammar" | "kana";
  text: string; // as found in the text
  why: "later" | "outside"; // taught in a later place / not in the syllabus at all
  code?: string;
  label?: string;
  place?: string;
  count: number;
};

/** Grammar found in a text: each hit is satisfied when any one of its codes is taught. */
export type GrammarHit = { codes: string[]; at: string; index: number; length: number };

// taught as words (G36, G37), or words the tokenizer files as na-adjectives but the syllabus teaches as an adverb
// or a noun (お茶はいかがですか, 暇です; colours: その財布は黄色ですか)
const LEXICAL_NA = new Set(["好き", "嫌い", "大好き", "上手", "下手", "いかが", "暇", "黄色", "茶色"]);
const QUESTION_WORDS = new Set(["何", "なに", "なん", "誰", "だれ", "どこ", "いつ"]);
// question word + か／も: taught as grammar (G79 何か, G80 何も〜ない), which the grammar check judges
const QUESTION_COMPOUNDS = new Set(["何か", "なにか", "誰か", "だれか", "どこか", "何も", "なにも", "誰も", "だれも", "どこも"]);
// verbs whose を marks a place gone through or left (G82)
const PLACE_VERBS = new Set(["渡る", "降りる", "出る", "曲がる", "歩く", "通る", "走る", "飛ぶ"]);
// words the syllabus teaches under another spelling (よかった is the past of いい, which the tokenizer files as よい)
const SAME_WORD = new Map([
  ["よい", "いい"],
  ["良い", "いい"],
  // 家がない: the plain negative of ある (G77), which the tokenizer files as an adjective
  ["ない", "ある"],
]);
// verbs read another way when they take を (お祭りを開く is ひらく, ドアが開く is あく): the tokenizer reads both alike
const READING_WITH_WO = new Map([["開く", "ひらく"]]);
// grammar that is a set phrase around こと (ことにする, ことになる, ことができる, ことがある): its こと is the grammar's,
// not the word こと taught later. N5's たことがある (G65) only for the check, so N5's tags stay as they were.
const KOTO_GRAMMAR = new Set(["G105", "G106", "G112", "G176"]);
const KOTO_CHECKED = new Set([...KOTO_GRAMMAR, "G65"]);
/** How many こと of a text belong to grammar around こと (one each, at its place in the hit). */
function kotoOfGrammar(tokens: Token[], hits: GrammarHit[], codes: Set<string>, has: (code: string) => boolean): number {
  const at = new Set<number>();
  for (const h of hits) {
    if (!h.codes.some((c) => codes.has(c) && has(c))) continue;
    for (let k = h.index; k < h.index + h.length; k++) if (base(tokens[k]) === "こと") at.add(k);
  }
  return at.size;
}
const base = (t?: Token) => (t ? (t.base && t.base !== "*" ? t.base : t.surface) : "");
const is = (t: Token | undefined, pos: string, b?: string) => !!t && t.pos === pos && (b == null || base(t) === b);

/** A word in kana the tokenizer cut into pieces (ちゃわ + ん), followed by を／が／は／も: a noun it did not know. */
function nounFollows(tokens: Token[], at: number): boolean {
  let j = at;
  while (tokens[j] && /^[\u3041-\u3096\u30a1-\u30fc]+$/.test(tokens[j].surface) && tokens[j].pos !== "助詞") j++;
  return j - at >= 2 && tokens[j]?.pos === "助詞" && ["を", "が", "は", "も"].includes(tokens[j].surface);
}

/** Verbs whose に is a point of its own (G81: に（会う・乗る・入る）). */
const NI_VERBS = new Set(["乗る", "会う", "入る"]);

export function detectGrammar(tokens: Token[]): GrammarHit[] {
  const hits: GrammarHit[] = [];
  const hit = (at: number, n: number, ...codes: string[]) =>
    hits.push({ codes, at: tokens.slice(Math.max(0, at - 1), at + n).map((t) => t.surface).join(""), index: at, length: n });
  tokens.forEach((a, i) => {
    const prev = tokens[i - 1];
    const [b, c, d] = [tokens[i + 1], tokens[i + 2], tokens[i + 3]];
    if (a.pos === "助動詞") {
      const ab = base(a);
      if (ab === "ます") {
        hit(i, 1, "G17");
        if (a.surface === "ませ" && base(b) === "ん") {
          hit(i, 2, "G18");
          if (base(c) === "です" && base(d) === "た") hit(i, 4, "G19");
          if (c?.surface === "か") hit(i, 3, "G43");
        }
        if (a.surface === "まし" && base(b) === "た") hit(i, 2, "G19");
        if (a.surface === "ましょ" && base(b) === "う") hit(i, 2, c?.surface === "か" ? "G45" : "G44");
      } else if (ab === "です") {
        hit(i, 1, "G01");
        if (a.surface === "でしょ" && base(b) === "う") hit(i, 2, "G72");
        if (a.surface === "でし" && base(b) === "た") hit(i, 2, "G19");
      } else if (ab === "ない") {
        if (prev?.pos === "動詞") hit(i, 1, "G56");
        if (prev?.pos === "形容詞") hit(i, 1, "G32");
        if (a.surface === "なく" && b?.surface === "ちゃ") hit(i, 2, "G76");
        if (prev?.surface === "じゃ" || prev?.surface === "では") {
          const stem = tokens[i - 2];
          hit(i, 1, stem?.pos1 === "形容動詞語幹" && !LEXICAL_NA.has(base(stem)) ? "G35" : "G02");
        }
      } else if (ab === "た") {
        if (prev?.pos === "動詞") {
          hit(i, 1, "G63");
          if (base(b) === "こと" && b?.pos1 === "非自立") hit(i, 3, "G65");
          if (base(b) === "あと" || base(b) === "後") hit(i, 2, "G64");
        }
        if (prev?.pos === "形容詞") hit(i, 1, "G33");
        if (prev && base(prev) === "ない" && tokens[i - 2]?.surface === "じゃ") hit(i, 1, "G35", "G02");
      } else if (ab === "たい") {
        hit(i, 1, "G42");
      } else if (ab === "だ" && a.surface === "だ") {
        // after a verb it is the past ending (泳いだ, 読んだ), not plain だ
        hit(i, 1, prev?.pos === "動詞" ? "G63" : "G77");
        if (prev?.pos === "動詞" && base(b) === "こと" && b?.pos1 === "非自立") hit(i, 3, "G65");
      }
      return;
    }
    if (a.pos === "助詞") {
      const s = a.surface;
      if (s === "を") {
        // 〜をください／〜をおねがいします is its own point (G12), taught before を with verbs; a number may
        // come between (りんごを三つください).
        let j = i + 1;
        const counted = (t: Token) =>
          t.pos === "名詞" && (["数", "接尾", "副詞可能"].includes(t.pos1) || /^[一二三四五六七八九十百千万0-9０-９]+(つ|個|枚|本|人)?$/.test(t.surface));
        while (tokens[j] && counted(tokens[j])) j++;
        const after = tokens.slice(j, j + 3).map((t) => t.surface).join("");
        // を for the place you cross, leave or go along (橋を渡る, 船を降りる, 道を歩く): G82, or else the object (G20)
        const verb = tokens.slice(i + 1, i + 4).find((t) => t.pos === "動詞");
        if (base(tokens[j]) === "くださる" || tokens[j]?.surface === "ください" || /^(おねがい|お願い)/.test(after)) hit(i, j - i + 1, "G12");
        else if (verb && PLACE_VERBS.has(base(verb))) hit(i, 1, "G82", "G20");
        else hit(i, 1, "G20");
      }
      else if (s === "は" && a.pos1 === "係助詞") hit(i, 1, "G01");
      else if (s === "も" && a.pos1 === "係助詞") hit(i, 1, prev && QUESTION_WORDS.has(base(prev)) ? "G80" : "G06");
      else if (s === "の" && a.pos1 === "連体化") hit(i, 1, "G05");
      else if (s === "か" && a.pos1.includes("終助詞")) {
        if (prev && QUESTION_WORDS.has(base(prev)) && b && b.pos !== "記号") hit(i, 1, "G79");
        else hit(i, 1, "G03");
      } else if ((s === "ね" || s === "よ") && a.pos1 === "終助詞") hit(i, 1, "G16");
      // (と between two nouns joins them, though the tokenizer reads it as with when it cuts the second noun, in
      // kana, into pieces: スプーンとちゃわんをください)
      else if (s === "と") hit(i, 1, ...(a.pos1 === "並立助詞" ? ["G26"] : prev?.pos === "名詞" && nounFollows(tokens, i + 1) ? ["G26", "G25"] : ["G25"]));
      else if (s === "や" && a.pos1 === "並立助詞") hit(i, 1, "G27");
      else if (s === "に" && a.pos1 === "格助詞") {
        if (prev?.pos === "動詞" && (base(b) === "行く" || base(b) === "来る")) hit(i, 2, "G46");
        else if (base(b) === "なる") hit(i, 2, "G70");
        // (に with 乗る, 会う, 入る … is its own point, G81, once it is taught: before that, any other に the student knows)
        else hit(i, 1, ...(NI_VERBS.has(base(tokens.slice(i + 1, i + 3).find((t) => t.pos === "動詞"))) ? ["G81", "G21", "G22", "G30"] : ["G21", "G22", "G81", "G30"]));
      } else if (s === "で" && a.pos1 === "格助詞") hit(i, 1, "G23", "G24");
      else if (s === "から") hit(i, 1, a.pos1 === "接続助詞" ? "G40" : "G15");
      else if (s === "まで") hit(i, 1, "G15");
      else if (s === "が" && a.pos1 === "接続助詞") hit(i, 1, "G41");
      else if (s === "ので") hit(i, 1, "G75");
      else if (s === "たり") hit(i, 1, "G66");
      else if (s === "だけ") hit(i, 1, "G84");
      else if (s === "より") hit(i, 1, "G68");
      else if ((s === "て" || s === "で") && a.pos1 === "接続助詞") {
        if (prev && base(prev) === "ない") {
          if (base(b) === "くださる") hit(i, 2, "G57");
          return;
        }
        if (prev?.pos !== "動詞") return;
        hit(i, 1, "G48");
        if (base(b) === "くださる") hit(i, 2, "G49");
        else if (b?.surface === "から") hit(i, 2, "G51");
        else if (b?.surface === "、") hit(i, 2, "G50");
        else if (base(b) === "いる" && b?.pos1 === "非自立") hit(i, 2, "G52", "G53");
        else if (b?.surface === "も" && base(c) === "いい") hit(i, 3, "G54");
        else if (b?.surface === "は" && base(c) === "いける") hit(i, 3, "G55");
      }
      return;
    }
    if (a.pos === "形容詞" && a.pos1 === "自立") {
      hit(i, 1, "G31");
      if (a.cform?.startsWith("連用") && a.surface.endsWith("く")) {
        if (base(b) === "なる") hit(i, 2, "G70");
        else if (b?.pos === "動詞") hit(i, 2, "G83");
      }
      return;
    }
    if (a.pos === "名詞") {
      if (a.pos1 === "形容動詞語幹" && !LEXICAL_NA.has(base(a))) hit(i, 1, "G34");
      if (a.pos1 === "非自立" && base(a) === "つもり") hit(i, 1, "G71");
      if (a.pos1 === "非自立" && a.surface === "ん" && base(b) === "です") hit(i, 2, "G73");
      return;
    }
    if (a.pos === "動詞") {
      if (a.pos1 === "非自立" && base(a) === "すぎる") hit(i, 1, "G74");
      if (a.pos1 !== "自立") return;
      if (base(a) === "ある") hit(i, 1, "G28");
      if (base(a) === "いる") hit(i, 1, "G29");
      if (a.cform === "基本形") {
        hit(i, 1, "G58");
        if (b?.surface === "の" && c?.surface === "が" && d) {
          if (base(d) === "好き") hit(i, 4, "G59");
          if (base(d) === "上手" || base(d) === "下手") hit(i, 4, "G60");
        }
        if (b?.surface === "前" || b?.surface === "まえ") hit(i, 2, "G62");
      }
    }
  });
  return hits;
}

/** The kana a learner must know to read a character: its base character and any rule (゛, small ゃ ...). */
function kanaNeeds(ch: string): { script: "hiragana" | "katakana"; chars: string[]; rules: string[] } | null {
  const code = ch.charCodeAt(0);
  const kata = code >= 0x30a1 && code <= 0x30fa;
  const hira = code >= 0x3041 && code <= 0x3096;
  if (ch === "ー") return { script: "katakana", chars: [], rules: ["ー"] };
  if (!kata && !hira) return null;
  const script = kata ? "katakana" : "hiragana";
  const h = toHiragana(ch);
  if ("ゃゅょ".includes(h)) return { script, chars: [], rules: [kata ? "ャュョ" : "ゃゅょ"] };
  if (h === "っ") return { script, chars: [], rules: [kata ? "ッ" : "っ"] };
  if ("ぁぃぅぇぉゎ".includes(h)) return { script, chars: [], rules: kata ? ["ティ・ファ など"] : [] };
  const nfd = ch.normalize("NFD");
  const rules: string[] = [];
  if (nfd.includes("゙")) rules.push("゛");
  if (nfd.includes("゚")) rules.push("゜");
  return { script, chars: [nfd[0]], rules };
}

type Span = { start: number; end: number; item: SyllabusItem };

/**
 * Where the syllabus's words appear in the text as written: set phrases the tokenizer splits (いらっしゃいませ,
 * ください) and words in kana it cuts wrongly (なまえ). Longest first; readings only from three kana up.
 */
/** What the checks look up in a syllabus, made once for each: it is the same for all of its thousands of sentences, and
 * making it again for each one took most of the time the content tests took. */
type Index = {
  words: SyllabusItem[];
  exceptions: Set<string>;
  forms: [string, SyllabusItem][]; // each word as written, and in kana; the longest first
  byKey: Map<string, SyllabusItem>;
  byForm: Map<string, SyllabusItem[]>;
  byLabel: Map<string, SyllabusItem[]>; // (without 〜)
  suffixes: { item: SyllabusItem; suffix: string }[];
  stems: Map<string, SyllabusItem>;
  grammar: Map<string, SyllabusItem>;
};
const indexes = new WeakMap<Syllabus, Index>();
function indexOf(syllabus: Syllabus): Index {
  const made = indexes.get(syllabus);
  if (made) return made;
  const words = syllabus.items.filter((x) => x.kind === "word");
  const forms: Index["forms"] = [];
  const byKey: Index["byKey"] = new Map();
  const byForm: Index["byForm"] = new Map();
  const byLabel: Index["byLabel"] = new Map();
  const add = (map: Map<string, SyllabusItem[]>, key: string, item: SyllabusItem) => {
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  };
  for (const w of words) {
    if (w.label.length >= 2 && !w.label.startsWith("〜")) forms.push([w.label, w]);
    if (w.reading && w.reading.length >= 3 && w.reading !== w.label) forms.push([w.reading, w]);
    // By the linked entry (lemma|reading), then by spelling and reading, then by spelling alone.
    if (w.vocab) byKey.set(`${w.vocab.lemma}|${w.vocab.reading}`, w);
    if (w.reading) byKey.set(`${w.label}|${w.reading}`, w);
    for (const f of new Set([w.label, w.vocab?.lemma, w.reading].filter(Boolean) as string[])) add(byForm, f, w);
    add(byLabel, w.label.replace(/^〜/, ""), w);
  }
  forms.sort((a, b) => b[0].length - a[0].length);
  const index: Index = {
    words,
    exceptions: new Set(syllabus.exceptions.flatMap((e) => [e, toHiragana(e)])),
    forms,
    byKey,
    byForm,
    byLabel,
    suffixes: words.filter((x) => x.label.startsWith("〜")).map((item) => ({ item, suffix: item.label.slice(1) })),
    stems: verbStems(words),
    grammar: new Map(syllabus.items.filter((x) => x.kind === "grammar").map((g) => [g.code, g])),
  };
  indexes.set(syllabus, index);
  return index;
}

const PARTICLE_POS1 = new Set(["係助詞", "格助詞", "副助詞", "並立助詞"]);
function wordSpans(text: string, { forms }: Index, tokens: Token[]): Span[] {
  // A written word counts only where it starts with one of the tokenizer's pieces (not the こう of 行こう, the もう
  // of 休もう; it may end inside one, as あかちゃん cut into あ・かち・ゃん…), does not start with a particle cut off on
  // its own after a word (not the もし of 何もしません), and is not a verb in its negative (not the 以内 of 何もいない).
  const tokOffsets = offsets(text, tokens.map((t) => t.surface));
  const starts = new Map(tokOffsets.map(([a], k) => [a, k]));
  const fits = (at: number, end: number) => {
    const first = starts.get(at);
    const last = tokOffsets.findIndex(([a, b]) => a < end && end <= b);
    if (first === undefined || last < 0) return false;
    // (一杯 cut as a number and its counter is one cup, 〜杯; "full" is written いっぱい)
    if (last > first && tokens[first].surface === "一" && tokens[last].surface === "杯") return false;
    // (a particle after a word; なまえ at the start is cut な・まえ, ちゃわん ちゃ・わん, and those are no particles)
    if (last > first && PARTICLE_POS1.has(tokens[first].pos1) && first > 0 && !["助詞", "記号"].includes(tokens[first - 1].pos)) return false;
    for (let k = first + 1; k <= last; k++) if (tokens[k].pos === "助動詞" && base(tokens[k]) === "ない" && tokens[k - 1].pos === "動詞") return false;
    return true;
  };
  const taken = new Array<boolean>(text.length).fill(false);
  const spans: Span[] = [];
  const letters = new Set(text.split(""));
  for (const [form, item] of forms) {
    if (!letters.has(form[0])) continue;
    for (let at = text.indexOf(form); at >= 0; at = text.indexOf(form, at + 1)) {
      const next = taken.indexOf(true, at);
      if ((next >= 0 && next < at + form.length) || !fits(at, at + form.length)) continue;
      taken.fill(true, at, at + form.length);
      spans.push({ start: at, end: at + form.length, item });
    }
  }
  return spans;
}

/** Start and end of each piece in the text (pieces in order, as the tokenizer returned them). */
function offsets(text: string, pieces: string[]): [number, number][] {
  let cursor = 0;
  return pieces.map((p) => {
    const at = text.indexOf(p, cursor);
    const start = at < 0 ? cursor : at;
    cursor = start + p.length;
    return [start, cursor];
  });
}

type WordHit = { text: string; form: string; key: string; item: SyllabusItem | undefined };

/**
 * The syllabus word behind each word of the text (undefined when the syllabus does not have it), skipping the
 * rank's exceptions. seq: the place the text is for; a word the tokenizer resolves to something taught later is
 * looked up again as written (see wordSpans). A cut inside a longer written syllabus word always takes that word.
 */
function resolveWords(text: string, tokens: Token[], analysis: Analysis, syllabus: Syllabus, seq: number, spans: Span[]): WordHit[] {
  const { words, exceptions, byKey, byForm, suffixes, stems, grammar } = indexOf(syllabus);
  const within = (start: number, end: number) => spans.find((sp) => sp.start <= start && end <= sp.end);
  const earliest = (items: SyllabusItem[]) => items.reduce((a, b) => (b.seq < a.seq ? b : a));
  const byWordKey = new Map(analysis.words.map((w) => [w.key, w]));
  const segOffsets = offsets(text, analysis.segments.map((x) => x.text));
  const tokOffsets = offsets(text, tokens.map((t) => t.surface));
  const hasGrammar = (code: string) => grammar.has(code);
  // A syllabus word for a piece on its own: by its forms, or a verb by its stem (届けに行く, お帰りになる).
  const lookup = (forms: (string | undefined)[]) => {
    const items = forms.map((f) => (f ? byForm.get(f) : undefined)).find(Boolean);
    return items ? earliest(items) : undefined;
  };
  const out: WordHit[] = [];
  /** A word the dictionary has but the syllabus does not, judged by its parts: している (する, いる), どうか (どう),
   * 木の下 (木, 下), 書き方 (書く), お待ち (待つ). Parts it does not know are left to the grammar or reported whole. */
  const parts = (piece: string, start: number, end: number): WordHit[] | null => {
    const inside = tokens.flatMap((t, k) => (tokOffsets[k][0] >= start && tokOffsets[k][1] <= end ? [t] : []));
    if (inside.length > 1) {
      const hits: WordHit[] = [];
      for (const t of inside) {
        if (!["名詞", "動詞", "形容詞", "副詞", "連体詞", "感動詞"].includes(t.pos)) continue;
        const b = base(t);
        const item = lookup([b, t.surface, toHiragana(b), SAME_WORD.get(b), plainOfPotential(b) ?? undefined]);
        if (item) hits.push({ text: t.surface, form: b, key: `${item.label}|${item.reading ?? ""}`, item });
        else if (!["非自立", "接尾", "数"].includes(t.pos1)) return null;
      }
      return hits.length ? hits : null;
    }
    const one = (head: string) => lookup([head]) ?? stems.get(head);
    const hit = (text: string, item: SyllabusItem | undefined): WordHit[] | null => (item ? [{ text, form: item.label, key: `${item.label}|${item.reading ?? ""}`, item }] : null);
    // 書き方, 使い方: a verb's stem + 方 (G153), where the rank teaches it (in N5 書き方 is a word outside the syllabus)
    if (piece.length >= 3 && piece.endsWith("方")) return hasGrammar("G153") ? hit(piece, stems.get(piece.slice(0, -1))) : null;
    // お帰り, お待ち: お + a verb's stem (G165, G166)
    if (piece.length >= 2 && piece.startsWith("お")) return hasGrammar("G165") || hasGrammar("G166") ? hit(piece, stems.get(piece.slice(1))) : null;
    // 木の葉, 木の下: two nouns
    const no = piece.indexOf("の");
    if (no > 0 && no < piece.length - 1) {
      const [a, b] = [one(piece.slice(0, no)), one(piece.slice(no + 1))];
      if (a && b) return [...hit(piece.slice(0, no), a)!, ...hit(piece.slice(no + 1), b)!];
    }
    // 届けに行く: a verb's stem before に (G46), which the tokenizer reads as a noun
    if (text.slice(end, end + 1) === "に") return hit(piece, stems.get(piece));
    return null;
  };
  analysis.segments.forEach((sg, i) => {
    const w = sg.word ? byWordKey.get(sg.word) : undefined;
    if (!w) return;
    if (exceptions.has(w.form) || exceptions.has(w.lemma) || exceptions.has(toHiragana(w.form)) || exceptions.has(sg.text)) return;
    const [start, end] = segOffsets[i];
    const span = within(start, end);
    const forms = [w.form, w.lemma, toHiragana(w.form), w.reading, SAME_WORD.get(w.lemma)].map((f) => (f ? byForm.get(f) : undefined)).find(Boolean);
    let found: SyllabusItem | undefined =
      span && span.end - span.start > end - start
        ? span.item
        : (byKey.get(w.key) ?? byKey.get(`${w.lemma}|${w.reading}`) ?? (forms ? earliest(forms) : undefined));
    // The words as written win over the tokenizer's cut (set phrases, words in kana).
    if ((!found || found.seq > seq) && span) found = span.item;
    // ... and a syllabus word written exactly as the piece wins over another reading of it (休み, the day off, not
    // 休む's stem in 金曜日も休みですか).
    // Not for a verb stem before ます／たい (十二時から一時まで休みます is 休む).
    const verbStem = w.lemma !== sg.text && /^(ま[すせしょ]|た[いくかけ])/.test(analysis.segments[i + 1]?.text ?? "");
    if (span && span.start === start && span.end === end && sg.text === span.item.label && found?.label !== sg.text && !verbStem) found = span.item;
    // A dictionary word over a verb and its ending, written otherwise than the syllabus word: the verb, not the word
    // (いただきました is いただく, not いただきます; 何もいない is いる, not 以内).
    // (only ない and ます: みず and ふね in kana are cut み・ず, ふ・ね, and stay 水 and 船)
    const inflected = tokens.some((t, k) => tokOffsets[k][0] > start && tokOffsets[k][1] <= end && t.pos === "助動詞" && ["ない", "ます"].includes(base(t)) && tokens[k - 1].pos === "動詞");
    if (inflected && found && sg.text !== found.label && !(span && found === span.item)) {
      const split = parts(sg.text, start, end);
      if (split) {
        out.push(...split);
        return;
      }
    }
    // お祭りを開く: the reading the verb has with を
    const withWo = READING_WITH_WO.get(found?.label ?? "");
    if (withWo && objectBefore(tokens, tokOffsets.findIndex(([a]) => a === start))) found = words.find((x) => x.label === found!.label && x.reading === withWo) ?? found;
    // A word the syllabus has as two parts: a word and a suffix (日本人 = 日本 + 〜人, 英語 is its own word).
    if (!found) {
      const split = suffixes.map((x) => ({ x, head: w.form.endsWith(x.suffix) ? w.form.slice(0, -x.suffix.length) : "" })).find(({ head }) => head && byForm.get(head));
      if (split) {
        out.push({ text: split.head, form: split.head, key: `${split.head}|`, item: earliest(byForm.get(split.head)!) });
        out.push({ text: split.x.suffix, form: split.x.suffix, key: `${split.x.item.label}|`, item: split.x.item });
        return;
      }
    }
    if (!found) {
      const split = parts(sg.text, start, end);
      if (split) {
        out.push(...split);
        return;
      }
    }
    out.push({ text: sg.text, form: w.form, key: w.key, item: found });
  });
  return out;
}

/** A を before the verb at `at`, in the same clause (会議を明日開きます): back to a comma, a full stop or another verb. */
function objectBefore(tokens: Token[], at: number): boolean {
  for (let k = at - 1; k >= 0; k--) {
    const t = tokens[k];
    if (t.pos === "記号" || (t.pos === "動詞" && t.pos1 === "自立")) return false;
    if (t.pos === "助詞" && t.surface === "を") return true;
  }
  return false;
}

const I_ROW: Record<string, string> = { う: "い", く: "き", ぐ: "ぎ", す: "し", つ: "ち", ぬ: "に", ぶ: "び", む: "み", る: "り" };
/** The syllabus's verbs by their stem (the ます form without ます): 書く → 書き, 食べる → 食べ, 届ける → 届け. A word that
 * only looks like a verb gets a stem too; it is used only for pieces the syllabus has no word for. */
function verbStems(words: SyllabusItem[]): Map<string, SyllabusItem> {
  const out = new Map<string, SyllabusItem>();
  const put = (stem: string, w: SyllabusItem) => {
    const was = out.get(stem);
    if (stem && (!was || w.seq < was.seq)) out.set(stem, w);
  };
  for (const w of words) {
    const m = w.label.match(/^(.+)([うくぐすつぬぶむる])$/);
    if (!m || w.label.startsWith("〜")) continue;
    put(m[1] + I_ROW[m[2]], w);
    if (m[2] === "る") put(m[1], w); // ichidan
  }
  return out;
}

const SKIPPED_POS1 = new Set(["非自立", "接尾", "数", "固有名詞"]);
const PARTICLE_WORDS = new Set(["など", "ぐらい", "くらい", "けれど", "けれども", "ほど"]);
/**
 * Syllabus words the word analysis leaves out: numbers (三, 百), counters and suffixes (〜時, 円, 〜人) and nouns
 * that lean on the word before (誰の物). Only those the syllabus has; outside the words the analysis found.
 */
function skippedWords(text: string, tokens: Token[], analysis: Analysis, syllabus: Syllabus, spans: Span[]): WordHit[] {
  const { byLabel } = indexOf(syllabus);
  const segOffsets = offsets(text, analysis.segments.map((x) => x.text));
  // (written syllabus words count as covered only when the analysis found a word there: 日本, a proper noun, has none)
  const found = analysis.segments.flatMap((sg, i) => (sg.word ? [segOffsets[i]] : []));
  const covered = found.concat(spans.filter((sp) => found.some(([a, b]) => a < sp.end && sp.start < b)).map((sp) => [sp.start, sp.end] as [number, number]));
  const tokOffsets = offsets(text, tokens.map((t) => t.surface));
  const out: WordHit[] = [];
  // Dates and ages the syllabus has as words (七日, 二十日, 二十歳): numbers + 日 or 歳, which the tokenizer cuts
  // into pieces. 一日 is ついたち after a month (六月一日), いちにち on its own.
  const joined = new Set<number>();
  tokens.forEach((t, i) => {
    if (joined.has(i) || t.pos !== "名詞" || t.pos1 !== "数" || tokens[i - 1]?.pos1 === "数") return;
    let j = i;
    while (tokens[j + 1]?.pos === "名詞" && tokens[j + 1].pos1 === "数") j++;
    const tail = tokens[j + 1];
    if (!tail || tail.pos1 !== "接尾" || !["日", "歳"].includes(tail.surface)) return;
    const label = tokens.slice(i, j + 2).map((x) => x.surface).join("");
    const items = (byLabel.get(label) ?? []).filter((x) => x.label === label);
    if (!items.length) return;
    const afterMonth = !!tokens[i - 1]?.surface.endsWith("月");
    const item = items.find((x) => x.reading === (afterMonth ? "ついたち" : "いちにち")) ?? items[0];
    for (let k = i; k <= j + 1; k++) joined.add(k);
    out.push({ text: label, form: label, key: `${item.label}|${item.reading}`, item });
  });
  // Written syllabus words over numbers and suffixes the analysis left out (二階建て, 一度).
  for (const sp of spans) {
    const k = tokOffsets.findIndex(([a]) => a === sp.start);
    const last = tokOffsets.findIndex(([, b]) => b === sp.end);
    // (not the 十分 of 三十分: a number goes on before it)
    if (k < 0 || last <= k || tokens[k - 1]?.pos1 === "数" || covered.some(([a, b]) => a < sp.end && sp.start < b)) continue;
    const pieces = tokens.slice(k, last + 1);
    if (pieces.some((_, j) => joined.has(k + j))) continue;
    if (!pieces.every((t) => t.pos === "名詞" && SKIPPED_POS1.has(t.pos1))) continue;
    for (let j = k; j <= last; j++) joined.add(j);
    out.push({ text: sp.item.label, form: sp.item.label, key: `${sp.item.label}|${sp.item.reading}`, item: sp.item });
  }
  tokens.forEach((t, i) => {
    if (joined.has(i)) return;
    // particles the syllabus teaches as words (パンや果物など, 三十分ぐらい)
    if (t.pos === "助詞" && PARTICLE_WORDS.has(t.surface)) {
      const item = byLabel.get(t.surface)?.[0];
      if (item) out.push({ text: t.surface, form: t.surface, key: `${item.label}|${item.reading}`, item });
      return;
    }
    if (t.pos !== "名詞" || !SKIPPED_POS1.has(t.pos1)) return;
    const [start, end] = tokOffsets[i];
    if (covered.some(([a, b]) => a <= start && end <= b)) return;
    // 三時半: the tokenizer joins 時半 into one piece; it is 〜時 and 半
    if (t.surface === "時半" && byLabel.get("時") && byLabel.get("半")) {
      for (const l of ["時", "半"]) {
        const item = byLabel.get(l)![0];
        out.push({ text: l, form: l, key: `${item.label}|${item.reading}`, item });
      }
      return;
    }
    const items = byLabel.get(t.surface) ?? byLabel.get(t.base) ?? [];
    if (!items.length) return;
    const reading = toHiragana(t.reading);
    const item = items.find((x) => x.reading === reading) ?? items[0];
    out.push({ text: t.surface, form: t.surface, key: `${item.label}|${item.reading}`, item });
  });
  return out;
}

/** Grammar hits outside set phrases (ありがとうございます is a word, not 〜ます). */
function grammarHits(text: string, tokens: Token[], spans: Span[], analysis: Analysis): GrammarHit[] {
  const tokOffsets = offsets(text, tokens.map((t) => t.surface));
  // The godan potential (泳げる, G111): a verb the dictionary does not have, but whose plain verb it has (泳ぐ). The
  // tokenizer files it as a verb of its own, so only the word analysis tells it from 開ける (a verb, not 開く's potential).
  // Each verb at its place: its own dictionary form against the word the analysis took for that piece of text
  // (泳ぎました・泳げません share the word 泳ぐ).
  const byKey = new Map(analysis.words.map((w) => [w.key, w]));
  const segOffsets = offsets(text, analysis.segments.map((x) => x.text));
  const wordAt = (start: number) => {
    const k = segOffsets.findIndex(([a, b]) => a <= start && start < b);
    const sg = analysis.segments[k];
    return sg?.word ? byKey.get(sg.word) : undefined;
  };
  const potentials: GrammarHit[] = tokens.flatMap((t, i) => {
    if (t.pos !== "動詞" || t.pos1 !== "自立") return [];
    const plain = plainOfPotential(base(t));
    const w = plain ? wordAt(tokOffsets[i][0]) : undefined;
    return w && w.lemma === plain && w.lemma !== base(t) ? [{ codes: ["G111"], at: t.surface, index: i, length: 1 }] : [];
  });
  return [...detectGrammar(tokens), ...detectN4Grammar(tokens), ...potentials].filter((h) => {
    const last = Math.min(tokens.length - 1, h.index + h.length - 1);
    const [start, end] = [tokOffsets[h.index][0], tokOffsets[last][1]];
    // only a form buried inside a longer written word (the ませ of いらっしゃいませ), not the word itself (高い)
    return !spans.some((sp) => sp.start <= start && end <= sp.end && sp.end - sp.start > end - start);
  });
}

/** Verbs in pairs, intransitive and transitive (N4, G128): 壊れる／壊す. */
const TRANSITIVE_PAIRS: [string, string][] = [
  ["開く", "開ける"], ["閉まる", "閉める"], ["付く", "付ける"], ["消える", "消す"], ["壊れる", "壊す"], ["始まる", "始める"],
  ["止まる", "止める"], ["落ちる", "落とす"], ["折れる", "折る"], ["割れる", "割る"], ["決まる", "決める"], ["変わる", "変える"],
  ["集まる", "集める"], ["並ぶ", "並べる"], ["直る", "直す"], ["残る", "残す"], ["届く", "届ける"], ["続く", "続ける"],
  ["見つかる", "見つける"], ["倒れる", "倒す"], ["汚れる", "汚す"], ["動く", "動かす"], ["上がる", "上げる"], ["下がる", "下げる"],
  ["建つ", "建てる"], ["育つ", "育てる"], ["焼ける", "焼く"], ["沸く", "沸かす"], ["乾く", "乾かす"], ["冷える", "冷やす"],
  ["増える", "増やす"], ["減る", "減らす"], ["治る", "治す"], ["戻る", "戻す"], ["起きる", "起こす"], ["入る", "入れる"],
  ["出る", "出す"], ["回る", "回す"], ["移る", "移す"], ["通る", "通す"], ["掛かる", "掛ける"], ["かかる", "かける"],
];
const INTRANSITIVE = new Set(TRANSITIVE_PAIRS.map(([a]) => a));
/** 〜ている for a state (G129, judged by hand): an intransitive verb of the pairs in て + いる (電気が付いている). For
 * tagging only, like LEXICAL_GRAMMAR: the same form is 〜ている for doing (N5). */
function resultState(tokens: Token[], labels: Set<string>): string[] {
  const found = tokens.some((t, i) => t.pos === "動詞" && INTRANSITIVE.has(base(t)) && labels.has(base(t)) && /^[てで]$/.test(tokens[i + 1]?.surface ?? "") && base(tokens[i + 2]) === "いる");
  return found ? ["G129"] : [];
}

/**
 * Grammar points that are really words (これ／それ, いくら, 好きです …): a text has them when it has one of these
 * words. Only for tagging and coverage; the check itself already judges the words.
 */
export const LEXICAL_GRAMMAR: Record<string, string[]> = {
  G04: ["はい", "いいえ", "ええ"],
  G07: ["これ", "それ", "あれ", "どれ"],
  G08: ["この", "その", "あの", "どの"],
  G09: ["ここ", "そこ", "あそこ", "どこ"],
  G10: ["何", "誰"],
  G11: ["いくら", "円"],
  G12: ["ください"],
  // (〜人:にん is the counter 三人; 〜人 read じん, 日本人, is a nationality, not counting)
  G13: ["一つ", "二つ", "三つ", "四つ", "五つ", "六つ", "七つ", "八つ", "九つ", "〜個", "〜枚", "〜本", "〜杯", "〜人:にん"],
  G14: ["〜時", "〜分", "半"],
  G30: ["上", "下", "中", "前", "後ろ", "隣", "横", "近く", "そば"],
  G36: ["好き", "嫌い", "大好き"],
  G37: ["上手", "下手"],
  G38: ["わかる"],
  G39: ["とても", "あまり"],
  G67: ["もう", "まだ"],
  G47: ["欲しい"],
  G61: ["できる"],
  G69: ["いちばん"],
  G78: ["いつ", "どうして", "どう", "なぜ"],
  // N4: transitive and intransitive pairs (G128), judged by hand: a sentence with one of the pair's verbs
  G128: TRANSITIVE_PAIRS.flat(),
};

/** What a text contains from the syllabus: word codes (in order, repeats kept) and grammar hits (alternatives). */
export function tagText(
  text: string,
  tokens: Token[],
  analysis: Analysis,
  syllabus: Syllabus,
): { words: string[]; grammar: string[][]; surfaces: [string, string][] } {
  const spans = wordSpans(text, indexOf(syllabus), tokens);
  const { grammar: codes } = indexOf(syllabus);
  const all = [...resolveWords(text, tokens, analysis, syllabus, Number.MAX_SAFE_INTEGER, spans), ...skippedWords(text, tokens, analysis, syllabus, spans)];
  // The こと of ことにする and the like is the grammar's, not the word (so the sentence does not wait for the word)
  let koto = kotoOfGrammar(tokens, grammarHits(text, tokens, spans, analysis), KOTO_GRAMMAR, (c) => codes.has(c));
  const hits = all.filter((h) => !(h.item?.label === "こと" && koto > 0 && koto-- > 0));
  const found = hits.flatMap((h) => (h.item ? [h.item] : []));
  // How each word is written here (買います for 買う), so readers can tap the word in any form.
  const surfaces = hits.flatMap((h) => (h.item && h.text ? [[h.text, h.item.code] as [string, string]] : []));
  const labels = new Set(found.flatMap((w) => [w.label, `${w.label}:${w.reading}`]));
  const lexical = Object.entries(LEXICAL_GRAMMAR)
    .filter(([code, ws]) => codes.has(code) && ws.some((w) => labels.has(w)))
    .map(([code]) => [code]);
  return {
    words: found.map((w) => w.code),
    surfaces,
    grammar: [
      ...grammarHits(text, tokens, spans, analysis)
        .map((h) => h.codes.filter((c) => codes.has(c)))
        .filter((c) => c.length > 0),
      ...lexical,
      ...resultState(tokens, labels).filter((c) => codes.has(c)).map((c) => [c]),
    ],
  };
}

export function checkSyllabus(text: string, tokens: Token[], analysis: Analysis, syllabus: Syllabus, seq: number): Problem[] {
  const problems = new Map<string, Problem>();
  const add = (key: string, p: Omit<Problem, "count">) => {
    const old = problems.get(key);
    if (old) old.count++;
    else problems.set(key, { ...p, count: 1 });
  };
  const spans = wordSpans(text, indexOf(syllabus), tokens);
  const earliest = (items: SyllabusItem[]) => items.reduce((a, b) => (b.seq < a.seq ? b : a));
  const { grammar } = indexOf(syllabus);
  const hits = grammarHits(text, tokens, spans, analysis);
  // (judged as that grammar: taught or not, the grammar check below says; a こと of its own is still a word)
  let kotoGrammar = kotoOfGrammar(tokens, hits, KOTO_CHECKED, (c) => grammar.has(c));
  for (const h of [...resolveWords(text, tokens, analysis, syllabus, seq, spans), ...skippedWords(text, tokens, analysis, syllabus, spans)]) {
    if (!h.item && QUESTION_COMPOUNDS.has(h.form)) continue; // grammar G79/G80, judged below
    if (kotoGrammar > 0 && h.item?.label === "こと") {
      kotoGrammar--; // ことにする etc., taught as grammar
      continue;
    }
    if (!h.item) add(`w:${h.key}`, { kind: "word", text: h.form, why: "outside" });
    else if (h.item.seq > seq) add(`w:${h.item.code}`, { kind: "word", text: h.text, why: "later", code: h.item.code, label: h.item.label, place: h.item.place });
  }

  // Grammar: each hit needs one of its codes taught by this place.
  for (const h of hits) {
    const known = h.codes.map((c) => grammar.get(c)).filter(Boolean) as SyllabusItem[];
    if (known.length === 0 || known.some((g) => g.seq <= seq)) continue;
    const g = earliest(known);
    add(`g:${g.code}`, { kind: "grammar", text: h.at, why: "later", code: g.code, label: g.label, place: g.place });
  }

  // Kana: only while some kana are still to come (Kappa's Pond).
  const kana = syllabus.items.filter((x) => x.kind === "kana");
  if (kana.some((k) => k.seq > seq)) {
    const char = new Map(kana.filter((k) => !k.rule).map((k) => [k.label, k]));
    const rule = new Map(kana.filter((k) => k.rule).map((k) => [`${k.script}:${k.label}`, k]));
    for (const ch of text) {
      const need = kanaNeeds(ch);
      if (!need) continue;
      const items = [
        ...need.chars.map((c) => char.get(c)),
        ...need.rules.map((r) => rule.get(`${need.script}:${r}`) ?? (r === "ー" ? rule.get("katakana:ー") : undefined)),
      ].filter(Boolean) as SyllabusItem[];
      const late = items.filter((k) => k.seq > seq);
      if (late.length) {
        const k = late.reduce((a, b) => (b.seq > a.seq ? b : a));
        add(`k:${ch}`, { kind: "kana", text: ch, why: "later", code: k.code, label: items.map((x) => x.label).join("＋"), place: k.place });
      }
    }
  }
  return [...problems.values()];
}
