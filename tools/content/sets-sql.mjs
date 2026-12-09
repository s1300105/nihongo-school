#!/usr/bin/env node
// Turns content/sets/<CODE>/set.json into SQL that puts each set, published, in its unit's lesson.
// Run again after editing a file: rows are updated in place. Student progress and set audio are kept.
//
//   node tools/content/sets-sql.mjs [content/sets/S003/set.json ...] > /tmp/sets.sql
//   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f /tmp/sets.sql
//
// Furigana: "furigana_html" in the file wins; otherwise it is made with kuromoji (one <p> per line).
// "furigana_fix" maps words kuromoji reads wrongly to their reading, e.g. { "三十分": "さんじゅっぷん" }.
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(path.join(root, "apps/web/package.json"));
const kuromoji = require("kuromoji");

const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(path.join(root, "content/sets"))
      .sort()
      .map((d) => path.join(root, "content/sets", d, "set.json"));

const tokenizer = await new Promise((ok, fail) =>
  kuromoji
    .builder({ dicPath: path.join(path.dirname(require.resolve("kuromoji/package.json")), "dict") })
    .build((e, t) => (e ? fail(e) : ok(t))),
);

const KANJI = /[㐀-鿿々]/;
const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Ruby for one word: only its kanji part carries the reading; kana before and after stays outside. */
function ruby(surface, reading) {
  if (!KANJI.test(surface) || !reading) return esc(surface);
  let s = surface;
  let r = hira(reading);
  let head = "";
  let tail = "";
  while (s && r && !KANJI.test(s[0]) && hira(s[0]) === r[0]) {
    head += s[0];
    s = s.slice(1);
    r = r.slice(1);
  }
  while (s && r && !KANJI.test(s.at(-1)) && hira(s.at(-1)) === r.at(-1)) {
    tail = s.at(-1) + tail;
    s = s.slice(0, -1);
    r = r.slice(0, -1);
  }
  if (!s || !r) return esc(surface);
  return `${esc(head)}<ruby>${esc(s)}<rt>${esc(r)}</rt></ruby>${esc(tail)}`;
}

function furiganaLine(text, fix) {
  const keys = Object.keys(fix).sort((a, b) => b.length - a.length);
  if (keys.length) {
    const re = new RegExp(`(${keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`);
    const parts = text.split(re);
    if (parts.length > 1) {
      return parts.map((p, i) => (i % 2 ? `<ruby>${esc(p)}<rt>${esc(fix[p])}</rt></ruby>` : furiganaLine(p, {}))).join("");
    }
  }
  return tokenizer
    .tokenize(text)
    .map((t) => ruby(t.surface_form, t.reading))
    .join("");
}

function check(set, file) {
  const fail = (m) => {
    throw new Error(`${file}: ${m}`);
  };
  if (!/^S[0-9]{3,}$/.test(set.code)) fail("code must look like S001");
  if (!set.unit?.position || !set.unit?.lesson) fail("unit.position and unit.lesson are needed");
  const lines = set.body?.lines ?? set.body?.paragraphs;
  if (!lines?.length) fail("body has no lines or paragraphs");
  const pos = (set.expressions ?? [])
    .map((e) => e.position)
    .sort((a, b) => a - b)
    .join();
  if (pos !== "1,2,3,4,5,6,7,8") fail("there must be 8 expressions, positions 1 to 8");
  const recall = new Set((set.practice?.recall ?? []).map((r) => r.expression_position));
  if (recall.size !== 8) fail("practice.recall must cover expressions 1 to 8");
  if (!set.practice?.roleplays?.length) fail("practice.roleplays is empty");
  if (set.review_pack) {
    const quiz = new Set(set.review_pack.quiz.map((x) => x.expression_position));
    for (let i = 1; i <= 8; i++) {
      if (!quiz.has(i)) fail(`review_pack.quiz has nothing for expression ${i}, so its review would never finish`);
    }
  }
}

// Dollar quoting, with a tag the text does not contain.
const q = (v) => {
  if (v === null || v === undefined) return "null";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  let tag = "c";
  while (s.includes(`$${tag}$`)) tag += "c";
  return `$${tag}$${s}$${tag}$`;
};

const out = ["-- Made by tools/content/sets-sql.mjs from content/sets. Edit the set.json files, not this.", "begin;"];
for (const file of files) {
  const set = JSON.parse(readFileSync(file, "utf8"));
  check(set, path.relative(root, file));
  const lines = set.body.lines ?? set.body.paragraphs.map((p) => ({ ja: p }));
  const furigana = set.furigana_html ?? lines.map((l) => `<p>${furiganaLine(l.ja, set.furigana_fix ?? {})}</p>`).join("\n");
  const translation = set.body.lines
    ? set.body.lines.map((l) => `${l.name ?? l.speaker}: ${l.en}`).join("\n")
    : (set.translation_en ?? null);
  const unit = `(select id from public.units where rank = ${q(set.level)} and position = ${set.unit.position})`;
  const id = `(select id from public.sets where code = ${q(set.code)})`;
  out.push(
    `\n-- ${set.code} ${set.title}`,
    `-- The lesson belongs to this file: another set placed there leaves the path (it is kept, unplaced).
update public.sets set unit_id = null, unit_lesson = null, updated_at = now()
where unit_id = ${unit} and unit_lesson = ${set.unit.lesson} and code <> ${q(set.code)};`,
    `insert into public.sets (code, material_type, level, title, status, unit_id, unit_lesson)
values (${q(set.code)}, ${q(set.material_type)}, ${q(set.level)}, ${q(set.title)}, 'published', ${unit}, ${set.unit.lesson})
on conflict (code) do update set material_type = excluded.material_type, level = excluded.level, title = excluded.title,
  status = 'published', unit_id = excluded.unit_id, unit_lesson = excluded.unit_lesson, updated_at = now();`,
    `insert into public.set_contents (set_id, body, body_furigana_html, translation_en, intro_en, comprehension, practice, lesson_guide)
values (${id}, ${q(set.body)}, ${q(furigana)}, ${q(translation)}, ${q(set.intro_en)}, ${q(set.comprehension ?? [])}, ${q(set.practice)}, ${q(set.lesson_guide ?? {})})
on conflict (set_id) do update set body = excluded.body, body_furigana_html = excluded.body_furigana_html,
  translation_en = excluded.translation_en, intro_en = excluded.intro_en, comprehension = excluded.comprehension,
  practice = excluded.practice, lesson_guide = excluded.lesson_guide, updated_at = now();`,
    ...set.expressions.map(
      (e) => `insert into public.set_expressions (set_id, position, expression, reading, meaning_en, example_ja, example_en)
values (${id}, ${e.position}, ${q(e.expression)}, ${q(e.reading)}, ${q(e.meaning_en)}, ${q(e.example_ja)}, ${q(e.example_en)})
on conflict (set_id, position) do update set expression = excluded.expression, reading = excluded.reading,
  meaning_en = excluded.meaning_en, example_ja = excluded.example_ja, example_en = excluded.example_en;`,
    ),
    set.grammar
      ? `insert into public.set_grammar (set_id, pattern, explanation_en, examples)
values (${id}, ${q(set.grammar.pattern)}, ${q(set.grammar.explanation_en)}, ${q(set.grammar.examples ?? [])})
on conflict (set_id) do update set pattern = excluded.pattern, explanation_en = excluded.explanation_en, examples = excluded.examples;`
      : `delete from public.set_grammar where set_id = ${id};`,
    set.review_pack
      ? `insert into public.review_packs (set_id, content, prompt_version) values (${id}, ${q(set.review_pack)}, 'content/sets')
on conflict (set_id) do update set content = excluded.content, prompt_version = excluded.prompt_version;`
      : "-- no review pack: the review quiz is made from the expressions",
  );
}
out.push("commit;");
process.stdout.write(`${out.join("\n")}\n`);
