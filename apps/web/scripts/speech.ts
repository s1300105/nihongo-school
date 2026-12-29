/**
 * Makes the lesson recordings: every line the place lessons can play (lib/speech.ts speechLines), read by Azure
 * neural voices and stored in the public "speech" bucket under the name the player looks for. Lines already in the
 * bucket are skipped, so running it again only makes what is new. Run from apps/web:
 *
 *   pnpm exec tsx scripts/speech.ts --dry          # list what would be made, and how many characters
 *   pnpm exec tsx scripts/speech.ts --list         # the same as JSON lines { path, voice, text, say }, for tools/speech-check
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech.ts --missing   # list the lines the bucket has no recording for,
 *                                                                    # or an empty one; makes nothing, exit code 1 if any
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech.ts --out /tmp/speech   # make them into a folder only
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech.ts --from /tmp/speech  # upload, taking what is in the folder
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech.ts                     # make and upload what is missing
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech.ts --rank n4           # the same for N4's places (N5 by default)
 *
 * A kana letter said on its own (あ, カ) is read by the HD voice (ja-JP-Nanami:DragonHDLatestNeural), which sounds less
 * like a machine on so short a sound, then cleaned up with ffmpeg (silence trimmed, soft start and end, even
 * loudness); it is stored under the default voice's name, so the player finds it as before. Needs ffmpeg.
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech.ts --letters   # make every letter again (after a change here)
 * A tile, word or reading of one kana (the は of あれは店です) is another recording, は・わ, in the default voice: the
 * letter's sounded like someone else next to the other tiles. How each is said is in scripts/speech-accents.json.
 *
 * Every recording is evened out to the same loudness (lib/speech-level.ts), so ffmpeg is needed for all of them;
 * scripts/speech-levels.ts measures the ones in the bucket.
 *
 * The kappa's lines (voice aoi) are read at rate -10%, as in its videos (docs/キャラクター素材の受け渡し.md).
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech.ts --kappa     # make every kappa line again
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech.ts --remake 入口   # also these texts again (a reading was corrected)
 *
 * Besides the lesson lines, every word (the lesson words and the N5–N1 word list, data/levels/vocab.csv) gets a
 * recording of its own for word cards and the dictionary (lib/speech.ts wordLines). --lessons-only leaves them out.
 *
 * The readings offered as answers ("How do you read this word?") are read when tapped, so they are made too
 * (lib/lesson/made-up.ts).
 *
 * A line that sounds wrong (a misreading, an odd accent or pause) is fixed in content/syllabus/<rank>/speech-fixes.json:
 *   { "<the text as shown>": { "say": "<what to read instead, e.g. in kana, with 、 for a pause>" } }
 *   { "<the text as shown>": { "ssml": "<SSML inside <voice>, e.g. <prosody> or <break>>" } }
 *   { "<the text as shown>": { "file": "speech-files/<name>.mp3" } }   (a recording made elsewhere: a person, or
 *     Azure Speech Studio's Audio Content Creation; the path is relative to content/syllabus/<rank>)
 * In "say", only the word that is misread goes in kana (今、午後よじです。), and the rest stays in kanji: a line all in kana is
 * read flat, as the voice no longer sees its words, and some sounds blur (はし heard as わし).
 * 辛い in a sentence needs no entry: it is always read からい (see SPICY below).
 * A line whose accent the voice gets wrong is in scripts/speech-accents.json ("<voice>|<text>": SSML inside <voice>),
 * which tools/speech-check writes: it listens to every recording by machine. It goes before the "say" of a fix, and is
 * made when its recording is missing, or for all of them with --accents.
 *
 * A line whose pitch was moved by hand (tools/speech-check/bend.py) is in scripts/speech-bent.json: this script cannot make
 * it, so the recording there is stays, unless it is missing or named in --remake.
 *
 * A fixed line keeps its name (the player still finds it by its text). It is made again when its fix (or its accent) has
 * changed since, or was taken out: what each was made from is kept in the bucket (made.json, lib/speech-made.ts).
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech.ts --mark      # only write there that the fixed lines' recordings are
 *                                                                    # made from the fixes as they are now; makes nothing
 *
 * --at-once 12 makes that many at a time (4 by default): for a long list.
 *
 * Env: SPEECH_REGION (default japaneast), SUPABASE_URL (default the production project). The Azure key
 * (Ocp-Apim-Subscription-Key) and the Supabase secret key (apikey) are added by the session's network proxy; set
 * AZURE_SPEECH_KEY / SUPABASE_SECRET_KEY to send them yourself elsewhere.
 */
import { placeCode } from "@/lib/lesson/code";
import { buildPlace, type BuiltPlace } from "@/lib/syllabus/content";
import { kanaBefore, loadVocab, offlineTagger, pictureCodes, notesFor, placeFiles, ROOT, wordCategories } from "@/lib/syllabus/offline";
import { madeUpLines } from "@/lib/lesson/made-up";
import { measure, RATE, shiftGain, stepsFor } from "@/lib/speech-level";
import { speechArgs } from "@/lib/script-args";
import { isToMake, MADE_AT, madeOf, readAsMade, withMade, type Made } from "@/lib/speech-made";
import { KANA_LETTER, LINE_SAY, speechLines, speechPath, VOICES, wordLines, type SpeechLine } from "@/lib/speech";

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const args = speechArgs(process.argv.slice(2));
const dry = args.has("--dry");
const missingOnly = args.has("--missing");
/** The rank whose places are read (--rank n4); N5 by default. A recording's name comes from its text and voice
 * only, so a line both ranks share is made once. */
const RANK = args.value("--rank") ?? "n5";
const outDir = args.value("--out");
const fromDir = args.value("--from");
const lessonsOnly = args.has("--lessons-only");
const lettersOnly = args.has("--letters");
const accentsOnly = args.has("--accents");
const kappaOnly = args.has("--kappa");
const remake = new Set((args.value("--remake") ?? "").split(",").filter(Boolean));
const region = process.env.SPEECH_REGION ?? "japaneast";
const supabase = (process.env.SUPABASE_URL ?? "https://juisviyadgpcpqgxukog.supabase.co").replace(/\/$/, "");
const azureKey = process.env.AZURE_SPEECH_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;

/** A kana letter said on its own: read by the HD voice and cleaned up (see above). */
const LETTER_VOICE = "ja-JP-Nanami:DragonHDLatestNeural";
const isLetter = (l: SpeechLine) => KANA_LETTER.test(l.text) && l.voice === "nanami" && !fixOf(l);
/** A tile, word or reading of one kana (は・わ, き・き): in the default voice like the rest, cleaned up like a letter. */
const isOneKana = (l: SpeechLine) => /^([ぁ-ゖァ-ヺ])・[ぁ-ゖァ-ヺ]$/.test(l.text) && !fixOf(l)?.file;
// (stop_periods=1: only what comes before the first pause. This voice may add a breath or a second sound after the
// letter, and leaving the pauses out glued it on: の was heard with something behind it. The same filter is in
// tools/speech-check/fix.py, which makes a few takes of each letter and keeps the clearest.)
const LETTER_FILTER = [
  "silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=1:stop_threshold=-45dB:stop_duration=0.05",
  "afade=t=in:d=0.012",
  "areverse,afade=t=in:d=0.04,areverse",
  "adelay=120",
  "apad=pad_dur=0.15",
  "loudnorm=I=-18:TP=-2",
].join(",");

function polish(mp3: Buffer): Buffer {
  const r = spawnSync("ffmpeg", ["-loglevel", "error", "-i", "pipe:0", "-af", LETTER_FILTER, "-ar", "24000", "-ac", "1", "-b:a", "48k", "-f", "mp3", "pipe:1"], { input: mp3, maxBuffer: 1 << 24 });
  if (r.status !== 0 || !r.stdout?.length) throw new Error(`ffmpeg: ${r.stderr?.toString().slice(0, 300) ?? r.error}`);
  return r.stdout;
}

/** As loud as the other recordings (lib/speech-level.ts): the voices differ by up to 5 dB as they come. */
function level(mp3: Buffer): Buffer {
  const r = spawnSync("ffmpeg", ["-loglevel", "error", "-i", "pipe:0", "-ar", String(RATE), "-ac", "1", "-f", "s16le", "pipe:1"], { input: mp3, maxBuffer: 1 << 26 });
  if (r.status !== 0 || !r.stdout?.length) throw new Error(`ffmpeg: ${r.stderr?.toString().slice(0, 300) ?? r.error}`);
  const pcm = new Int16Array(new Uint8Array(r.stdout).buffer, 0, r.stdout.length >> 1);
  return Buffer.from(shiftGain(mp3, stepsFor(measure(pcm))));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
type Fix = { say?: string; ssml?: string; file?: string; note?: string };
const fixFile = join(ROOT, "content/syllabus", RANK, "speech-fixes.json");
const fixes: Record<string, Fix> = existsSync(fixFile) ? JSON.parse(readFileSync(fixFile, "utf8")) : {};
/** 辛い in a sentence is からい in every line of the lessons (spicy), and the voice reads it つらい (painful) in about half of
 * them: このカレーは辛いですか. Such a line counts as fixed without being in the list. (つらい is to be written in kana.) */
const SPICY = /(?<!塩)辛(?=[いくか])/g;
const spicy = (text: string): Fix | undefined => (!text.includes("・") && text.search(SPICY) >= 0 ? { say: text.replace(SPICY, "から") } : undefined);
const fixOf = (l: SpeechLine) => fixes[l.text] ?? (l.say === l.text ? spicy(l.text) : undefined);
/** The texts fixed in the other rank's list: a line both ranks share has one recording, which keeps that fix. */
const fixedElsewhere = new Set(
  ["n5", "n4"].filter((r) => r !== RANK).flatMap((r) => {
    const file = join(ROOT, "content/syllabus", r, "speech-fixes.json");
    return existsSync(file) ? Object.keys(JSON.parse(readFileSync(file, "utf8")) as object) : [];
  }),
);
/** "<voice>|<text>" -> the SSML that gives the line its right accent, found by tools/speech-check (see its README). */
const accents: Record<string, string> = JSON.parse(readFileSync(join(ROOT, "apps/web/scripts/speech-accents.json"), "utf8"));
const accentOf = (l: SpeechLine) => (fixOf(l)?.file ? undefined : accents[`${l.voice}|${l.text}`]);

/** The lines ("<voice>|<text>") whose recording is better than what would be made here (see above). */
const bent = new Set<string>(JSON.parse(readFileSync(join(ROOT, "apps/web/scripts/speech-bent.json"), "utf8")));

/** The kappa (voice aoi) speaks a little slower, as in its videos (docs/キャラクター素材の受け渡し.md). */
const KAPPA_RATE = "-10%";
const ssml = (l: SpeechLine) => {
  const accent = accentOf(l);
  const body = accent && l.voice === "aoi" ? `<prosody rate="${KAPPA_RATE}">${accent}</prosody>` : (accent ?? fixOf(l)?.ssml);
  return body !== undefined
    ? `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="ja-JP"><voice name="${VOICES[l.voice]}">${body}</voice></speak>`
    : plainSsml({ ...l, say: fixOf(l)?.say ?? l.say });
};
const plainSsml = (l: SpeechLine) => {
  const body = l.say === l.text ? esc(l.text) : `<sub alias="${esc(l.say)}">${esc(l.text)}</sub>`;
  return (
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ja-JP"><voice name="${isLetter(l) ? LETTER_VOICE : VOICES[l.voice]}">` +
    (l.voice === "aoi" ? `<prosody rate="${KAPPA_RATE}">${body}</prosody>` : body) +
    `</voice></speak>`
  );
};

async function synthesize(l: SpeechLine): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        ...(azureKey ? { "Ocp-Apim-Subscription-Key": azureKey } : {}),
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "nihongo-speech",
      },
      body: ssml(l),
    });
    if (r.ok) {
      const mp3 = Buffer.from(await r.arrayBuffer());
      return level(isLetter(l) || isOneKana(l) ? polish(mp3) : mp3);
    }
    // The free tier allows 20 requests a minute: wait and try again when it says so.
    if (r.status === 429 && attempt < 8) {
      await new Promise((ok) => setTimeout(ok, 4000 * attempt));
      continue;
    }
    throw new Error(`Azure ${r.status} for ${l.voice} "${l.text}": ${(await r.text()).slice(0, 200)}`);
  }
}

const auth = secret ? { apikey: secret, Authorization: `Bearer ${secret}` } : {};

/** The names already in the bucket, per voice folder. An empty file does not count: it plays nothing. */
async function existing(voice: string): Promise<Set<string>> {
  const names = new Set<string>();
  for (let offset = 0; ; offset += 1000) {
    const r = await fetch(`${supabase}/storage/v1/object/list/speech`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ prefix: voice, limit: 1000, offset }),
    });
    if (!r.ok) throw new Error(`list ${voice}: ${r.status} ${await r.text()}`);
    const page = (await r.json()) as { name: string; metadata: { size?: number } | null }[];
    for (const f of page) if (f.metadata?.size !== 0) names.add(`${voice}/${f.name}`);
    if (page.length < 1000) return names;
  }
}

/** What the fixed lines were made from (lib/speech-made.ts). Nothing yet the first time; any other failure stops the run. */
async function readMade(): Promise<Made> {
  const list = await fetch(`${supabase}/storage/v1/object/list/speech`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: "", search: MADE_AT, limit: 100 }),
  });
  if (!list.ok) throw new Error(`list ${MADE_AT}: ${list.status} ${await list.text()}`);
  if (!((await list.json()) as { name: string }[]).some((f) => f.name === MADE_AT)) return {};
  const r = await fetch(`${supabase}/storage/v1/object/authenticated/speech/${MADE_AT}`, { headers: auth, cache: "no-store" });
  if (!r.ok) throw new Error(`${MADE_AT}: ${r.status} ${await r.text()}`);
  return readAsMade(await r.json());
}
/** (Read again just before: another run may have added to it.) */
async function addMade(now: Record<string, string | null>) {
  if (!Object.keys(now).length) return;
  const all = withMade(await readMade(), now);
  const r = await fetch(`${supabase}/storage/v1/object/speech/${MADE_AT}`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json", "Cache-Control": "no-cache", "x-upsert": "true" },
    body: JSON.stringify(all),
  });
  if (!r.ok) throw new Error(`upload ${MADE_AT}: ${r.status} ${await r.text()}`);
}

async function upload(path: string, mp3: Buffer) {
  const r = await fetch(`${supabase}/storage/v1/object/speech/${path}`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "audio/mpeg", "Cache-Control": "max-age=86400", "x-upsert": "true" },
    body: new Uint8Array(mp3),
  });
  if (!r.ok) throw new Error(`upload ${path}: ${r.status} ${await r.text()}`);
}

async function main() {
  const { tag, places } = await offlineTagger(RANK);
  const pictures = pictureCodes();
  const categories = wordCategories(RANK);
  const { notes, grammarNotes, explanations } = notesFor(RANK);
  const built: BuiltPlace[] = [];
  for (const [town, number, file] of placeFiles(RANK)) {
    const place = places.find((p) => p.town === town && p.number === number);
    if (!place) continue;
    const { errors, built: b } = await buildPlace(place, file, tag, { pictures, categories, notes, grammarNotes, explanations, kanaBefore: kanaBefore(places, place.seq) });
    if (errors.length) throw new Error(`${placeCode(RANK, town, number)} has problems; run scripts/syllabus-content.ts`);
    built.push(b);
  }
  const words = lessonsOnly
    ? []
    : wordLines([...built.flatMap((b) => b.words.map((w) => ({ label: w.label, reading: w.reading }))), ...loadVocab().map((v) => ({ label: v.lemma, reading: v.reading }))]);
  // (a line of the content and a made-up answer written alike are one recording: the content's reading is kept)
  const byName = new Map<string, SpeechLine>();
  for (const l of [...speechLines(built), ...words, ...madeUpLines(built)]) {
    const key = `${l.voice}|${l.text}`;
    if (!byName.has(key)) byName.set(key, l);
  }
  const all = [...byName.values()];
  const lines = lettersOnly ? all.filter(isLetter) : kappaOnly ? all.filter((l) => l.voice === "aoi") : accentsOnly ? all.filter(accentOf) : all;
  const chars = lines.reduce((n, l) => n + l.say.length, 0);
  console.error(`${lines.length} lines (${words.length} words), ${chars} characters, from ${built.length} places`);
  // (against every line, so --letters and --kappa do not call the other lines' fixes unused)
  const unused = Object.keys(fixes).filter((t) => !all.some((l) => l.text === t));
  if (unused.length) console.error(`speech-fixes.json: no line has this text: ${unused.join(" / ")}`);
  if (args.has("--list")) {
    // (say: the words that are read, with a fix's own SSML left out)
    const read = (l: SpeechLine) => fixOf(l)?.say ?? fixOf(l)?.ssml?.replace(/<sub alias="([^"]*)">[^<]*<\/sub>/g, "$1").replace(/<break[^>]*>/g, "、").replace(/<[^>]*>/g, "") ?? l.say;
    for (const l of lines) console.log(JSON.stringify({ path: speechPath(l.text, l.voice), voice: l.voice, text: l.text, say: read(l) }));
    return;
  }
  if (dry) {
    for (const l of lines) console.log(`${speechPath(l.text, l.voice)}\t${l.voice}\t${l.text}${l.say !== l.text ? `\t(${l.say})` : ""}${fixOf(l) ? "\tFIXED" : ""}`);
    return;
  }
  const have = new Set<string>();
  if (outDir) {
    for (const l of lines) if (existsSync(join(outDir, speechPath(l.text, l.voice)))) have.add(speechPath(l.text, l.voice));
  } else {
    for (const v of Object.keys(VOICES)) for (const n of await existing(v)) have.add(n);
  }
  if (missingOnly) {
    const missing = lines.filter((l) => !have.has(speechPath(l.text, l.voice)));
    for (const l of missing) console.log(`${speechPath(l.text, l.voice)}\t${l.voice}\t${l.text}`);
    console.error(`${missing.length} of ${lines.length} lines have no recording`);
    process.exitCode = missing.length ? 1 : 0;
    return;
  }
  const stays = (l: SpeechLine) => bent.has(`${l.voice}|${l.text}`) && have.has(speechPath(l.text, l.voice)) && !remake.has(l.text);
  const corrected = (l: SpeechLine) => !!fixOf(l) || l.text in LINE_SAY;
  const from = (l: SpeechLine) => {
    const f = fixOf(l)?.file;
    return madeOf(f ? readFileSync(join(ROOT, "content/syllabus", RANK, f)) : ssml(l));
  };
  if (args.has("--mark")) {
    const there = lines.filter((l) => corrected(l) && !stays(l) && have.has(speechPath(l.text, l.voice)));
    // (a mark that says otherwise is a fix changed since: its recording is to be made again, not marked)
    const before = await readMade();
    const other = there.filter((l) => (before[speechPath(l.text, l.voice)] ?? from(l)) !== from(l));
    if (other.length) throw new Error(`made from other fixes than now, nothing is marked (run without --mark to make them): ${other.map((l) => l.text).join(" / ")}`);
    await addMade(Object.fromEntries(there.map((l) => [speechPath(l.text, l.voice), from(l)])));
    console.error(`${there.length} marked as made from their fixes`);
    return;
  }
  const made = outDir ? {} : await readMade();
  const wanted = (l: SpeechLine) => isToMake({ path: speechPath(l.text, l.voice), corrected: corrected(l), elsewhere: fixedElsewhere.has(l.text), stays: stays(l), asked: remake.has(l.text), from: from(l) }, have, made);
  const todo = (lettersOnly || kappaOnly || accentsOnly ? lines.filter((l) => !stays(l)) : lines.filter(wanted));
  console.error(`${todo.length} to make (${lines.length - todo.length} already there)`);
  let done = 0;
  const now: Record<string, string | null> = {};
  // A few at a time: the service answers quickly, and 429s are retried.
  const queue = [...todo];
  const worker = async () => {
    for (let l = queue.shift(); l; l = queue.shift()) await makeOne(l);
  };
  const makeOne = async (l: SpeechLine) => {
    const path = speechPath(l.text, l.voice);
    const local = fromDir && join(fromDir, path);
    const file = fixOf(l)?.file;
    const mp3 = file
      ? readFileSync(join(ROOT, "content/syllabus", RANK, file))
      : local && existsSync(local) && !fixOf(l) && !(path in made) // (once corrected: the folder may still have that one)
        ? readFileSync(local)
        : await synthesize(l);
    if (outDir) {
      mkdirSync(dirname(join(outDir, path)), { recursive: true });
      writeFileSync(join(outDir, path), mp3);
    } else {
      await upload(path, mp3);
      if (corrected(l)) now[path] = from(l);
      else if (path in made) now[path] = null;
    }
    if (++done % 250 === 0 || done === todo.length) console.error(`${done}/${todo.length}`);
  };
  // (kept also when a line fails, so that the next run does not make the others again)
  const ran = await Promise.allSettled(Array.from({ length: Math.min(Number(args.value("--at-once") ?? 4), todo.length) }, worker));
  if (!outDir) await addMade(now);
  const failed = ran.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
