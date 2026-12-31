/**
 * The syllabus check without the database, for the content tools and tests: the syllabus from
 * content/syllabus/<rank>/syllabus.json (written by tools/syllabus/check_n5.py --write), words from
 * data/levels/vocab.csv, and kuromoji. Node only (reads files).
 */
import type { Explanation, GrammarDetail, KanjiReading, PlaceItem, WordNote } from "./content";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import kuromoji, { type IpadicFeatures, type Tokenizer } from "kuromoji";
import { placeCode } from "@/lib/lesson/code";
import { analyze, type Level, type Token, type VocabEntry } from "@/lib/levels/analyze";
import { HAS_KANJI, readingAt, rubyOf } from "@/lib/furigana";
import { plain, toTiles, toTileReadings } from "@/lib/lesson/tiles";
import { checkSyllabus, tagText, type Syllabus, type SyllabusItem } from "./check";
import type { PlaceFile, SyllabusPlace, Tagger } from "./content";
import { asWritten, inKanji, mend } from "./mend";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");

/** A small CSV reader (quoted fields, doubled quotes). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

export function loadVocab(): VocabEntry[] {
  return parseCsv(readFileSync(path.join(ROOT, "data/levels/vocab.csv"), "utf8")).map((r) => ({
    id: `${r.lemma}|${r.reading}`,
    lemma: r.lemma,
    reading: r.reading,
    variants: r.variants ? r.variants.split("|") : [],
    jlpt: r.jlpt ? Number(r.jlpt) : null,
    pos: r.pos || null,
    meaning_en: r.meaning_en || null,
    common: r.common === "1",
    frequency_rank: r.frequency_rank ? Number(r.frequency_rank) : null,
    usually_kana: r.usually_kana === "1",
    first_set_code: null,
  }));
}

export function loadPlaces(rank = "n5"): { places: SyllabusPlace[]; exceptions: string[] } {
  const file = JSON.parse(readFileSync(path.join(ROOT, "content/syllabus", rank, "syllabus.json"), "utf8"));
  return { places: file.places.map((p: Omit<SyllabusPlace, "rank">) => ({ rank, ...p })), exceptions: file.exceptions };
}

/** The syllabus as the check needs it, words linked to vocab entries by spelling and reading. */
export function toSyllabus(places: SyllabusPlace[], exceptions: string[], vocab: VocabEntry[]): Syllabus {
  const byReading = new Map<string, VocabEntry[]>();
  for (const v of vocab) byReading.set(v.reading, [...(byReading.get(v.reading) ?? []), v]);
  const items: SyllabusItem[] = [];
  for (const p of places) {
    for (const i of p.items) {
      const link =
        i.kind === "word"
          ? (byReading.get(i.reading ?? "") ?? []).find((v) => v.lemma === i.label) ?? (byReading.get(i.reading ?? "") ?? []).find((v) => v.variants.includes(i.label))
          : undefined;
      items.push({
        kind: i.kind,
        code: i.code,
        label: i.label,
        reading: i.reading ?? null,
        tier: i.tier ?? "use",
        seq: p.seq,
        place: placeCode(p.rank, p.town, p.number),
        vocab: link ? { lemma: link.lemma, reading: link.reading } : null,
        script: i.script as SyllabusItem["script"],
        rule: i.rule,
      });
    }
  }
  return { items, exceptions };
}

export async function tokenizer(): Promise<Tokenizer<IpadicFeatures>> {
  const dir = path.join(path.dirname(createRequire(import.meta.url).resolve("kuromoji/package.json")), "dict");
  return new Promise((ok, fail) => kuromoji.builder({ dicPath: dir }).build((e, t) => (e ? fail(e) : ok(t))));
}

/** A text cut into words, with what the dictionary cuts wrong put right (lib/syllabus/mend.ts). */
export function toTokens(tk: Tokenizer<IpadicFeatures>, text: string): Token[] {
  const cut = (s: string): Token[] => tk.tokenize(s).map((x) => ({ surface: x.surface_form, base: x.basic_form, reading: x.reading ?? "", pos: x.pos, pos1: x.pos_detail_1, cform: x.conjugated_form }));
  const kanji = inKanji(text);
  return mend((kanji.words.length ? asWritten(cut(kanji.text), kanji.words) : null) ?? cut(text));
}

/** The tiles of a text and how each is read: as the furigana reads it there (十歳 is じゅっさい, 八歳 はっさい), or by the
 * dictionary where the furigana does not know a word yet. */
export function tilesOf(text: string, tokens: Token[]): { tiles: string[]; readings: string[]; reading?: string } {
  const tiles = toTiles(tokens);
  const byDictionary = toTileReadings(tokens);
  if (rubyOf(text).some((p) => !p.ruby && HAS_KANJI.test(p.text))) return { tiles, readings: byDictionary };
  let from = 0;
  const readings = tiles.map((tile, i) => {
    const at = text.indexOf(tile, from);
    if (at < 0) return byDictionary[i]; // (a tile over a stop in the middle of a word)
    from = at + tile.length;
    return HAS_KANJI.test(tile) ? readingAt(text, at, from) : byDictionary[i];
  });
  return { tiles, readings, reading: plain(readingAt(text, 0, text.length)) };
}

const RANK_ORDER = ["n5", "n4", "n3", "n2", "n1"];

/** What a rank's places may use besides their own: every item of the ranks before it (N5 for N4), placed before
 * the rank's first place (their seq far below it), so they count as taught. */
export function earlierPlaces(rank: string): { places: SyllabusPlace[]; exceptions: string[] } {
  const before = RANK_ORDER.slice(0, Math.max(0, RANK_ORDER.indexOf(rank)));
  const out = { places: [] as SyllabusPlace[], exceptions: [] as string[] };
  before.forEach((r, k) => {
    if (!existsSync(path.join(ROOT, "content/syllabus", r, "syllabus.json"))) return;
    const { places, exceptions } = loadPlaces(r);
    const shift = (before.length - k) * 100000;
    out.places.push(...places.map((p) => ({ ...p, seq: p.seq - shift })));
    out.exceptions.push(...exceptions);
  });
  return out;
}

/** A tagger over the whole syllabus (one tokenizer, one vocab list). From N4 on, the ranks before count as taught. */
export function offlineTagger(rank = "n5"): Promise<OfflineTagger> {
  let made = taggers.get(rank);
  if (!made) taggers.set(rank, (made = makeTagger(rank)));
  return made;
}
type OfflineTagger = { tag: Tagger; places: SyllabusPlace[]; syllabus: Syllabus };
/** (one for each rank: the lists it reads do not change while a test file or a script runs) */
const taggers = new Map<string, Promise<OfflineTagger>>();
async function makeTagger(rank: string): Promise<OfflineTagger> {
  const [{ places, exceptions }, vocab, tk] = [loadPlaces(rank), loadVocab(), await tokenizer()];
  const earlier = earlierPlaces(rank);
  const syllabus = toSyllabus([...earlier.places, ...places], [...earlier.exceptions, ...exceptions], vocab);
  // (the same sentence comes back often: in another lesson of the place, or the place built again by another test)
  const done = new Map<string, Awaited<ReturnType<Tagger>>>();
  const tag: Tagger = async (text, seq) => {
    const key = `${seq}|${text}`;
    const before = done.get(key);
    if (before) return structuredClone(before);
    const tokens = toTokens(tk, text);
    const analysis = analyze(tokens, vocab, new Map(), rank as Level);
    const tagged = { problems: checkSyllabus(text, tokens, analysis, syllabus, seq), ...tagText(text, tokens, analysis, syllabus), ...tilesOf(text, tokens) };
    done.set(key, tagged);
    return structuredClone(tagged);
  };
  return { tag, places, syllabus };
}

/** The place files that exist, as [town, place, file]. */
export function placeFiles(rank = "n5"): [number, number, PlaceFile][] {
  const dir = path.join(ROOT, "content/syllabus", rank, "places");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => /^\d+-\d+\.json$/.test(f))
    .map((f) => {
      const [town, place] = f.replace(".json", "").split("-").map(Number);
      return [town, place, JSON.parse(readFileSync(path.join(dir, f), "utf8")) as PlaceFile] as [number, number, PlaceFile];
    })
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

/** Word codes that have a picture in apps/web/public/words (a stand-in or an illustration). */
export function pictureCodes(): Set<string> {
  const dir = path.join(ROOT, "apps/web/public/words");
  if (!existsSync(dir)) return new Set();
  return new Set(readdirSync(dir).filter((f) => /^V\d+\.webp$/.test(f)).map((f) => f.replace(".webp", "")));
}

/** Word categories (content/syllabus/<rank>/categories.json: { "<category, in English>": [label, ...] }), as label → category. */
export function wordCategories(rank: string): Map<string, string> {
  const file = path.join(ROOT, "content/syllabus", rank, "categories.json");
  const out = new Map<string, string>();
  if (!existsSync(file)) return out;
  const data = JSON.parse(readFileSync(file, "utf8")) as Record<string, string[]>;
  for (const [category, labels] of Object.entries(data)) for (const l of labels) out.set(l, category);
  return out;
}

/** Word notes, full grammar explanations and kanji readings for a rank (content/syllabus/<rank>/word-notes.json,
 * grammar-notes.json, explanations.json, kanji-readings.json). */
export function notesFor(rank: string): {
  notes: Record<string, WordNote>;
  grammarNotes: Record<string, GrammarDetail>;
  explanations: Record<string, Explanation>;
  kanjiReadings: Record<string, KanjiReading>;
} {
  const read = (f: string) => {
    const file = path.join(ROOT, "content/syllabus", rank, f);
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  };
  const { _doc, ...explanations } = read("explanations.json");
  const { _doc: _readingsDoc, ...kanjiReadings } = read("kanji-readings.json");
  return { notes: read("word-notes.json"), grammarNotes: read("grammar-notes.json"), explanations, kanjiReadings };
}

/** The kana taught before a place (for what a kana place may show). */
export function kanaBefore(places: SyllabusPlace[], seq: number): PlaceItem[] {
  return places.filter((p) => p.seq < seq).flatMap((p) => p.items.filter((i) => i.kind === "kana"));
}
