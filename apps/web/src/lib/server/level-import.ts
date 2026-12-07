import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseCsv } from "@/lib/levels/csv";
import { adminClient } from "@/lib/server/admin";
import { repoRoot } from "@/lib/server/prompts";

// Same rules as worker/tools/import_levels.py: existing rows are updated, a word's first_set_id is kept,
// and grammar entered by hand (source 'manual') is left alone.
const VOCAB_SOURCE = "jlpt-waller";
const KANJI_SOURCE = "jlpt-waller";
const GRAMMAR_SOURCE = "wikibooks-jlpt";
const BATCH = 500;

const int = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v) : null);
const read = async (name: string) => parseCsv(await readFile(path.join(repoRoot(), "data", "levels", name), "utf8"));

async function upsert(table: string, rows: object[], onConflict: string) {
  const db = adminClient();
  for (let i = 0; i < rows.length; i += BATCH) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + BATCH), { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

/** Loads data/levels/*.csv (bundled with the app) into vocab, kanji and grammar. */
export async function importLevelData() {
  const vocab = (await read("vocab.csv")).map((r) => ({
    surface: r.lemma,
    reading: r.reading,
    lemma: r.lemma,
    pos: r.pos || null,
    jlpt: int(r.jlpt),
    meaning_en: r.meaning_en || null,
    source: VOCAB_SOURCE,
    variants: r.variants.split("|").filter(Boolean),
    common: r.common === "1",
    frequency_rank: int(r.frequency_rank),
    usually_kana: r.usually_kana === "1",
    jmdict_seq: int(r.jmdict_seq),
  }));
  const kanji = (await read("kanji.csv")).map((r) => ({ kanji: r.kanji, jlpt: int(r.jlpt), source: KANJI_SOURCE }));
  const { data: manual, error } = await adminClient().from("grammar").select("pattern").eq("source", "manual");
  if (error) throw new Error(error.message);
  const keep = new Set((manual ?? []).map((g) => g.pattern));
  const grammar = (await read("grammar.csv"))
    .filter((r) => !keep.has(r.pattern))
    .map((r) => ({
      pattern: r.pattern,
      jlpt: int(r.jlpt),
      meaning_en: r.meaning_en,
      connection: r.connection || null,
      example_ja: r.example_ja || null,
      example_en: r.example_en || null,
      source: GRAMMAR_SOURCE,
    }));
  await upsert("vocab", vocab, "lemma,reading");
  await upsert("kanji", kanji, "kanji");
  await upsert("grammar", grammar, "pattern");
  return { vocab: vocab.length, kanji: kanji.length, grammar: grammar.length };
}
