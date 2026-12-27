/**
 * Finding words for a dictionary search: the dictionary forms a typed form may come from (食べます → 食べる), and
 * which of the words found stand first (lib/server/dictionary.ts reads them).
 */
import { type GlossEntry, verbGroup } from "./glossary";

const hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

const I_TO_U: Record<string, string> = { い: "う", き: "く", ぎ: "ぐ", し: "す", ち: "つ", に: "ぬ", び: "ぶ", み: "む", り: "る" };
const A_TO_U: Record<string, string> = { わ: "う", か: "く", が: "ぐ", さ: "す", た: "つ", な: "ぬ", ば: "ぶ", ま: "む", ら: "る" };
// The て- and た-forms of う-verbs, by the two letters they end in.
const TE_TO_U: Record<string, string[]> = { っ: ["う", "つ", "る"], ん: ["む", "ぶ", "ぬ"], い: ["く"], し: ["す"] };
/** A る-verb's stem ends in the い- or え-row, or in a kanji (見ます, 寝ます). */
const RU_STEM = /[いきぎしじちにひびみりえけげせぜてでねへべめれ一-鿿々]$/;

/** What stands after an adjective or a noun (高いです, 花じゃないです), and what follows a て-form (食べています,
 * 着いていません, 食べてください). */
const IS = /(?:(?:じゃ|では)(?:ない|なかった|ありません(?:でした)?)(?:です)?|でした|です)$/;
const AFTER_TE = /(?<=[てで])(?:いま(?:す|した|せん)|いる|いた|いない|いなかった|ください|下さい)$/;

const POLITE = /(?:ませんでした|ましょう|ました|ません|ます|たくない|たかった|たい)$/;
const PLAIN_NOT = /(?:なかった|なくて|ない)$/;
const ADJECTIVE = /(?:くなかった|くない|かった|くて)$/;

/** A dictionary form a typed form may come from, and the group a verb must be of to make that form (します is of しる
 * only if しる were a る-verb, and 知る is not); no group: any word. */
export type Form = { form: string; group?: "ru" | "u" };

/** The dictionary forms a typed form may come from, itself left out. They are guesses (きます: きる, くる, …), to be
 * looked up as whole words only. */
export function dictionaryForms(typed: string): Form[] {
  const out: Form[] = [];
  const add = (form: string, group?: Form["group"]) => {
    if (form && form !== typed && !out.some((f) => f.form === form && f.group === group)) out.push(group ? { form, group } : { form });
  };
  const bare = typed.replace(IS, "");
  add(bare);
  const s = bare.replace(AFTER_TE, "");

  const verb = (stem: string, rows: Record<string, string>) => {
    const last = stem.slice(-1);
    if (rows[last] && stem.length > 1) add(stem.slice(0, -1) + rows[last], "u");
    if (RU_STEM.test(stem)) add(`${stem}る`, "ru");
  };
  const irregular = (stem: string, does: string, comes: string) => {
    if (stem.endsWith(does)) add(`${stem.slice(0, -does.length)}する`);
    if (stem === comes) add("くる");
    if (stem.endsWith("来")) add(`${stem}る`);
  };

  const polite = s.match(POLITE);
  if (polite) {
    const stem = s.slice(0, polite.index);
    irregular(stem, "し", "き");
    verb(stem, I_TO_U);
    // (くださいます, いらっしゃいます: the い stands for る)
    if (/(?:くださ|下さ|いらっしゃ|おっしゃ|なさ|ござ)い$/.test(stem)) add(`${stem.slice(0, -1)}る`, "u");
  }
  const not = s.match(PLAIN_NOT);
  if (not) {
    const stem = s.slice(0, not.index);
    irregular(stem, "し", "こ");
    verb(stem, A_TO_U);
    if (stem.endsWith("く")) add(`${stem.slice(0, -1)}い`);
  }
  const te = s.match(/[てたでだ]$/);
  if (te) {
    const stem = s.slice(0, -1);
    const last = stem.slice(-1);
    const voiced = /[でだ]/.test(te[0]);
    if (stem.length > 1) {
      if (voiced && last === "い") add(`${stem.slice(0, -1)}ぐ`, "u");
      else if (voiced === (last === "ん")) for (const u of TE_TO_U[last] ?? []) add(stem.slice(0, -1) + u, "u");
    }
    if (/^(?:行っ|いっ)$/.test(stem)) add(`${stem[0]}く`, "u");
    if (!voiced) {
      irregular(stem, "し", "き");
      if (RU_STEM.test(stem)) add(`${stem}る`, "ru");
    }
  }
  const adjective = s.match(ADJECTIVE);
  if (adjective) {
    const base = s.slice(0, adjective.index);
    if (base) add(`${base}い`);
    if (base === "よ") add("いい");
    // (少なかった is of 少ない, not of a word with くない)
    if (adjective[0] === "くなかった") add(s.replace(/かった$/, "い"));
  }
  return out;
}

const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The things a meaning says, each bare: "to eat; to have (a meal)" → eat, have. */
const glosses = (meaning: string) =>
  meaning
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split(/[;,/]/)
    .map((g) => g.trim().replace(/^(?:to be|to|an?|the) /, "").trim());

/** What is looked for: how it may be written, the dictionary forms it may come from, and the English when it can be English. */
export type Search = { written: string[]; from: Form[]; english: string | null };

/**
 * How well a word fits a search (0 the best, null not at all): the word itself, the word a typed form comes from
 * (a word of another kind that only sounds like it, 知る for します, a little after it),
 * a word that means just that (eat → 食べる), a word that starts so, one whose meaning has the word in it, one whose
 * meaning has a word that starts so, and last the letters in the middle of another word (eat in "seat").
 */
export function fit(x: Search, w: Pick<GlossEntry, "label" | "reading" | "meaning" | "pos" | "group">): number | null {
  const reading = hira(w.reading);
  const is = (f: string) => f === w.label || f === w.reading || f === reading;
  if (x.written.some(is)) return 0;
  const from = x.from.filter((f) => is(f.form));
  if (from.length) return from.some((f) => !f.group || (!w.pos && !w.group) || verbGroup(w) === f.group) ? 1 : 1.5;
  const meaning = w.meaning.toLowerCase();
  const english = x.english?.toLowerCase().replace(/^to (?=.)/, "") ?? null;
  if (english && glosses(meaning).includes(english)) return 2;
  if (x.written.some((f) => w.label.startsWith(f) || w.reading.startsWith(f) || reading.startsWith(f))) return 3;
  if (!english) return null;
  if (new RegExp(`(^|[^a-z])${literal(english)}([^a-z]|$)`).test(meaning)) return 4;
  if (new RegExp(`(^|[^a-z])${literal(english)}`).test(meaning)) return 5;
  return meaning.includes(english) ? IN_THE_MIDDLE : null;
}
/** Only the letters are there: shown when nothing fits better. */
const IN_THE_MIDDLE = 6;

/** The words found, the best first, as compared by how well they fit (`fit`) and then by `then`. Once a word means just
 * what was typed, it was typed in English: a meaning with the word in it (tea: green tea) then stands before a word
 * that only starts with those sounds (てあ: 手当て). */
export function bestFirst<T extends { fit: number }>(found: readonly T[], then: (a: T, b: T) => number): T[] {
  const inEnglish = found.some((x) => x.fit === 2);
  const at = (x: T) => (inEnglish && x.fit === 3 ? 4.5 : x.fit);
  const good = found.filter((x) => x.fit < IN_THE_MIDDLE);
  return [...(good.length ? good : found)].sort((a, b) => at(a) - at(b) || then(a, b));
}
