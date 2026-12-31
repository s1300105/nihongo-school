/**
 * For writing a Chapter's sentences (docs/教材の構成.md, 3.7): each of its main words with how many sentences it should
 * have, and the words learned before it that have been used least beside others, to be used next where they are natural.
 * With --try, checks sentences written for it: words or grammar not taught yet, a word that comes later than the main
 * one, someone said to be a place (友達はトイレです), the same sentence again, sentences much alike, too many of one form, too few with another new word of the Chapter,
 * and how evenly they use the words. Run from apps/web:
 *
 *   pnpm exec tsx scripts/support-words.ts n5-2-7                   # what to write, and with which words
 *   pnpm exec tsx scripts/support-words.ts n5-2-7 --try file.json   # check { "ここ": [["ja", "en"], …], … }
 *
 * It writes nothing.
 */
import { readFileSync } from "node:fs";
import { placeCode } from "@/lib/lesson/code";
import { buildPlace, type BuiltPlace } from "@/lib/syllabus/content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";
import { isCommon, personIsPlace, sentencesFor, supportRates, totalWithoutDe } from "@/lib/syllabus/support";

/** At most this much of a word's sentences in one form, and at least this much of the Chapter's with another of its new
 * words (the user, 2026-12-27). */
const ONE_FORM = 1 / 2;
const NEW_SHARE = 1 / 3;

const [code, ...rest] = process.argv.slice(2);
const usage = "usage: support-words.ts <Chapter, like n5-2-7> [--try <file.json>]";
if (!/^n[45]-\d+-\d+$/.test(code ?? "") || (rest.length && (rest[0] !== "--try" || rest.length !== 2))) throw new Error(usage);
const RANK = code.slice(0, 2);

const { tag, places } = await offlineTagger(RANK);
const built: { code: string; seq: number; content: BuiltPlace }[] = [];
for (const [town, number, file] of placeFiles(RANK)) {
  const place = places.find((p) => p.town === town && p.number === number)!;
  const extra = { pictures: pictureCodes(), categories: wordCategories(RANK), ...notesFor(RANK), kanaBefore: kanaBefore(places, place.seq) };
  built.push({ code: placeCode(RANK, town, number), seq: place.seq, content: (await buildPlace(place, file, tag, extra)).built });
}
built.sort((a, b) => a.seq - b.seq);
const at = built.findIndex((p) => p.code === code);
if (at < 0) throw new Error(`${code} is not there`);
const here = built[at];

/** Every word up to here in the order it is learned. */
const order = [...new Map(built.slice(0, at + 1).flatMap((p) => p.content.words).map((w) => [w.code, w])).values()];
const nth = new Map(order.map((w, i) => [w.code, i]));
const label = (c: string) => order[nth.get(c) ?? -1]?.label ?? c;
// (this place's own sentences are what is being written: they are not counted yet)
const rates = supportRates([...built.slice(0, at).map((p) => p.content), { words: here.content.words, sentences: [] }]);
const own = new Set(here.content.words.map((w) => w.code));
const support = [...rates].filter(([c]) => !own.has(c));
const points = supportRates(
  [...built.slice(0, at).map((p) => p.content), { grammar: here.content.grammar, sentences: [] }].map((p) => ({
    words: p.grammar.map((g) => ({ code: g.code, label: g.label, pos: "grammar" })),
    sentences: p.sentences.map((s) => ({ words: s.grammar.flat() })),
  })),
);
const pointName = new Map(built.flatMap((p) => p.content.grammar).map((g) => [g.code, g.label]));
const mains = here.content.words.filter((w) => w.tier === "use");

if (!rest.length) {
  console.log(`${code}: the words before it, those used least first (uses / Chapters since = rate)`);
  console.log(support.sort((a, b) => a[1].rate - b[1].rate || b[1].places - a[1].places).map(([c, r]) => `${label(c)} ${r.uses}/${r.places}=${r.rate.toFixed(2)}`).join("  "));
  console.log("\nthe grammar before it, the same way");
  console.log([...points].filter(([c]) => !here.content.grammar.some((g) => g.code === c)).sort((a, b) => a[1].rate - b[1].rate).map(([c, r]) => `${c} ${pointName.get(c)} ${r.uses}/${r.places}=${r.rate.toFixed(2)}`).join("  "));
  console.log("\nword\twords above\tsentences to have\tnow");
  for (const w of mains) console.log(`${w.label}\t${nth.get(w.code)}\t${sentencesFor(nth.get(w.code)!)}\t${here.content.sentences.filter((s) => s.words.includes(w.code)).length}`);
} else {
  const tried = JSON.parse(readFileSync(rest[1], "utf8")) as Record<string, [string, string, string[]?][]>;
  const all: { ja: string; words: string[] }[] = [];
  const grammar = new Map<string, number>();
  /** A sentence's form: its words left out, those joined with の or side by side as one (＿は＿ですか). */
  const formOf = (ja: string, codes: readonly string[]) =>
    codes
      .map((c) => label(c).replace(/^〜/, ""))
      .sort((a, b) => b.length - a.length)
      .reduce((x, l) => x.replaceAll(l, "＿"), ja)
      .replace(/^(＿|はい|いいえ)、/, "")
      .replace(/＿(?:[のと]?＿)+/g, "＿");
  let wrong = 0;
  let withOther = 0;
  const say = (text: string) => (wrong++, console.log(text));
  const elsewhere = new Set(built.filter((p) => p !== here).flatMap((p) => p.content.sentences.map((s) => s.ja)));
  for (const [word, sentences] of Object.entries(tried)) {
    const main = here.content.words.find((w) => w.label === word);
    if (!main) throw new Error(`${word} is not a word of ${code}`);
    const aim = sentencesFor(nth.get(main.code)!);
    const shapes = new Map<string, string>();
    const forms = new Map<string, number>();
    let others = 0;
    for (const [ja] of sentences) {
      const t = await tag(ja, here.seq);
      for (const p of t.problems) say(`${word}\t${ja}\t${JSON.stringify(p)}`);
      if (personIsPlace(ja)) say(`${word}\t${ja}\tsays someone is a place: 〜にいます, or leave it out`);
      if (totalWithoutDe(ja)) say(`${word}\t${ja}\tthe price of several without で: 三つで三百円です, or the price alone`);
      if (!t.words.includes(main.code)) say(`${word}\t${ja}\tdoes not have the main word`);
      const later = t.words.filter((c) => (nth.get(c) ?? 0) > nth.get(main.code)!);
      if (later.length) say(`${word}\t${ja}\tlearned later: ${later.map(label).join(" ")}`);
      if (all.some((s) => s.ja === ja) || elsewhere.has(ja)) say(`${word}\t${ja}\tis there already`);
      // (much alike: the same sentence but for one supporting word)
      const shape = t.words.filter((c) => c !== main.code && !own.has(c) && rates.has(c)).reduce((x, c) => x.replaceAll(label(c), "＿"), ja);
      if (shapes.has(shape)) say(`${word}\t${ja}\tmuch like ${shapes.get(shape)}`);
      shapes.set(shape, ja);
      const form = formOf(ja, t.words);
      forms.set(form, (forms.get(form) ?? 0) + 1);
      if (t.words.some((c) => c !== main.code && own.has(c))) others++;
      for (const g of new Set(t.grammar.flat())) grammar.set(g, (grammar.get(g) ?? 0) + 1);
      all.push({ ja, words: t.words });
    }
    for (const [form, n] of forms) if (n > sentences.length * ONE_FORM) say(`${word}\t${n} of ${sentences.length} are ${form}`);
    console.log(`${word}\t${sentences.length} of ${aim}, ${others} with another new word\t${[...forms].sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join("  ")}`);
    withOther += others;
  }
  const spread = (name: string, list: readonly { words: readonly string[] }[]) => {
    const uses = new Map<string, number>();
    for (const s of list) for (const c of new Set(s.words)) if (!own.has(c) && rates.has(c)) uses.set(c, (uses.get(c) ?? 0) + 1);
    const top = [...uses].sort((a, b) => b[1] - a[1]);
    const total = top.reduce((a, [, n]) => a + n, 0);
    const share = (100 * top.slice(0, 5).reduce((a, [, n]) => a + n, 0)) / Math.max(1, total);
    const none = list.filter((s) => !s.words.some((c) => !own.has(c) && rates.has(c))).length;
    console.log(`${name}: ${list.length} sentences, ${none} with no supporting word; ${uses.size} of ${support.length} words, ${total} uses, the top five ${share.toFixed(0)}%: ${top.slice(0, 8).map(([c, n]) => `${label(c)} ${n}`).join(", ")}`);
    return uses;
  };
  if (withOther < all.length * NEW_SHARE) say(`only ${withOther} of ${all.length} have another new word of the Chapter`);
  console.log(`grammar: ${[...grammar].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(", ")}; not used: ${[...points.keys()].filter((c) => !grammar.has(c)).join(" ")}`);
  spread("now", here.content.sentences);
  const uses = spread("tried", all);
  console.log(`not used: ${support.filter(([c]) => !uses.has(c)).map(([c]) => label(c)).join(" ")}`);
  console.log(`${wrong} to look at`);
}
