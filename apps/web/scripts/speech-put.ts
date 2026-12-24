/**
 * Puts the recordings tools/speech-check chose in the place of the ones in the "speech" bucket. Run from apps/web:
 *
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech-put.ts <chosen.jsonl> --takes <folder> --backup backup/2026-12-24
 *   NODE_USE_ENV_PROXY=1 pnpm exec tsx scripts/speech-put.ts <chosen.jsonl> --undo backup/2026-12-24
 *
 * The recording there was is first copied to <backup>/<path> in the bucket (never over an older copy); --undo puts those
 * back. The new one is evened out like the rest (lib/speech-level.ts). What was said for it is added to
 * scripts/speech-accents.json, so scripts/speech.ts makes it the same way; a letter's take is only kept as a file, as its
 * voice never says it twice the same way.
 */
import { measure, RATE, shiftGain, stepsFor } from "@/lib/speech-level";

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [file, ...argv] = process.argv.slice(2);
const flag = (name: string) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
const takes = flag("--takes");
const backup = flag("--backup");
const undo = flag("--undo");
if (!file || !(undo || (takes && backup))) throw new Error("speech-put.ts <chosen.jsonl> --takes <folder> --backup <prefix>, or --undo <prefix>");

const storage = `${(process.env.SUPABASE_URL ?? "https://juisviyadgpcpqgxukog.supabase.co").replace(/\/$/, "")}/storage/v1`;
const secret = process.env.SUPABASE_SECRET_KEY;
const auth: Record<string, string> = secret ? { apikey: secret, Authorization: `Bearer ${secret}` } : {};
type Chosen = { path: string; voice: string; text: string; ssml: string; take: string };
const chosen = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Chosen);

function level(mp3: Buffer): Buffer {
  const r = spawnSync("ffmpeg", ["-loglevel", "error", "-i", "pipe:0", "-ar", String(RATE), "-ac", "1", "-f", "s16le", "pipe:1"], { input: mp3, maxBuffer: 1 << 26 });
  if (r.status !== 0 || !r.stdout?.length) throw new Error(`ffmpeg: ${r.stderr?.toString().slice(0, 300) ?? r.error}`);
  return Buffer.from(shiftGain(mp3, stepsFor(measure(new Int16Array(new Uint8Array(r.stdout).buffer, 0, r.stdout.length >> 1)))));
}

async function call(url: string, init: RequestInit, ok = (r: Response) => r.ok): Promise<Response> {
  for (let n = 1; ; n++) {
    const r = await fetch(url, init).catch((e: Error) => new Response(e.message, { status: 599 }));
    if (ok(r)) return r;
    if (n === 5 || (r.status < 500 && r.status !== 429)) throw new Error(`${url}: ${r.status} ${await r.text()}`);
    await new Promise((done) => setTimeout(done, 2000 * n));
  }
}

const put = (path: string, mp3: Buffer) =>
  call(`${storage}/object/speech/${path}`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "audio/mpeg", "Cache-Control": "max-age=86400", "x-upsert": "true" },
    body: new Uint8Array(mp3),
  });

/** Copies the recording there is, unless a copy is there already (the first one is the original). */
async function keep(path: string) {
  const old = `${storage}/object/public/speech/${backup}/${path}`;
  if ((await fetch(old, { method: "HEAD" })).ok) return;
  if ([400, 404].includes((await fetch(`${storage}/object/public/speech/${path}?v=${Date.now()}`, { method: "HEAD" })).status)) return; // (a line that had no recording)
  const r = await call(`${storage}/object/public/speech/${path}?v=${Date.now()}`, {});
  await call(
    `${storage}/object/speech/${backup}/${path}`,
    { method: "POST", headers: { ...auth, "Content-Type": "audio/mpeg" }, body: new Uint8Array(await r.arrayBuffer()) },
  );
}

async function main() {
  let done = 0;
  const queue = [...chosen];
  const worker = async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      if (undo) {
        const r = await call(`${storage}/object/public/speech/${undo}/${c.path}?v=${Date.now()}`, {});
        await put(c.path, Buffer.from(await r.arrayBuffer()));
      } else {
        const mp3 = level(readFileSync(join(takes!, c.take)));
        await keep(c.path);
        await put(c.path, mp3);
      }
      if (++done % 250 === 0 || done === chosen.length) console.error(`${done}/${chosen.length}`);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));

  const accents = join(dirname(fileURLToPath(import.meta.url)), "speech-accents.json");
  const all: Record<string, string> = existsSync(accents) ? JSON.parse(readFileSync(accents, "utf8")) : {};
  for (const c of chosen) {
    if (undo) delete all[`${c.voice}|${c.text}`];
    else if (!/^[ぁ-ゖァ-ヺ]$/.test(c.text)) all[`${c.voice}|${c.text}`] = c.ssml;
  }
  const sorted = Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(accents, `${JSON.stringify(sorted, null, 1)}\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
