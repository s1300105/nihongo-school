// Renders one episode (episodes/<id>.json) to a vertical MP4 with Remotion: node make.mjs kyuuri
// This script fetches the speech (Azure AI Speech), times the scenes, puts what the video loads into public/
// and runs the render. The picture itself is in src/. See README.md.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const WEB = join(ROOT, "apps/web");
const OUT = join(ROOT, ".tmp/video");
const PUBLIC = join(HERE, "public");
const FPS = 30;
const LEAD = 0.35; // quiet at the start of a scene, before anyone speaks
const GAP = 0.45; // between two things said in one scene

// Who speaks with which voice. Changing a voice here changes the character in every episode.
const VOICES = {
  narrator: { name: "ja-JP-NanamiNeural", rate: "-8%", pitch: "0%" },
  // The storyteller, in English (the Japanese words in a story are said by `narrator`).
  en: { name: "en-US-AvaMultilingualNeural", lang: "en-US", rate: "+6%", pitch: "0%" },
  kappa: { name: "ja-JP-AoiNeural", rate: "-5%", pitch: "+6%" },
  tanuki: { name: "ja-JP-DaichiNeural", rate: "-5%", pitch: "-4%" },
};

const id = process.argv[2];
if (!id) throw new Error("usage: node make.mjs <episode id> [--riv path]");
const rivArg = process.argv.indexOf("--riv");
const RIV = rivArg > 0 ? resolve(process.argv[rivArg + 1]) : join(WEB, "public/animations/kappa.riv");
const ep = JSON.parse(readFileSync(join(HERE, "episodes", `${id}.json`), "utf8"));

// What the video loads, all under public/ (not committed).
for (const dir of ["fonts", "sounds", "speech"]) mkdirSync(join(PUBLIC, dir), { recursive: true });
mkdirSync(OUT, { recursive: true });
const modules = join(HERE, "node_modules");
copyFileSync(join(modules, "@rive-app/webgl2-advanced/rive.wasm"), join(PUBLIC, "rive.wasm"));
copyFileSync(RIV, join(PUBLIC, "characters.riv"));
for (const [family, files] of Object.entries({
  nunito: ["nunito-latin-800-normal.woff2", "nunito-latin-900-normal.woff2"],
  "zen-maru-gothic": ["zen-maru-gothic-japanese-700-normal.woff2", "zen-maru-gothic-japanese-900-normal.woff2"],
})) {
  for (const f of files) copyFileSync(join(modules, "@fontsource", family, "files", f), join(PUBLIC, "fonts", f));
}

const xml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const seconds = (file) =>
  Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }));
const frames = (s) => Math.round(s * FPS);

/** One thing said, as an MP3 under public/speech. The same words in the same voice are fetched once and kept. */
function speech({ voice, text, rate }) {
  const v = VOICES[voice];
  if (!v) throw new Error(`no voice for ${voice}`);
  const ssml =
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${v.lang ?? "ja-JP"}"><voice name="${v.name}">` +
    `<prosody rate="${rate ?? v.rate}" pitch="${v.pitch}">${xml(text)}</prosody></voice></speak>`;
  const name = `speech/${createHash("sha1").update(ssml).digest("hex")}.mp3`;
  const file = join(PUBLIC, name);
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
  return { src: name, seconds: seconds(file) };
}

// The timeline, in frames: each scene lasts as long as what is said in it, plus its hold.
let t = 0;
const scenes = ep.scenes.map((scene) => {
  const from = frames(t);
  let u = LEAD;
  const says = (scene.say ?? []).map((say, i) => {
    const clip = speech(say);
    if (i > 0) u += GAP;
    const at = t + u;
    u += clip.seconds;
    return { voice: say.voice, src: clip.src, from: frames(at), frames: frames(clip.seconds) };
  });
  t += (says.length ? u : 0) + (scene.hold ?? 0.6);
  if (scene.sfx) copyFileSync(join(WEB, "public/sounds", `${scene.sfx}.mp3`), join(PUBLIC, "sounds", `${scene.sfx}.mp3`));
  const { say: _say, hold: _hold, ...rest } = scene;
  return { ...rest, from, frames: frames(t) - from, says };
});
const props = { id, series: ep.series ?? "", durationInFrames: frames(t), scenes };
const propsFile = join(OUT, `${id}.props.json`);
writeFileSync(propsFile, JSON.stringify(props, null, 2));
console.log(`${id}: ${t.toFixed(1)} s, ${props.durationInFrames} frames`);

// In a cloud session Chromium is already there; elsewhere Remotion fetches its own.
const shell = "/opt/pw-browsers/chromium_headless_shell";
// With --frames=…, only those frames are drawn, as pictures in a folder.
const some = process.argv.slice(3).filter((a) => a.startsWith("--frames=") || a.startsWith("--image-format="));
const out = join(OUT, some.length ? `${id}-frames` : `${id}.mp4`);
execFileSync("npx", [
  "remotion", "render", "src/index.ts", "Episode", out, `--props=${propsFile}`,
  // One frame at a time: the characters come out wrong when several browser tabs draw at once.
  "--concurrency=1", "--gl=swangle", "--log=warn",
  ...(existsSync(shell) ? [`--browser-executable=${shell}`] : []),
  ...(some.length ? some : ["--crf=18"]),
], { cwd: HERE, stdio: "inherit" });
console.log(out);
