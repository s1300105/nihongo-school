/**
 * Kana a learner can read yet (docs/教材の構成.md, かなの教え方): kana they have not learned are not shown as
 * letters. A word with an unlearned kana — or a kanji word before all of hiragana is learned — is shown by its
 * reading in kana when that is readable, otherwise in romaji. Sound always plays the real text.
 */

const ROMAJI: Record<string, string> = {
  あ: "a", い: "i", う: "u", え: "e", お: "o", か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko", が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so", ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo", た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do", な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no", は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo", ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po", ま: "ma", み: "mi", む: "mu", め: "me", も: "mo",
  や: "ya", ゆ: "yu", よ: "yo", ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro", わ: "wa", を: "o", ん: "n", ゔ: "vu",
  ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o",
};
const YOON: Record<string, string> = { ゃ: "ya", ゅ: "yu", ょ: "yo" };

const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** Hepburn romaji of a kana word (hiragana or katakana). Particles は・へ・を alone read wa, e, o. */
/** Words whose は is read wa (an old particle inside a set phrase). */
const WORD_ROMAJI: Record<string, string> = { こんにちは: "konnichiwa", こんばんは: "konbanwa" };

export function romajiOf(kana: string, particle = false): string {
  if (particle && (kana === "は" || kana === "へ" || kana === "を")) return { は: "wa", へ: "e", を: "o" }[kana]!;
  if (WORD_ROMAJI[kana]) return WORD_ROMAJI[kana];
  const h = toHira(kana);
  let out = "";
  for (let i = 0; i < h.length; i++) {
    const c = h[i];
    const next = h[i + 1];
    if (c === "っ") {
      const r = ROMAJI[next] ?? "";
      out += r.startsWith("ch") ? "t" : (r[0] ?? "");
      continue;
    }
    if (c === "ー") {
      out += out.slice(-1);
      continue;
    }
    if (next && YOON[next] && ROMAJI[c]) {
      const base = ROMAJI[c];
      out += base === "shi" ? `sh${YOON[next].slice(1)}` : base === "chi" ? `ch${YOON[next].slice(1)}` : base === "ji" ? `j${YOON[next].slice(1)}` : `${base.slice(0, -1)}${YOON[next]}`;
      i++;
      continue;
    }
    if (c === "ん" && next && /[あいうえおやゆよ]/.test(next)) {
      out += "n'";
      continue;
    }
    out += ROMAJI[c] ?? c;
  }
  return out;
}

/** What the learner can read: plain kana, and the rules (゛, ゜, small ゃゅょ, small っ, long vowels) per script. */
export type KanaKnown = { chars: Set<string>; rules: Set<string> };

const DAKUTEN: Record<string, string> = { が: "か", ぎ: "き", ぐ: "く", げ: "け", ご: "こ", ざ: "さ", じ: "し", ず: "す", ぜ: "せ", ぞ: "そ", だ: "た", ぢ: "ち", づ: "つ", で: "て", ど: "と", ば: "は", び: "ひ", ぶ: "ふ", べ: "へ", ぼ: "ほ", ゔ: "う" };
const HANDAKUTEN: Record<string, string> = { ぱ: "は", ぴ: "ひ", ぷ: "ふ", ぺ: "へ", ぽ: "ほ" };
const isKata = (c: string) => /[ァ-ヺー]/.test(c);
const isHira = (c: string) => /[ぁ-ゖ]/.test(c);

/** The rules are kana items too: their labels as in the syllabus (゛, ゜, ゃゅょ, っ, ー・ああ / ャュョ, ッ, ー). */
export function knownFrom(labels: Iterable<{ label: string; script?: string; rule?: boolean }>): KanaKnown {
  const chars = new Set<string>();
  const rules = new Set<string>();
  for (const k of labels) {
    if (k.rule) rules.add(`${k.script === "katakana" ? "k" : "h"}:${k.label}`);
    else for (const c of k.label) chars.add(c);
  }
  return { chars, rules };
}

function readableChar(c: string, k: KanaKnown): boolean {
  const script = isKata(c) ? "k" : "h";
  const rule = (r: string) => k.rules.has(`${script}:${r}`) || [...k.rules].some((x) => x.startsWith(`${script}:`) && x.includes(r));
  if (c === "ー") return rule("ー");
  const h = toHira(c);
  if (h === "っ") return rule(script === "k" ? "ッ" : "っ");
  if ("ゃゅょ".includes(h)) return rule(script === "k" ? "ャ" : "ゃ");
  if ("ぁぃぅぇぉ".includes(h)) return rule("ティ") || rule("ァ");
  const own = (x: string) => k.chars.has(script === "k" ? String.fromCharCode(x.charCodeAt(0) + 0x60) : x);
  if (DAKUTEN[h]) return own(DAKUTEN[h]) && rule("゛");
  if (HANDAKUTEN[h]) return own(HANDAKUTEN[h]) && rule("゜");
  return own(h);
}

/** Whether a kana word can be read with what is known. */
export function canRead(kana: string, k: KanaKnown): boolean {
  return [...kana].every((c) => !(isHira(c) || isKata(c) || c === "ー") || readableChar(c, k));
}

/** Whether every hiragana (and every katakana) letter is known: then text is shown as written. */
export function allKnown(k: KanaKnown, script: "h" | "k"): boolean {
  const need = script === "h" ? "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん" : "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン";
  return [...need].every((c) => k.chars.has(c));
}

export type ScriptGate = {
  known: KanaKnown;
  readings: Map<string, [string, string][]>; // text → its tiles and their readings
  words: Map<string, string>; // a word as written → its reading
};

const PARTICLES = new Set(["は", "へ", "を"]);
const HAS_KANJI = /[一-鿿々]/;

/**
 * A text as the learner can see it. Written as is once both scripts are known (and the text has nothing unread);
 * otherwise each piece by its reading in kana when readable, else in romaji (pieces spaced when romaji shows).
 */
export function gateText(text: string, gate: ScriptGate | null | undefined): string {
  if (!gate) return text;
  const pieces = tilesOf(text, gate) ?? (gate.words.has(text) ? [[text, gate.words.get(text)!] as [string, string]] : [[text, text] as [string, string]]);
  return gatePieces(text, pieces, gate);
}

/** The lesson's readings of a text. What they leave out of it (more than a stop or a space) is cut from the text itself,
 * so that no words are lost and each stop stays by its own word. */
function tilesOf(text: string, gate: ScriptGate): [string, string][] | undefined {
  const tiles = gate.readings.get(text);
  if (!tiles) return undefined;
  const out: [string, string][] = [];
  let from = 0;
  for (const tile of tiles) {
    const i = text.indexOf(tile[0], from);
    if (i < 0) return tiles; // (not the text's own)
    out.push(...cut(text.slice(from, i), gate), tile);
    from = i + tile[0].length;
  }
  return [...out, ...cut(text.slice(from), gate)];
}

/** Splits a text the lesson has no readings for into the words it knows (longest first), the rest char by char. */
function cut(text: string, gate: ScriptGate): [string, string][] {
  const out: [string, string][] = [];
  let loose = "";
  const flush = () => {
    if (loose) out.push([loose, loose]);
    loose = "";
  };
  for (let i = 0; i < text.length; ) {
    let hit = 0;
    for (let n = Math.min(12, text.length - i); n > 0 && !hit; n--) if (gate.words.has(text.slice(i, i + n)) || PARTICLES.has(text.slice(i, i + n))) hit = n;
    if (!hit) {
      loose += text[i++];
      continue;
    }
    flush();
    const w = text.slice(i, i + hit);
    out.push([w, gate.words.get(w) ?? w]);
    i += hit;
  }
  flush();
  return out.filter(([s]) => !/^[。、？！?!\s]+$/.test(s));
}

/**
 * Like gateText, for Japanese inside an explanation (私はかっぱです in a grammar note): the lesson's readings when
 * it has the sentence, otherwise the text cut into words it knows.
 */
export function gateLoose(text: string, gate: ScriptGate | null | undefined): string {
  if (!gate) return text;
  if (gate.readings.has(text) || gate.words.has(text)) return gateText(text, gate);
  const withStop = `${text}。`;
  if (gate.readings.has(withStop)) return gateText(withStop, gate).replace(/[.。]$/, "");
  return gatePieces(text, cut(text, gate), gate);
}

/**
 * A text as the learner can see it, cut where a highlighted word stands (`at`, `mark` in the text): the same
 * spacing and romaji as gateText gives the whole text, so the word's edges keep their spaces and stops. The
 * highlight covers every piece the word touches. Null when the text has no readings (show it in parts then).
 */
export function gateMarked(text: string, at: number, mark: string, gate: ScriptGate): { before: string; mark: string; after: string } | null {
  const pieces = tilesOf(text, gate);
  if (!pieces) return null;
  const whole = gatePieces(text, pieces, gate);
  if (whole === text) return { before: text.slice(0, at), mark, after: text.slice(at + mark.length) };
  const shown = gateShown(pieces, gate);
  const gaps = gapsOf(text, pieces, shown.romaji);
  const end = whole.slice(joined(shown.parts, gaps, 0, pieces.length).length);
  let from = 0;
  const hit: boolean[] = [];
  for (const [surface] of pieces) {
    const i = text.indexOf(surface, from);
    if (i < 0) return null;
    hit.push(i < at + mark.length && i + surface.length > at);
    from = i + surface.length;
  }
  const first = hit.indexOf(true);
  const last = hit.lastIndexOf(true);
  if (first < 0) return null;
  const join = (a: number, b: number) => joined(shown.parts, gaps, a, b);
  const before = first ? join(0, first) + gaps[first - 1] : "";
  const after = last + 1 < pieces.length ? gaps[last] + join(last + 1, pieces.length) : "";
  return { before, mark: join(first, last + 1), after: after + end };
}

const STOPS: Record<string, string> = { "。": ".", "、": ",", "？": "?", "！": "!" };

/**
 * What stands between each piece and the next: the 。 or 、 the text has there, which the pieces leave out
 * (そうですか。きつねです。 → sou desu ka. kitsune desu.), and a space in romaji.
 */
function gapsOf(text: string, pieces: [string, string][], romaji: boolean): string[] {
  const space = romaji ? " " : "";
  let from = 0;
  let lost = false;
  const ends = pieces.map(([surface]) => {
    const i = lost ? -1 : text.indexOf(surface, from);
    lost = i < 0; // (pieces that are not the text's own: no telling where its stops go)
    if (lost) return null;
    from = i + surface.length;
    return { start: i, end: from };
  });
  return pieces.slice(1).map((_, i) => {
    const [a, b] = [ends[i], ends[i + 1]];
    const between = a && b ? text.slice(a.end, b.start).replace(/[^。、？！?!]/g, "") : "";
    return (romaji ? [...between].map((c) => STOPS[c] ?? c).join("") : between) + space;
  });
}

/** Pieces `a` to `b` with what stands between them. */
const joined = (parts: string[], gaps: string[], a: number, b: number) => parts.slice(a, b).map((p, i) => (i ? gaps[a + i - 1] : "") + p).join("");

function gateShown(pieces: [string, string][], gate: ScriptGate): { parts: string[]; romaji: boolean } {
  const h = allKnown(gate.known, "h");
  const fine = (surface: string) => (!HAS_KANJI.test(surface) || h) && canRead(surface.replace(HAS_KANJI, ""), gate.known) && (h || !HAS_KANJI.test(surface));
  let romaji = false;
  const parts = pieces.map(([surface, reading]) => {
    if (fine(surface) && (h || !HAS_KANJI.test(surface))) return surface;
    if (canRead(reading, gate.known)) return reading;
    romaji = true;
    // A tile of a word and its です (かっぱです) reads better apart: kappa desu.
    const m = reading.match(/^(.+?)(です|でした|じゃないです)$/);
    if (m) return `${romajiOf(m[1])} ${romajiOf(m[2])}`;
    return romajiOf(reading, PARTICLES.has(surface));
  });
  return { parts, romaji };
}

function gatePieces(text: string, pieces: [string, string][], gate: ScriptGate): string {
  const h = allKnown(gate.known, "h");
  const k = allKnown(gate.known, "k");
  if (h && k && pieces.every(([s]) => canRead(s, gate.known))) return text;
  const { parts: shown, romaji } = gateShown(pieces, gate);
  // Keep the sentence's end punctuation, which the pieces leave out.
  const end = /[。？！?!、]$/.test(text) && !pieces.some(([s]) => /[。？！?!]$/.test(s)) ? text.slice(-1) : "";
  return joined(shown, gapsOf(text, pieces, romaji), 0, pieces.length) + (romaji ? STOPS[end] ?? end : end);
}
