/**
 * Checks the place files in content/syllabus/<rank>/places (N5 unless --rank n4) and, with --sql, prints SQL that loads them (with each
 * sentence's tiles and tags) into public.syllabus_content. Run from apps/web:
 *
 *   pnpm exec tsx scripts/syllabus-content.ts                 # check every file
 *   pnpm exec tsx scripts/syllabus-content.ts n5-2-1 n5-2-2   # check some
 *   pnpm exec tsx scripts/syllabus-content.ts --sql > /tmp/content.sql
 *   pnpm exec tsx scripts/syllabus-content.ts --json > /tmp/content.json   # [{ town, place, content }]
 *   pnpm exec tsx scripts/syllabus-content.ts --warnings      # also what falls short of the aims (not errors yet)
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/syllabus-content.ts --diff    # what differs from production
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/syllabus-content.ts --apply   # and puts it in: only the places that
 *     differ, each only if it is still as it was just read. What was there before is kept in the file it names.
 *   pnpm exec tsx scripts/syllabus-content.ts --rank n4       # N4's places (the meanings are checked against N5's too)
 *
 * Env for --diff and --apply: SUPABASE_URL (default the production project). The Supabase secret key (apikey) is added
 * by the session's network proxy; set SUPABASE_SECRET_KEY to send it yourself elsewhere.
 */
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import { parseCode, placeCode } from "@/lib/lesson/code";
import { scriptArgs } from "@/lib/script-args";
import { buildPlace, meaningClashes, type BuiltPlace } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";

// (a mistyped place would otherwise mean every place)
const args = scriptArgs(process.argv.slice(2), { switches: ["--sql", "--json", "--apply", "--diff", "--warnings"], values: ["--rank"], word: (w) => !!parseCode(w) || /^\d+-\d+$/.test(w) });
const codes = args.words.flatMap((a) => parseCode(a) ?? []);
const RANK = args.value("--rank") ?? codes[0]?.rank ?? "n5";
if (codes.some((c) => c.rank !== RANK || !c.place || c.n)) throw new Error(`name places of ${RANK} (${RANK}-2-1)`);
if (!["n5", "n4"].includes(RANK)) throw new Error(`--rank n5 or n4, not ${RANK}`);
const sql = args.has("--sql");
const json = args.has("--json");
const apply = args.has("--apply");
const diff = apply || args.has("--diff");
const showWarnings = args.has("--warnings");
const only = new Set([...codes.map((c) => placeCode(RANK, c.town, c.place!)), ...args.words.filter((a) => /^\d+-\d+$/.test(a)).map((a) => `${RANK}-${a}`)]);

const known = new Set(placeFiles(RANK).map(([town, number]) => placeCode(RANK, town, number)));
const unknown = [...only].filter((c) => !known.has(c));
if (unknown.length) throw new Error(`no such place: ${unknown.join(", ")}`);

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

const url = `${(process.env.SUPABASE_URL ?? "https://juisviyadgpcpqgxukog.supabase.co").replace(/\/$/, "")}/rest/v1/syllabus_content`;
const key = process.env.SUPABASE_SECRET_KEY;
async function rest(query: string, init: RequestInit = {}) {
  const r = await fetch(`${url}?${query}`, { ...init, headers: { ...(key ? { apikey: key } : {}), "Content-Type": "application/json", ...init.headers } });
  if (!r.ok) throw new Error(`${init.method ?? "GET"} syllabus_content: ${r.status} ${await r.text()}`);
  return r.json();
}

/** Where two contents differ, as "sentences/3/accepted: [] => [\"…\"]". */
function changes(a: unknown, b: unknown, at = ""): string[] {
  if (isDeepStrictEqual(a, b)) return [];
  const inside = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;
  if (inside(a) && inside(b) && Array.isArray(a) === Array.isArray(b) && !(Array.isArray(a) && a.length !== (b as unknown as unknown[]).length)) {
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => changes(a[k], b[k], at ? `${at}/${k}` : k));
  }
  const short = (x: unknown) => (JSON.stringify(x) ?? "—").slice(0, 160);
  return [`${at}: ${short(a)} => ${short(b)}`];
}

type Row = { place_id: string; updated_at: string; content: unknown; place: { number: number; town: { rank: string; number: number } } };
/** Compares the places built here with the database's and, with --apply, puts in those that differ. */
async function reflect(out: { town: number; place: number; built: BuiltPlace }[]) {
  const rows: Row[] = await rest("select=place_id,updated_at,content,place:syllabus_places!inner(number,town:syllabus_towns!inner(rank,number))");
  const todo = out.flatMap(({ town, place, built }) => {
    const row = rows.find((r) => r.place.town.rank === RANK && r.place.town.number === town && r.place.number === place);
    if (!row) throw new Error(`${RANK}-${town}-${place} is not in the database yet; load it with --sql`);
    const content: unknown = JSON.parse(JSON.stringify(built)); // (as the database keeps it: no undefined)
    const changed = changes(row.content, content);
    if (changed.length) console.log(changed.map((c) => `${RANK}-${town}-${place}/${c}`).join("\n"));
    return changed.length ? [{ name: `${RANK}-${town}-${place}`, row, content }] : [];
  });
  console.error(`${todo.length} of ${out.length} places differ`);
  if (!apply || !todo.length) return;
  const kept = join(tmpdir(), `syllabus-content-${RANK}-${Date.now()}.json`);
  writeFileSync(kept, JSON.stringify(todo.map((t) => t.row)));
  console.error(`what was there: ${kept}`);
  const missed: string[] = [];
  for (const { name, row, content } of todo) {
    const done: unknown[] = await rest(`place_id=eq.${row.place_id}&updated_at=eq.${encodeURIComponent(row.updated_at)}&select=place_id`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ content, updated_at: new Date().toISOString() }),
    });
    if (done.length !== 1) missed.push(name);
  }
  console.error(`${todo.length - missed.length} put in`);
  if (missed.length) throw new Error(`changed by someone else meanwhile, left as they are: ${missed.join(", ")}`);
}

async function main() {
  const { tag, places } = await offlineTagger(RANK);
  const pictures = pictureCodes();
  const categories = wordCategories(RANK);
  const { notes, grammarNotes, explanations, kanjiReadings } = notesFor(RANK);
  const out: { town: number; place: number; built: BuiltPlace }[] = [];
  let bad = 0;
  const warned: string[] = [];
  for (const [town, number, file] of placeFiles(RANK)) {
    if (only.size && !only.has(placeCode(RANK, town, number))) continue;
    const place = places.find((p) => p.town === town && p.number === number);
    if (!place) {
      console.error(`${RANK}-${town}-${number}: no such place`);
      bad++;
      continue;
    }
    const { errors, warnings, built } = await buildPlace(place, file, tag, { pictures, categories, notes, grammarNotes, explanations, kanjiReadings, kanaBefore: kanaBefore(places, place.seq) });
    if (showWarnings) warned.push(...warnings);
    if (errors.length) {
      bad++;
      console.error(errors.join("\n"));
    } else if (!sql && !json && !diff) {
      console.error(`${RANK}-${town}-${number} ok: ${built.sentences.length} sentences, ${built.words.length} words`);
    }
    out.push({ town, place: number, built });
  }
  if (!only.size) {
    // The ranks before this one are checked with it: a student who has done N5 meets both.
    const before: Parameters<typeof meaningClashes>[0] = [];
    for (const rank of ["n5", "n4"].slice(0, ["n5", "n4"].indexOf(RANK))) {
      const earlier = await offlineTagger(rank);
      for (const [town, number, file] of placeFiles(rank)) {
        const place = earlier.places.find((p) => p.town === town && p.number === number)!;
        before.push({ name: placeCode(rank, town, number), ...(await buildPlace(place, file, earlier.tag, { kanaBefore: kanaBefore(earlier.places, place.seq) })).built });
      }
    }
    const clashes = meaningClashes([...before, ...out.map(({ town, place, built }) => ({ name: placeCode(RANK, town, place), ...built }))]);
    if (clashes.length) {
      console.error(clashes.join("\n"));
      bad++;
    }
  }
  if (showWarnings) console.error(warned.length ? `\n警告（目安に届かない。まだエラーではない）${warned.length} 件:\n${warned.join("\n")}` : "警告なし");
  if (bad) {
    console.error(`${bad} place(s) have problems`);
    process.exit(1);
  }
  if (diff) await reflect(out);
  if (json) console.log(JSON.stringify(out.map(({ town, place, built }) => ({ town, place, content: built }))));
  if (sql) {
    const lines = [`-- Generated by apps/web/scripts/syllabus-content.ts from content/syllabus/${RANK}/places. Do not edit.`, "begin;"];
    for (const { town, place, built } of out) {
      lines.push(
        `insert into public.syllabus_content (place_id, content) select p.id, ${q(JSON.stringify(built))}::jsonb ` +
          `from public.syllabus_places p join public.syllabus_towns t on t.id = p.town_id ` +
          `where t.rank = ${q(RANK)} and t.number = ${town} and p.number = ${place} ` +
          `on conflict (place_id) do update set content = excluded.content, updated_at = now();`,
      );
    }
    lines.push("commit;");
    console.log(lines.join("\n"));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
