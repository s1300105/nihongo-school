/**
 * Checks what a student sees against what they have been taught by then: builds every lesson of every place with
 * content (several seeds, early and late in their learning), collects each Japanese text shown — questions,
 * choices, tiles, sentences, word cards and their examples, grammar explanations, the scene — and tags it. A word or
 * grammar point not taught by that lesson, or outside the syllabus, is reported. Run from apps/web:
 *
 *   pnpm exec tsx scripts/audit-taught.ts            # summary
 *   pnpm exec tsx scripts/audit-taught.ts --all      # every finding
 *   pnpm exec tsx scripts/audit-taught.ts --practice # as if every place had its lessons of practice alone (lib/lesson/order.ts)
 *   pnpm exec tsx scripts/audit-taught.ts --town 2   # one town alone (quicker)
 *   pnpm exec tsx scripts/audit-taught.ts --rank n4  # N4's places (everything of N5 counts as taught)
 *
 * Grammar that is tagged but judged by hand (BY_HAND: a pair of verbs in a sentence is not yet the point) is counted
 * apart from the other findings.
 */
import { glossaryOf } from "@/lib/syllabus/gloss";
import type { Exercise } from "@/lib/lesson/build";
import { lessonCode, placeCode } from "@/lib/lesson/code";
import { lessonOrder, MAX_PRACTICE, practiceIndex } from "@/lib/lesson/order";
import { buildPlaceLesson, type PlaceData } from "@/lib/lesson/place";
import { explainedAt } from "@/lib/lesson/explain";
import { inSetShape, shareOut, taughtBy } from "@/lib/lesson/rules";
import { buildSetLesson } from "@/lib/lesson/set";
import { buildPracticeLesson } from "@/lib/lesson/practice";
import { buildPlace } from "@/lib/syllabus/content";
import { earlierPlaces, kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "@/lib/syllabus/offline";

const args = process.argv.slice(2);
const RANK = args.includes("--rank") ? args[args.indexOf("--rank") + 1] : "n5";
if (!["n5", "n4"].includes(RANK)) throw new Error(`--rank n5 or n4, not ${RANK}`);
const all = args.includes("--all");
const everyPractice = args.includes("--practice");
const TOWN = args.includes("--town") ? Number(args[args.indexOf("--town") + 1]) : null;
/** Grammar the check tags but that is judged by hand (lib/syllabus/check.ts; grammar-n4.test.ts): 〜ようになる (G111),
 * transitive and intransitive pairs (G128), the resulting state 〜ている (G129). */
const BY_HAND = new Set(["G111", "G128", "G129"]);

type Seen = { text: string; where: string; code?: string; known?: Set<string>; at?: string }; // code: a word card, shown by its number
// known: what is known when the text is shown, where less than the whole lesson (a new word's card comes before the
// lesson's later new words and before its grammar is explained)

/** Every Japanese text an exercise shows (wrong answers on purpose — the struck-out half of a mistake — left out). */
function textsOf(x: Exercise): Seen[] {
  const out: Seen[] = [];
  const add = (text: string | undefined, where: string, code?: string) => {
    // (labels like 〜個 show the word as a suffix; the check reads them alone as something else)
    // (single kana are letters being taught, not words)
    if (text && !text.startsWith("〜") && !/^[\u3040-\u30ff]$/.test(text) && /[\u3040-\u30ff\u4e00-\u9fff]/.test(text)) out.push({ text, where, ...(code ? { code } : {}) });
  };
  switch (x.kind) {
    case "kana":
      break; // a kana and its example words, read with their meaning
    case "intro":
      add(x.phrase.expression, "new word card", x.phrase.code);
      add(x.phrase.exampleJa, "new word card: example");
      break;
    case "tip":
      for (const e of x.tip.examples) add(e.ja, "grammar: example");
      for (const e of x.tip.detail?.examples ?? []) add(e.ja, "grammar: more examples");
      for (const m of x.tip.detail?.mistakes ?? []) add(m.right, "grammar: right way");
      break;
    case "choice":
      // (a kana word to read is a reading drill: its meaning comes with the answer)
      if (x.promptJa && !(x.label === "How do you read this?" && !/[\u4e00-\u9fff]/.test(x.prompt))) add(x.prompt, `choice “${x.label}”: prompt`);
      // (readings are kana spellings of taught words: tagged alone they are misread, so they are left out)
      if (x.optionsJa && !x.asksReading) for (const o of x.options) add(o, `choice “${x.label}”: option`);
      break;
    case "listen":
      for (const o of x.options) add(o, "listen: option");
      break;
    case "match":
      for (const p of x.pairs) add(p.ja, "match", p.code);
      break;
    case "build":
      add(x.answer, x.say ? "build from hearing: answer" : "build: answer");
      // (tiles are pieces of a checked sentence or of another one; alone they are misread)
      break;
    case "fill":
      add(x.say, "fill: sentence");
      // (options are particles or words of taught sentences)
      break;
    case "type":
      // (a word typed into its sentence: the sentence is what the student reads)
      add(x.before !== undefined ? `${x.before}${x.answers[0]}${x.after ?? ""}` : x.answers[0], "type: answer");
      break;
    case "spot":
      add(x.say, "spot: sentence");
      break;
    case "truefalse":
      add(x.statement, "true/false");
      break;
    case "memory":
      for (const p of x.pairs) add(p.ja, "memory", p.code);
      break;
    case "comprehend":
      for (const l of x.lines) add(l.ja, "listening: scene");
      break;
    case "story":
      for (const l of x.lines) add(l.ja, "story");
      break;
    case "say":
      for (const i of x.items) add(i.text, `say (${x.unit})`);
      break;
    case "recall":
      for (const i of x.items) add(i.text, "say from English");
      break;
    case "picture":
      add(x.prompt, "picture: word");
      break;
  }
  return out;
}

async function main() {
  const { tag, places, syllabus } = await offlineTagger(RANK);
  const pictures = pictureCodes();
  const categories = wordCategories(RANK);
  const notes = notesFor(RANK);
  const built: (PlaceData & { town: number; number: number })[] = [];
  for (const [town, number, file] of placeFiles(RANK)) {
    const place = places.find((p) => p.town === town && p.number === number)!;
    const { built: b } = await buildPlace(place, file, tag, { pictures, categories, ...notes, kanaBefore: kanaBefore(places, place.seq) });
    built.push({ seq: place.seq, content: inSetShape(RANK, town, everyPractice ? MAX_PRACTICE : (b.practice ?? 0)) ? shareOut(b) : b, town, number });
  }
  const labelOf = new Map(syllabus.items.map((i) => [i.code, `${i.label}`]));
  // The rank before this one (N5, for N4) is taught in full before its first place, all with lessons.
  const lower = earlierPlaces(RANK).places;
  const nameOf = (p: (typeof places)[number]) => placeCode(p.rank, p.town, p.number);
  const placeOf = new Map([...lower, ...places].flatMap((p) => p.items.map((i) => [i.code, nameOf(p)] as const)));
  const contentPlaces = new Set([...built.map((b) => placeCode(RANK, b.town, b.number)), ...lower.map(nameOf)]);

  type Finding = { place: string; where: string; text: string; code: string; why: string };
  const findings = new Map<string, Finding>();
  const cache = new Map<string, Awaited<ReturnType<typeof tag>>>();
  let texts = 0;
  const noLessonUse = new Map<string, number>(); // taught by the syllabus, but at a place with no lessons yet

  for (const [i, p] of built.entries()) {
    if (TOWN !== null && p.town !== TOWN) continue;
    const before = new Set([...lower, ...places].filter((x) => x.seq < p.seq).flatMap((x) => x.items.map((it) => it.code)));
    const earlier = built.slice(Math.max(0, i - 8), i);
    const practice = everyPractice && !p.content.kana?.length && !inSetShape(RANK, p.town, p.content.practice ?? 0) ? MAX_PRACTICE : (p.content.practice ?? 0);
    // (words of earlier places come back too: all wait alike)
    const waiting = new Map(earlier.flatMap((q) => q.content.words.map((w) => [w.code, 1] as const)));
    const back = { places: [] as PlaceData[], waiting };
    for (const lesson of lessonOrder(practice)) {
      const index = practiceIndex(lesson);
      const taughtAll = new Set(before);
      for (const w of p.content.words) if (taughtBy(w.lesson, lesson)) taughtAll.add(w.code);
      for (const g of p.content.grammar) if (taughtBy(g.lesson, lesson)) taughtAll.add(g.code);
      const taught = taughtAll;
      const shown: Seen[] = [];
      for (const meets of [0, 6, 12])
        for (const seed of [1, 2, 3, 4])
          for (const firstTime of [true, false]) {
            const seen = new Map<string, number>();
            for (const q of [...earlier, p]) for (const w of q.content.words) seen.set(w.code, q === p ? Math.floor(meets / 2) : meets);
            if (index && meets) continue; // (practice does not depend on them)
            const set = inSetShape(RANK, p.town, practice);
            const { exercises } = set
              ? buildSetLesson({ place: p, earlier, before, seen, waiting, lesson, firstTime, seed })
              : index
              ? buildPracticeLesson({ place: p, earlier, before, seen, waiting, index, practice, firstTime, seed })
              : buildPlaceLesson({ place: p, earlier, before, seen, lesson: lesson as 1 | 2 | 3, firstTime, seed, back });
            // The first time through, what comes before each new word's card (the review, the words before it and
            // their practice) does not know the lesson's later new words yet, nor (until it is explained, after the
            // new words) the lesson's grammar. A new word's card may show its grammar: its example is written to show
            // it. A replay knows the whole lesson.
            const later = new Set(lesson === 3 || !firstTime ? [] : p.content.words.filter((w) => w.lesson === lesson).map((w) => w.code));
            const unexplained = new Set(lesson === 3 || !firstTime ? [] : p.content.grammar.filter((g) => g.lesson === lesson).map((g) => g.code));
            for (const x of exercises) {
              if (x.kind === "intro" && x.phrase.code) later.delete(x.phrase.code);
              // (in the market town's shape a point is first met in a sentence whose meaning is asked: lib/lesson/set.ts)
              if (set && x.kind === "choice" && x.label === "What does this mean?")
                for (const c of p.content.sentences.filter((s) => s.ja === x.prompt).flatMap((s) => s.grammar.flat())) unexplained.delete(c);
              if (x.kind === "tip" || x.kind === "match" || x.kind === "memory") unexplained.clear();
              const known = new Set([...taught].filter((c) => !later.has(c) && !unexplained.has(c)));
              const card = new Set([...taught].filter((c) => !later.has(c)));
              shown.push(...textsOf(x).map((t) => ({ ...t, known: x.kind === "intro" && t.where.endsWith("example") ? card : known, at: x.kind })));
            }
          }
      // Word cards a student can open by tapping: their example and more examples.
      // (in the fixed shape, as they are explained in this lesson)
      const explained = inSetShape(RANK, p.town, practice) ? explainedAt(p.content, lesson, built.slice(0, i).flatMap((q) => q.content.words.map((w) => w.label))) : null;
      for (const g of explained?.grammar ?? [])
        if (taught.has(g.code)) for (const e of [...g.examples, ...(g.detail?.examples ?? [])]) shown.push({ text: e.ja, where: `grammar ${g.label}: example` });
      for (const e of glossaryOf([...earlier, p], RANK, new Map())) {
        if (!taught.has(e.code)) continue;
        if (e.example) shown.push({ text: e.example.ja, where: `word card ${e.label}: example` });
        for (const m of e.more ?? []) shown.push({ text: m.ja, where: `word card ${e.label}: more examples` });
      }
      const wordsByLabel = new Map<string, string[]>();
      for (const q of [...earlier, p]) for (const w of q.content.words) wordsByLabel.set(w.label, [...(wordsByLabel.get(w.label) ?? []), w.code]);
      for (const s of new Map(shown.map((x) => [`${x.where}|${x.text}|${x.code ?? ""}|${x.known ? [...x.known].sort().join(",") : ""}`, x])).values()) {
        texts++;
        const taught = s.known ?? taughtAll;
        const name = lessonCode(placeCode(RANK, p.town, p.number), lesson, practice);
        // A word card is the word it was made from (一日: ついたち at 6-8, いちにち at 6-9, written the same).
        if (s.code) {
          if (!taught.has(s.code)) findings.set(`${name}|${s.text}|${s.code}`, { place: name, where: s.where, text: s.text, code: s.code, why: `${labelOf.get(s.code)} (taught at ${placeOf.get(s.code)})` });
          continue;
        }
        // A word shown alone (an option, a picture's word) is the word of that spelling that is known: 一日 is
        // ついたち at 6-8 and いちにち at 6-9 (by its number, not by how the check reads it).
        const same = wordsByLabel.get(s.text);
        if (same) {
          if (!same.some((c) => taught.has(c))) findings.set(`${name}|${s.text}|${same[0]}`, { place: name, where: s.where, text: s.text, code: same[0], why: `${labelOf.get(same[0])} (taught at ${placeOf.get(same[0])})` });
          continue;
        }
        const key = `${p.seq}|${s.text}`;
        if (!cache.has(key)) cache.set(key, await tag(s.text, p.seq));
        const t = cache.get(key)!;
        for (const c of t.words)
          if (taught.has(c) && !contentPlaces.has(placeOf.get(c) ?? "")) noLessonUse.set(c, (noLessonUse.get(c) ?? 0) + 1);
        for (const alts of t.grammar)
          if (alts.some((c) => taught.has(c)) && !alts.some((c) => taught.has(c) && contentPlaces.has(placeOf.get(c) ?? ""))) noLessonUse.set(alts[0], (noLessonUse.get(alts[0]) ?? 0) + 1);
        for (const c of t.words) if (!taught.has(c)) findings.set(`${name}|${s.text}|${c}`, { place: name, where: s.where, text: s.text, code: c, why: `${labelOf.get(c)} (taught at ${placeOf.get(c)}${contentPlaces.has(placeOf.get(c) ?? "") ? "" : ", a place with no lessons yet"})` });
        // A verb shown alone is in its dictionary form, which its new-word card explains (買う: politely 買います).
        const verbAlone = p.content.words.concat(earlier.flatMap((q) => q.content.words)).some((w) => w.label === s.text && (w.pos ?? "").startsWith("verb"));
        for (const alts of t.grammar)
          if (!alts.some((c) => taught.has(c)) && !(verbAlone && alts.some((c) => labelOf.get(c)?.startsWith("辞書形"))))
            findings.set(`${name}|${s.text}|${alts[0]}`, { place: name, where: s.where, text: s.text, code: alts.join("/"), why: `grammar ${alts.map((c) => labelOf.get(c)).join(" / ")} (taught at ${placeOf.get(alts[0])})` });
        for (const pr of t.problems) if (pr.why === "outside") findings.set(`${name}|${s.text}|out:${pr.text}`, { place: name, where: s.where, text: s.text, code: "-", why: `${pr.text}: not in the syllabus` });
      }
    }
  }
  const byHand = [...findings.values()].filter((f) => f.code.split("/").every((c) => BY_HAND.has(c)));
  const list = [...findings.values()].filter((f) => !byHand.includes(f));
  const noLessons = list.filter((f) => f.why.includes("no lessons yet"));
  const rest = list.filter((f) => !f.why.includes("no lessons yet"));
  console.log(`${texts} texts checked; ${list.length} findings (${noLessons.length} rely on places with no lessons yet, ${rest.length} other)`);
  if (byHand.length) console.log(`${byHand.length} more use grammar judged by hand (${[...new Set(byHand.map((f) => f.code))].join(", ")}): not counted`);
  const byWhy = new Map<string, number>();
  for (const f of noLessons) byWhy.set(f.why, (byWhy.get(f.why) ?? 0) + 1);
  console.log("\nUsed, and taught in the syllabus before, but at a place that has no lessons yet (item: texts):");
  console.log(
    [...noLessonUse.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([c, n]) => `  ${labelOf.get(c)} (${placeOf.get(c)}): ${n}`)
      .join("\n"),
  );
  if (byWhy.size) console.log([...byWhy.entries()].map(([w, n]) => `  ${w}: ${n}`).join("\n"));
  console.log("\nOther findings:");
  for (const f of all ? rest : rest.slice(0, 80)) console.log(`  ${f.place} [${f.where}] ${f.text} → ${f.why}`);
  if (!all && rest.length > 80) console.log(`  … ${rest.length - 80} more (--all)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
