"use client";

/**
 * Sounds and speech for the lesson player. Sound effects are short files in public/sounds (made by
 * tools/sounds/make.py), with tones made in the browser if a file cannot play. Japanese is read from recordings
 * (lib/speech.ts: the public "speech" bucket). Only a text the bucket says it has no recording of is read by the
 * browser's speech engine, which sounds like someone else: a recording cut off by the next one, or one that fails to
 * load, is never replaced by it (2026-12-23).
 * A recording is fetched whole, its silent start cut off (lib/clip.ts), and kept: what a screen can say is fetched as
 * it opens (prepareSpeech), so a tap is answered at once.
 * How loud an effect plays is in its file (LEVEL in make.py): the iPhone's Safari ignores `volume`.
 * Sound effects can be turned off (kept in localStorage).
 */
import { readyClip } from "@/lib/clip";
import { buzz } from "@/lib/native";
import { speechUrl, type Voice, wordSpeechText } from "@/lib/speech";

const KEY = "sound-off";
export const soundOn = () => typeof window !== "undefined" && localStorage.getItem(KEY) !== "1";
export const setSound = (on: boolean) => localStorage.setItem(KEY, on ? "0" : "1");

let ctx: AudioContext | null = null;
function audio() {
  if (typeof window === "undefined") return null;
  ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  return ctx;
}

function tone(freq: number, start: number, length: number, type: OscillatorType = "sine", gain = 0.12) {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, a.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, a.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + length);
  o.connect(g).connect(a.destination);
  o.start(a.currentTime + start);
  o.stop(a.currentTime + start + length + 0.05);
}

const FILES = {
  right: "/sounds/right.mp3",
  wrong: "/sounds/wrong.mp3",
  done: "/sounds/done.mp3",
  tap: "/sounds/tap.mp3",
  scribble: "/sounds/scribble.mp3", // Kappa's homework: a pencil, the notebook handed over, Kappa pleased with himself
  swish: "/sounds/swish.mp3",
  sparkle: "/sounds/sparkle.mp3",
  ring: "/sounds/ring.mp3", // phone calls: one ring, the line opening, hanging up
  connect: "/sounds/connect.mp3",
  hangup: "/sounds/hangup.mp3",
} as const;
type Kind = keyof typeof FILES;
const loaded = new Map<Kind, HTMLAudioElement>();
function sample(kind: Kind) {
  let a = loaded.get(kind);
  if (!a) {
    a = new Audio(FILES[kind]);
    a.preload = "auto";
    loaded.set(kind, a);
  }
  return a;
}
/** The effects each screen plays, loaded ahead: `now` for the first answer, `later` once an effect is heard (by then
 * the screen and its first recording are in, so on a slow line they do not wait behind the end's fanfare). */
export const SOUNDS = {
  lesson: { now: ["tap", "right", "wrong"], later: ["done"] },
  homework: { now: ["tap", "right", "wrong"], later: ["scribble", "swish", "sparkle", "done"] }, // a lesson in which Kappa hands in his homework
  call: { now: ["ring", "connect"], later: ["right", "wrong", "hangup", "done"] },
  meet: { now: ["right", "wrong"], later: ["done"] }, // a talk on the road: no phone
  test: { now: ["tap"], later: ["done"] }, // the tengu's gate: it does not say what was right
} as const satisfies Record<string, { now: readonly Kind[]; later: readonly Kind[] }>;
let waiting: readonly Kind[] = [];
/** Starts loading a screen's effects (call once it is up). With the sound off nothing is loaded: an effect turned on
 * later loads when it first plays. */
export function preloadSounds({ now, later }: { now: readonly Kind[]; later: readonly Kind[] }) {
  if (typeof window === "undefined" || !soundOn()) return;
  now.forEach(sample);
  waiting = later;
}

/** The tones used before the files, kept for when a file cannot play. */
function synth(kind: Kind) {
  if (kind === "right") {
    tone(784, 0, 0.12, "triangle");
    tone(1175, 0.09, 0.22, "triangle");
  } else if (kind === "wrong") {
    tone(220, 0, 0.25, "sine", 0.1);
    tone(196, 0.12, 0.3, "sine", 0.08);
  } else if (kind === "tap" || kind === "swish") {
    tone(660, 0, 0.05, "triangle", 0.05);
  } else if (kind === "sparkle") {
    [1568, 2093, 2637].forEach((f, i) => tone(f, i * 0.05, 0.2, "sine", 0.04));
  } else if (kind === "ring") {
    [1318, 1568, 2093, 1568].forEach((f, i) => tone(f, i * 0.1, 0.2, "triangle", 0.06));
  } else if (kind === "connect") {
    tone(880, 0, 0.15, "triangle", 0.06);
    tone(1318, 0.09, 0.2, "triangle", 0.06);
  } else if (kind === "hangup") {
    tone(1046, 0, 0.15, "triangle", 0.06);
    tone(659, 0.14, 0.25, "triangle", 0.06);
  } else if (kind === "scribble") {
    // no tone sounds like a pencil: stay quiet
  } else {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, "triangle", 0.1));
  }
}

/** Plays an effect; the function it returns stops it (for a long one, such as the pencil, cut short). */
export function play(kind: Kind): () => void {
  if (kind === "right" || kind === "wrong") buzz(kind); // the iOS app also taps the phone, sound on or off
  if (!soundOn()) return () => {};
  try {
    const s = sample(kind);
    // (a copy, so quick taps can overlap; one still loading plays itself, as a copy would load the file again)
    const a = s.readyState < HTMLMediaElement.HAVE_CURRENT_DATA && s.paused ? s : (s.cloneNode(true) as HTMLAudioElement);
    // The rest load once this one is heard, not beside it: on a slow line a call's first ring waited for them all.
    const rest = () => {
      waiting.forEach(sample);
      waiting = [];
    };
    let stopped = false;
    a.play().then(rest, () => {
      if (!stopped) synth(kind); // (stopped before it was heard: not a file that cannot play)
      rest();
    });
    return () => {
      stopped = true;
      a.pause();
    };
  } catch {
    // Sound is a nicety; never let it break the lesson.
    return () => {};
  }
}

/** The browser's own voice, for text with no recording. */
function browserSpeak(text: string, slow: boolean, end: () => void = beginSpeaking(), who?: string): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    end();
    return false;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP";
  u.rate = slow ? 0.6 : 0.95;
  const voice = synth.getVoices().find((v) => v.lang.startsWith("ja"));
  if (voice) u.voice = voice;
  const heard = hearing(who);
  u.onstart = heard.on;
  u.onend = () => (heard.off(), end());
  u.onerror = () => (heard.off(), end());
  synth.speak(u);
  return true;
}

// Who is heard now: set (by the `who` a reading was asked for with, such as "caller") only while its sound really
// plays, from the audio's "playing" (or the browser voice's start) to its end, failure, pause or replacement; not while
// it is fetched, nor in the pause between lines. A call's caller talks by it (components/play/call.tsx).
let audible: { who: string; me: object } | null = null;
const audibleListeners = new Set<() => void>();
const setAudible = (a: { who: string; me: object } | null) => {
  if (audible === a) return;
  audible = a;
  for (const l of audibleListeners) l();
};
/** Marks one reading as heard while it plays (nothing when it has no `who`). */
function hearing(who?: string) {
  const me = {};
  return {
    on: () => who && setAudible({ who, me }),
    off: () => audible?.me === me && setAudible(null),
  };
}
export const heardNow = () => audible?.who ?? null;
export function onHeardChange(l: () => void) {
  audibleListeners.add(l);
  return () => {
    audibleListeners.delete(l);
  };
}

// Whether Japanese is being read aloud now. Each reading takes a turn (a newer one replaces it); a turn ends when
// its audio ends, fails, is replaced or stopped, and at the latest after MAX_SPEAK_MS (so a stalled recording
// never counts as speaking for long).
let turn = 0;
let current: { stop: () => void } | null = null; // the recording being fetched or played
let playing = 0; // (speakAll's runs: a newer one, or a stop, ends the last)
let speakingNow = false;
const listeners = new Set<() => void>();
const MAX_SPEAK_MS = 15000;
let guard: ReturnType<typeof setTimeout> | null = null;
function setSpeaking(on: boolean) {
  if (guard) clearTimeout(guard);
  guard = on ? setTimeout(() => setSpeaking(false), MAX_SPEAK_MS) : null;
  if (speakingNow === on) return;
  speakingNow = on;
  for (const l of listeners) l();
}
/** Starts a reading's turn; the returned function ends it (only if no newer reading has started). */
function beginSpeaking(): () => void {
  const me = ++turn;
  setSpeaking(true);
  return () => {
    if (me === turn) setSpeaking(false);
  };
}
export const isSpeaking = () => speakingNow;
/** Stops whatever is being read aloud (a reading or a run of lines), as when the lesson moves on. */
export function stopSpeaking() {
  if (typeof window === "undefined") return;
  ++playing;
  stopRecording();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  ++turn;
  setSpeaking(false);
  setAudible(null);
}
export function onSpeakingChange(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const missing = new Set<string>(); // recordings the bucket says are not there: go straight to the browser's voice

// Recordings fetched and ready to start (their address in memory), the last ones used at the end. Only so many are
// kept: a word is about 80 KB here, a long sentence 200 KB.
const clips = new Map<string, Promise<string | null>>();
const KEPT = 80;
const FETCH_MS = 10000;

/** A recording as it is now. The browser may keep one for a day, and a corrected one has the same address, so it asks
 * each time whether its copy is still the latest (a short "304" when it is). Offline, the copy it has will do. */
async function fetchFresh(url: string, signal: AbortSignal): Promise<Response> {
  try {
    return await fetch(url, { signal, cache: "no-cache" });
  } catch (e) {
    if (signal.aborted) throw e;
    return fetch(url, { signal, cache: "force-cache" });
  }
}

/** Fetches a recording: its address in memory, or null when there is none (then it is in `missing`) or it cannot be
 * fetched now. The bucket answers 400 or 404 for one it does not have. */
async function fetchClip(url: string): Promise<string | null> {
  const stop = new AbortController();
  const limit = setTimeout(() => stop.abort(), FETCH_MS); // (a stalled one must not hold every later tap)
  try {
    const r = await fetchFresh(url, stop.signal);
    if (r.status === 400 || r.status === 404) missing.add(url);
    return r.ok ? URL.createObjectURL(await readyClip(await r.arrayBuffer())) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(limit);
  }
}
/** The recording, from memory if it is there. One that failed is forgotten, so that the next try fetches it again. */
function clip(url: string): Promise<string | null> {
  const kept = clips.get(url);
  const c = kept ?? fetchClip(url);
  clips.delete(url);
  clips.set(url, c);
  if (kept) return c;
  void c.then((src) => {
    if (!src && clips.get(url) === c) clips.delete(url);
  });
  for (const [old, was] of clips) {
    if (clips.size <= KEPT) break;
    clips.delete(old);
    void was.then((src) => {
      if (src && src !== reader?.src) URL.revokeObjectURL(src);
    });
  }
  return c;
}

/** Fetches a recording that may be read soon, so that it starts at once. */
export function prepareSpeech(text: string, voice: Voice = "nanami") {
  if (typeof window === "undefined" || !BASE || !text.trim()) return;
  voiceElement();
  const url = speechUrl(BASE, text, voice);
  if (!missing.has(url)) void clip(url);
}
/** Fetches what a tap on this screen may read. Not when the student's browser asks to save data. */
export function prepareTaps(lines: readonly { text: string; voice?: Voice }[]) {
  if (typeof navigator === "undefined" || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  for (const l of lines) prepareSpeech(l.text, l.voice);
}

// One element reads everything. An iPhone lets an element play by itself (as an exercise opens, or as a tile starts to
// be dragged, which is not yet a tap to it) only once a tap has started or loaded that very element.
let reader: HTMLAudioElement | null = null;
function voiceElement(): HTMLAudioElement {
  if (reader) return reader;
  const a = new Audio();
  a.preload = "auto";
  reader = a;
  const events = ["touchend", "click", "keydown"] as const;
  const open = () => {
    if (current) return; // (never cut off a reading)
    a.load();
  };
  for (const e of events) document.addEventListener(e, open, { capture: true });
  a.addEventListener("playing", () => events.forEach((e) => document.removeEventListener(e, open, { capture: true })), { once: true });
  if (navigator.userActivation?.isActive) open(); // (made by the tap itself)
  return a;
}
function stopRecording() {
  const old = current;
  current = null;
  old?.stop();
}

let refused = false;
/** Whether the browser refused the last reading for want of a tap (it stays quiet; say it again on the next one). */
export const speechRefused = () => refused;

const RETRY_MS = [300, 1000];
/**
 * Plays a recording as the current one, trying again when it fails to load. "over" once it has ended or something
 * else took its place (a newer reading, a stop), or when it may not play or cannot be fetched now: the next tap tries
 * again. "absent" when there is no such recording.
 */
async function playRecording(url: string, slow: boolean, who?: string): Promise<"over" | "absent"> {
  const a = voiceElement();
  let stopped = () => {};
  const stop = new Promise<true>((done) => (stopped = () => done(true)));
  const heard = hearing(who);
  const me = { stop: () => (a.pause(), heard.off(), stopped()) };
  stopRecording(); // (one line that took too long, when the next begins)
  current = me;
  refused = false;
  try {
    for (let tries = 0; ; tries++) {
      const src = await Promise.race([clip(url), stop]);
      if (current !== me) return "over";
      if (missing.has(url)) return "absent";
      if (typeof src === "string") {
        const played = new Promise<boolean>((done) => {
          a.onplaying = () => current === me && heard.on();
          a.onpause = heard.off;
          a.onended = () => (heard.off(), done(true));
          a.onerror = () => (heard.off(), done(false));
          if (a.src === src) a.currentTime = 0;
          else a.src = src;
          a.defaultPlaybackRate = a.playbackRate = slow ? 0.7 : 1; // (a new src goes back to the default)
          // (NotAllowedError: no tap yet, stay quiet. AbortError: another reading took the element.)
          a.play().catch((e: unknown) => {
            const name = (e as { name?: string })?.name ?? "";
            if (name === "NotAllowedError" && current === me) refused = true;
            done(["AbortError", "NotAllowedError"].includes(name));
          });
        });
        if (await Promise.race([played, stop])) return "over";
        clips.delete(url); // (it does not play: fetch it again)
      }
      if (tries >= RETRY_MS.length) return "over";
      await Promise.race([new Promise((ok) => setTimeout(ok, RETRY_MS[tries])), stop]);
      if (current !== me) return "over";
    }
  } finally {
    heard.off();
    if (current === me) current = null;
  }
}

/**
 * Reads Japanese aloud: the recording if there is one, else the browser's voice. `spoken` is what the browser
 * reads instead of `text` when the text is a recording name (a word's writing and reading). Returns false when
 * neither can.
 */
export function speak(text: string, slow = false, voice: Voice = "nanami", spoken?: string, who?: string): boolean {
  if (typeof window === "undefined") return false;
  stopRecording();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  const end = beginSpeaking();
  const url = BASE && text.trim() ? speechUrl(BASE, text, voice) : "";
  if (!url || missing.has(url)) return browserSpeak(spoken ?? text, slow, end, who);
  void playRecording(url, slow, who).then((how) => (how === "absent" ? browserSpeak(spoken ?? text, slow, end, who) : end()));
  return true;
}

let asideTurn = 0; // the turn of the last word said by a tap on a tile or an option
/**
 * A word said because its tile or option was tapped. It never cuts off a sentence being read (or fetched to be read):
 * the student would not hear the rest of the question (the user, 2026-12-29). The tile then only makes its tap sound.
 * Another tapped word it does replace. Returns whether it is said.
 */
export function speakAside(text: string, spoken?: string): boolean {
  if (speakingNow && turn !== asideTurn) return false;
  const said = speak(text, false, "nanami", spoken);
  asideTurn = turn;
  return said;
}

/** Runs `say` once what is being read now has ended by itself (at once when nothing is), and not at all when something
 * else was read or it was stopped meanwhile. The returned function calls it off. */
export function afterSpeaking(say: () => void): () => void {
  if (!speakingNow) {
    say();
    return () => {};
  }
  const heard = turn;
  const off = onSpeakingChange(() => {
    if (speakingNow) return;
    off();
    if (turn === heard) say();
  });
  return off;
}

/** Reads one line and resolves when it has finished (the recording, or the browser's voice), or when it has taken
 * far longer than such a line could: a browser voice that never says it has ended must not hold the scene or call. */
function speakAndWait(text: string, voice: Voice, who?: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const limit = Math.min(MAX_SPEAK_MS, 3000 + text.length * 350);
  return Promise.race([speakAndWaitOnce(text, voice, who), new Promise<void>((done) => setTimeout(done, limit))]);
}
function speakAndWaitOnce(text: string, voice: Voice, who?: string): Promise<void> {
  const viaBrowser = () =>
    new Promise<void>((done) => {
      if (!("speechSynthesis" in window)) return done();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ja-JP";
      u.rate = 0.95;
      const v = window.speechSynthesis.getVoices().find((x) => x.lang.startsWith("ja"));
      if (v) u.voice = v;
      const heard = hearing(who);
      u.onstart = heard.on;
      u.onend = () => (heard.off(), done());
      u.onerror = () => (heard.off(), done());
      window.speechSynthesis.speak(u);
    });
  const url = BASE && text.trim() ? speechUrl(BASE, text, voice) : "";
  if (!url || missing.has(url)) return viaBrowser();
  return playRecording(url, false, who).then((how) => (how === "absent" ? viaBrowser() : undefined));
}

// (with the silence at each recording's start, now cut off, this was 350: a scene keeps its pace)
const LINE_PAUSE_MS = 500;
/** Reads lines one after another, each in its voice, with a short pause between; a new call stops the last. */
export async function speakAll(lines: { text: string; voice: Voice }[], onLine?: (i: number) => void, who?: string): Promise<void> {
  const me = ++playing;
  for (const l of lines) prepareSpeech(l.text, l.voice);
  stopRecording();
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  const end = beginSpeaking();
  for (let i = 0; i < lines.length; i++) {
    if (me !== playing) return end();
    onLine?.(i);
    setSpeaking(true); // (each line renews the guard: a long scene is not cut short)
    await speakAndWait(lines[i].text, lines[i].voice, who);
    await new Promise((ok) => setTimeout(ok, LINE_PAUSE_MS));
  }
  end();
  if (me === playing) onLine?.(-1);
}

/** A word said on its own, by its writing and reading (店 as みせ, not てん). */
export const speakWord = (label: string, reading?: string) => speak(wordSpeechText(label, reading), false, "nanami", reading || label);
