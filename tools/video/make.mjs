// Renders one episode (episodes/<id>.json) to a vertical MP4: node make.mjs kyuuri
// The speech comes from Azure AI Speech, the characters from the app's Rive file, and the frames from a
// headless Chromium whose clock this script drives, so a run always gives the same video. See README.md.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const WEB = join(ROOT, "apps/web");
const OUT = join(ROOT, ".tmp/video");
const FPS = 30;
const LEAD = 0.35; // quiet at the start of a scene, before anyone speaks
const GAP = 0.45; // between two things said in one scene

// Who speaks with which voice. Changing a voice here changes the character in every episode.
const VOICES = {
  narrator: { name: "ja-JP-NanamiNeural", rate: "-8%", pitch: "0%" },
  kappa: { name: "ja-JP-AoiNeural", rate: "-5%", pitch: "+6%" },
  tanuki: { name: "ja-JP-DaichiNeural", rate: "-5%", pitch: "-4%" },
};

const id = process.argv[2];
if (!id) throw new Error("usage: node make.mjs <episode id> [--riv path]");
const rivArg = process.argv.indexOf("--riv");
const RIV = rivArg > 0 ? resolve(process.argv[rivArg + 1]) : join(WEB, "public/animations/kappa.riv");
const ep = JSON.parse(readFileSync(join(HERE, "episodes", `${id}.json`), "utf8"));
const work = join(OUT, id);
rmSync(join(work, "frames"), { recursive: true, force: true });
mkdirSync(join(work, "frames"), { recursive: true });
mkdirSync(join(OUT, "speech"), { recursive: true });

const xml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const seconds = (file) =>
  Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }));

/** One thing said, as an MP3 file. The same words in the same voice are fetched once and kept. */
function speech({ voice, text, rate }) {
  const v = VOICES[voice];
  if (!v) throw new Error(`no voice for ${voice}`);
  const ssml =
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ja-JP"><voice name="${v.name}">` +
    `<prosody rate="${rate ?? v.rate}" pitch="${v.pitch}">${xml(text)}</prosody></voice></speak>`;
  const file = join(OUT, "speech", `${createHash("sha1").update(ssml).digest("hex")}.mp3`);
  if (!existsSync(file)) {
    const region = process.env.AZURE_SPEECH_REGION || "japaneast";
    // curl rather than fetch: it goes through a proxy set in the environment, as a cloud session needs.
    execFileSync("curl", [
      "--fail", "--silent", "--show-error", "--max-time", "120", "-o", file,
      // In a cloud session the proxy puts the real key in; elsewhere set AZURE_SPEECH_KEY.
      "-H", `Ocp-Apim-Subscription-Key: ${process.env.AZURE_SPEECH_KEY || "set-by-proxy"}`,
      "-H", "Content-Type: application/ssml+xml",
      "-H", "X-Microsoft-OutputFormat: audio-48khz-96kbitrate-mono-mp3",
      "-H", "User-Agent: video-tool",
      "--data-binary", ssml,
      `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    ], { stdio: ["ignore", "inherit", "inherit"] });
  }
  return file;
}

// The timeline: each scene lasts as long as what is said in it, plus its hold.
const sounds = []; // { file, at, volume }
let t = 0;
for (const scene of ep.scenes) {
  scene.start = t;
  if (scene.sfx) sounds.push({ file: join(WEB, "public/sounds", `${scene.sfx}.mp3`), at: t, volume: 0.5 });
  let u = LEAD;
  for (const [i, say] of (scene.say ?? []).entries()) {
    const file = speech(say);
    if (i > 0) u += GAP;
    sounds.push({ file, at: t + u, volume: 1 });
    u += seconds(file);
  }
  t += (scene.say ? u : 0) + (scene.hold ?? 0.6);
  scene.end = t;
}
ep.duration = t;
const frames = Math.round(ep.duration * FPS);
console.log(`${id}: ${ep.duration.toFixed(1)} s, ${frames} frames`);

// A small server for the stage page and what it loads.
const rive = dirname(createRequire(join(WEB, "package.json")).resolve("@rive-app/webgl2"));
const fonts = join(HERE, "node_modules/@fontsource");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm", ".woff2": "font/woff2", ".riv": "application/octet-stream" };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const fontFile = path.match(/^\/fonts\/([a-z-]+)\/([a-z0-9-]+\.woff2)$/);
  const file =
    path === "/" ? join(HERE, "page.html")
    : path === "/rive.js" ? join(rive, "rive.js")
    : path === "/rive.wasm" ? join(rive, "rive.wasm")
    : path === "/characters.riv" ? RIV
    : fontFile ? normalize(join(fonts, fontFile[1], "files", fontFile[2]))
    : null;
  if (!file || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));

// require, not import: it also finds a Playwright installed globally (NODE_PATH).
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error("page:", e.message));
  await page.clock.install({ time: 0 });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  // Loading waits on the page's clock too, so keep it ticking until the characters are in.
  let ready = false;
  let failed = null;
  page.evaluate((e) => window.setup(e), ep).then(() => (ready = true), (e) => (failed = e));
  for (let i = 0; !ready; i++) {
    if (failed) throw failed;
    if (i > 600) throw new Error("the stage did not load");
    await page.clock.runFor(50);
    await new Promise((ok) => setTimeout(ok, 50));
  }
  // Let the characters settle into their idle pose (and Rive's opening screen pass) before the first frame.
  await page.clock.runFor(Number(process.env.SETTLE_MS ?? 3000));
  for (let f = 0; f < frames; f++) {
    await page.evaluate((s) => window.render(s), f / FPS);
    // 1000 / 30 in whole milliseconds: 33, 33, 34.
    await page.clock.runFor(f % 3 === 2 ? 34 : 33);
    await page.screenshot({ path: join(work, "frames", `${String(f).padStart(5, "0")}.jpg`), type: "jpeg", quality: 95 });
    if (f % 100 === 0) console.log(`  frame ${f}`);
  }
} finally {
  await browser.close();
  server.close();
}

// Frames and sounds into one file.
const out = join(OUT, `${id}.mp4`);
const inputs = sounds.flatMap((s) => ["-i", s.file]);
const mix =
  sounds.map((s, i) => `[${i + 1}:a]aresample=48000,volume=${s.volume},adelay=${Math.round(s.at * 1000)}:all=1[a${i}]`).join(";") +
  `;${sounds.map((_, i) => `[a${i}]`).join("")}amix=inputs=${sounds.length}:normalize=0,apad[a]`;
execFileSync("ffmpeg", [
  "-y", "-loglevel", "error",
  "-framerate", String(FPS), "-i", join(work, "frames", "%05d.jpg"), ...inputs,
  "-filter_complex", mix, "-map", "0:v", "-map", "[a]",
  "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
  "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-t", ep.duration.toFixed(3), "-movflags", "+faststart", out,
], { stdio: "inherit" });
console.log(out);
