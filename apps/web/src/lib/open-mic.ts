/**
 * The microphone kept open while a screen may listen. Left to itself the browser opens it anew for every answer (about
 * 1.8 s in Chrome, measured 2026-12-29), so the student waited each time, or spoke too early and was not heard. Chrome and
 * Edge on a computer can listen to a microphone already open; elsewhere the recognizer opens its own. The sound goes only
 * to the browser's recognizer: nothing is recorded or sent by us.
 */
import { nativePlugin } from "@/lib/native";

/** Chrome's `start(track)`: since 135, not on Android. (A browser without it would open a second microphone.) */
export function hearsTrack(ua: string): boolean {
  return Number(/Chrome\/(\d+)/.exec(ua)?.[1] ?? 0) >= 135 && !/Android/i.test(ua);
}
const can = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && !nativePlugin("SpeechRecognition") && hearsTrack(navigator.userAgent);

const SOUND_MS = 2500;
const POLL_MS = 40;

type Mic = { stream: MediaStream; ctx: AudioContext | null; sounds: () => boolean; timer: ReturnType<typeof setInterval> | undefined };
let mic: Promise<Mic> | null = null;
let users = 0;

/** A headset without wires sends pure silence until it has changed over to its microphone, a second or two. */
function watch(stream: MediaStream): Mic {
  let any = false;
  let ctx: AudioContext | null = null;
  let timer: Mic["timer"];
  try {
    ctx = new AudioContext();
    const ear = ctx.createAnalyser();
    ctx.createMediaStreamSource(stream).connect(ear);
    const wave = new Float32Array(ear.fftSize);
    timer = setInterval(() => {
      ear.getFloatTimeDomainData(wave);
      if (!wave.some((x) => x !== 0)) return;
      any = true;
      clearInterval(timer);
    }, POLL_MS);
  } catch {
    any = true; // (it cannot be told: go on)
  }
  return { stream, ctx, sounds: () => any || ctx?.state !== "running", timer };
}
const live = (m: Mic) => m.stream.getAudioTracks().some((t) => t.readyState === "live");

function open(): Promise<Mic> {
  const was = mic;
  const next = (async () => {
    const m = await was?.catch(() => null);
    if (m && live(m)) return m;
    if (m) end(m);
    return watch(await navigator.mediaDevices.getUserMedia({ audio: true }));
  })();
  mic = next;
  next.catch(() => mic === next && (mic = null)); // (asked again on the next tap)
  return next;
}
function end(m: Mic) {
  clearInterval(m.timer);
  m.stream.getTracks().forEach((t) => t.stop());
  void m.ctx?.close().catch(() => {});
}
function close() {
  const was = mic;
  mic = null;
  void was?.then(end, () => {});
}

/** The open microphone, once sound comes from it; null where the recognizer must open its own. Throws when not allowed. */
export async function micTrack(): Promise<MediaStreamTrack | null> {
  if (!can()) return null;
  let m: Mic;
  try {
    m = await open();
  } catch (e) {
    if ((e as { name?: string })?.name === "NotAllowedError") throw e;
    return null;
  }
  for (let t = 0; t < SOUND_MS && !m.sounds(); t += POLL_MS) await new Promise((ok) => setTimeout(ok, POLL_MS));
  return m.stream.getAudioTracks()[0] ?? null;
}
/** Whether the open microphone has sent nothing but pure silence: muted, or not the one the student speaks into. */
export const micMuted = async () => {
  const m = await mic?.catch(() => null);
  return !!m && !m.sounds();
};

/**
 * A screen that listens is up: the microphone is opened ahead if the student has allowed it before (a tap asks otherwise),
 * and closed once no such screen is left or the page is hidden. Not ahead for a Bluetooth headset: with its microphone
 * open it plays the recordings in telephone quality, so it opens at the first tap.
 */
export function holdMic(): () => void {
  if (!can()) return () => {};
  users++;
  let gone = false;
  const ahead = async () => {
    try {
      const allowed = await navigator.permissions.query({ name: "microphone" as PermissionName });
      if (allowed.state !== "granted") return;
      const inputs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput");
      const used = inputs.find((d) => d.deviceId === "default") ?? inputs[0];
      if (!used || /bluetooth|airpods/i.test(used.label) || gone || document.hidden) return;
      await open();
    } catch {
      // the first tap opens it
    }
  };
  const turned = () => (document.hidden ? close() : void ahead());
  void ahead();
  document.addEventListener("visibilitychange", turned);
  return () => {
    gone = true;
    document.removeEventListener("visibilitychange", turned);
    if (--users === 0) close();
  };
}
