/**
 * Measures the lesson recordings in the public "speech" bucket: how loud each one is, the silence before and after it
 * and its length. Prints the spread for each voice; --out writes every recording.
 * Run from apps/web, with the list of lines that speech.ts prints:
 *
 *   pnpm exec tsx scripts/speech.ts --rank n4 --lessons-only --dry > /tmp/lines.tsv
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech-levels.ts /tmp/lines.tsv --cache /tmp/speech --out /tmp/levels.tsv
 *   ... --sample 300        # only some of them, evenly spread
 *   ... --level /tmp/new    # also write the ones too loud or too quiet, evened out (lib/speech-level.ts), to a folder
 *   ... --level /tmp/new --upload   # and put those in the bucket (the Supabase key as in speech.ts)
 *
 * It changes nothing without --upload. speech.ts evens out what it makes, so this is for recordings made before that,
 * and to check. Needs ffmpeg.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { scriptArgs } from "@/lib/script-args";
import { measure, RATE, shiftGain, stepsFor } from "@/lib/speech-level";

const args = scriptArgs(process.argv.slice(2), { switches: ["--upload"], values: ["--cache", "--out", "--level", "--sample"], word: () => true });
const [list, ...more] = args.words;
const cache = args.value("--cache");
const out = args.value("--out");
const levelTo = args.value("--level");
const upload = args.has("--upload");
const sample = Number(args.value("--sample") ?? 0);
if (!list || more.length || !cache || !Number.isInteger(sample) || (upload && !levelTo)) throw new Error("usage: speech-levels.ts <lines.tsv> --cache <folder> [--out <file.tsv>] [--sample <n>]");
const storage = `${(process.env.SUPABASE_URL ?? "https://juisviyadgpcpqgxukog.supabase.co").replace(/\/$/, "")}/storage/v1/object`;
const bucket = `${storage}/public/speech`;
const secret = process.env.SUPABASE_SECRET_KEY;

type Level = { path: string; voice: string; text: string; loud: number; peak: number; lead: number; tail: number; length: number };

async function fetchTo(path: string): Promise<string> {
  const file = join(cache!, path);
  if (existsSync(file)) return file;
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`${bucket}/${path}`).catch(() => null);
    if (r?.ok) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      return file;
    }
    if (attempt === 4 || r?.status === 404 || r?.status === 400) throw new Error(`${path}: ${r?.status ?? "no answer"}`);
    await new Promise((ok) => setTimeout(ok, 500 * attempt));
  }
}

const decode = (file: string) =>
  new Promise<Int16Array>((ok, fail) => {
    const p = spawn("ffmpeg", ["-loglevel", "error", "-threads", "1", "-i", file, "-ar", String(RATE), "-ac", "1", "-f", "s16le", "pipe:1"], { stdio: ["ignore", "pipe", "inherit"] });
    const parts: Buffer[] = [];
    p.stdout.on("data", (b: Buffer) => parts.push(b));
    p.on("error", fail);
    p.on("close", (code) => {
      const b = Buffer.concat(parts);
      if (code !== 0 || b.length < 2) fail(new Error(`${file}: cannot be decoded`));
      else ok(new Int16Array(new Uint8Array(b).buffer, 0, b.length >> 1));
    });
  });

const at = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

async function main() {
  let lines = readFileSync(list, "utf8")
    .split("\n")
    .map((l) => l.split("\t"))
    .filter((l) => /^\w+\/[0-9a-f]+\.mp3$/.test(l[0]));
  if (sample && sample < lines.length) lines = Array.from({ length: sample }, (_, i) => lines[Math.floor((i * lines.length) / sample)]);
  const levels: Level[] = [];
  const failed: string[] = [];
  const queue = [...lines];
  let done = 0;
  const worker = async () => {
    for (let l = queue.shift(); l; l = queue.shift()) {
      const [path, voice, text] = l;
      try {
        levels.push({ path, voice, text, ...measure(await decode(await fetchTo(path))) });
      } catch (e) {
        failed.push(`${text}\t${(e as Error).message}`);
      }
      if (++done % 1000 === 0) console.error(`${done}/${lines.length}`);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));

  for (const voice of [...new Set(levels.map((l) => l.voice))]) {
    const mine = levels.filter((l) => l.voice === voice);
    console.log(`\n${voice}: ${mine.length} recordings`);
    for (const key of ["loud", "peak", "lead", "tail"] as const) {
      const v = mine.map((l) => l[key]).sort((a, b) => a - b);
      console.log(`  ${key.padEnd(5)} min ${v[0].toFixed(2)}  1% ${at(v, 0.01).toFixed(2)}  middle ${at(v, 0.5).toFixed(2)}  99% ${at(v, 0.99).toFixed(2)}  max ${v[v.length - 1].toFixed(2)}`);
    }
  }
  if (failed.length) console.log(`\nnot measured (${failed.length}):\n${failed.join("\n")}`);
  
  if (levelTo) {
    const changed = levels.map((l) => ({ ...l, steps: stepsFor(l) })).filter((l) => l.steps);
    const counts = new Map<string, number>();
    for (const l of changed) {
      const key = `${l.voice} ${l.steps > 0 ? "+" : ""}${l.steps}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    console.log(`\nto even out (${changed.length}), by voice and steps of 1.5 dB:\n${[...counts].sort().map(([k, n]) => `  ${k}: ${n}`).join("\n")}`);
    let sent = 0;
    const next = [...changed];
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        for (let l = next.shift(); l; l = next.shift()) {
          const mp3 = shiftGain(readFileSync(join(cache!, l.path)), l.steps);
          mkdirSync(dirname(join(levelTo, l.path)), { recursive: true });
          writeFileSync(join(levelTo, l.path), mp3);
          if (!upload) continue;
          const r = await fetch(`${storage}/speech/${l.path}`, {
            method: "POST",
            headers: { ...(secret ? { apikey: secret, Authorization: `Bearer ${secret}` } : {}), "Content-Type": "audio/mpeg", "Cache-Control": "max-age=86400", "x-upsert": "true" },
            body: new Uint8Array(mp3),
          });
          if (!r.ok) throw new Error(`upload ${l.path}: ${r.status} ${await r.text()}`);
          if (++sent % 250 === 0) console.error(`uploaded ${sent}/${changed.length}`);
        }
      }),
    );
    if (upload) console.log(`uploaded ${sent}`);
  }
  if (out) writeFileSync(out, ["path\tvoice\ttext\tloud\tpeak\tlead\ttail\tlength", ...levels.map((l) => [l.path, l.voice, l.text, l.loud.toFixed(2), l.peak.toFixed(2), l.lead, l.tail, l.length].join("\t"))].join("\n") + "\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
