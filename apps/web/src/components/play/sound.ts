"use client";

/**
 * Sounds and speech for the lesson player. Sound effects are short files in public/sounds (made by
 * tools/sounds/make.py), with tones made in the browser if a file cannot play. Japanese is read from recordings
 * (lib/speech.ts: the public "speech" bucket). Only a text the bucket says it has no recording of is read by the
 * browser's speech engine, which sounds like someone else: a recording cut off by the next one, or one that fails to
 * load, is never replaced by it (2026-12-23).
 * How loud an effect plays is in its file (LEVEL in make.py): the iPhone's Safari ignores `volume`.
 * Sound effects can be turned off (kept in localStorage).
 */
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
  speed: { now: ["right", "wrong"], later: ["done"] },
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
function browserSpeak(text: string, slow: boolean, end: () => void = beginSpeaking()): boolean {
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
  u.onend = end;
  u.onerror = end;
  synth.speak(u);
  return true;
}

// Whether Japanese is being read aloud now. Each reading takes a turn (a newer one replaces it); a turn ends when
// its audio ends, fails, is replaced or stopped, and at the latest after MAX_SPEAK_MS (so a stalled recording
// never counts as speaking for long).
let turn = 0;
let current: HTMLAudioElement | null = null;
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
  const old = current;
  current = null; // (first: a recording that sees another in its place knows it was stopped)
  old?.pause();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  ++turn;
  setSpeaking(false);
}
export function onSpeakingChange(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const missing = new Set<string>(); // recordings the bucket says are not there: go straight to the browser's voice

// Recordings fetched before they are needed (the next question's), each used once. Only the last few are kept.
const ahead = new Map<string, HTMLAudioElement>();
const AHEAD = 3;

/** Fetches a recording that is about to be read, so that it starts at once. */
export function prepareSpeech(text: string, voice: Voice = "nanami") {
  if (typeof window === "undefined" || !BASE || !text.trim()) return;
  const url = speechUrl(BASE, text, voice);
  if (missing.has(url) || ahead.has(url)) return;
  const a = new Audio();
  a.preload = "auto";
  a.addEventListener("error", () => ahead.delete(url)); // (reading it then tries again, and falls back as ever)
  a.src = url;
  ahead.set(url, a);
  for (const old of ahead.keys()) {
    if (ahead.size <= AHEAD) break;
    ahead.delete(old);
  }
}
/** The recording to play: the one fetched ahead if there is one. */
function recording(url: string): HTMLAudioElement {
  const a = ahead.get(url);
  ahead.delete(url);
  return a ?? new Audio(url);
}

/** Whether the bucket says there is no such recording (it answers 400 or 404), rather than the network failing. */
async function isAbsent(url: string): Promise<boolean> {
  const r = await fetch(url, { method: "HEAD" }).catch(() => null);
  return r !== null && (r.status === 400 || r.status === 404);
}

const RETRY_MS = [300, 1000];
/**
 * Plays a recording as the current one, trying again when it fails to load. "over" once it has ended or something
 * else took its place (a newer reading, a stop), or when it may not play or cannot be fetched now: the next tap tries
 * again. "absent" when there is no such recording.
 */
async function playRecording(url: string, slow: boolean): Promise<"over" | "absent"> {
  const a = recording(url);
  current = a;
  for (let tries = 0; ; tries++) {
    a.playbackRate = slow ? 0.7 : 1;
    const loaded = await new Promise<boolean>((done) => {
      a.onended = () => done(true);
      a.onpause = () => {
        if (current !== a) done(true);
      };
      a.onerror = () => done(false);
      // (AbortError: paused while loading, as when the next line starts. It says nothing about the recording.
      // NotAllowedError: no user gesture yet, stay quiet.)
      a.play().catch((e: unknown) => done(["AbortError", "NotAllowedError"].includes((e as { name?: string })?.name ?? "")));
    });
    if (loaded || current !== a) return "over";
    if (await isAbsent(url)) {
      missing.add(url);
      return current === a ? "absent" : "over";
    }
    if (tries >= RETRY_MS.length) return "over";
    await new Promise((ok) => setTimeout(ok, RETRY_MS[tries]));
    if (current !== a) return "over";
    a.src = url; // (the same element: on an iPhone, only one started by a tap may play)
    a.load(); // (which puts the speed back to normal: set again above)
  }
}

/**
 * Reads Japanese aloud: the recording if there is one, else the browser's voice. `spoken` is what the browser
 * reads instead of `text` when the text is a recording name (a word's writing and reading). Returns false when
 * neither can.
 */
export function speak(text: string, slow = false, voice: Voice = "nanami", spoken?: string): boolean {
  if (typeof window === "undefined") return false;
  const old = current;
  current = null;
  old?.pause();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  const end = beginSpeaking();
  const url = BASE && text.trim() ? speechUrl(BASE, text, voice) : "";
  if (!url || missing.has(url)) return browserSpeak(spoken ?? text, slow, end);
  void playRecording(url, slow).then((how) => (how === "absent" ? browserSpeak(spoken ?? text, slow, end) : end()));
  return true;
}

/** Reads one line and resolves when it has finished (the recording, or the browser's voice), or when it has taken
 * far longer than such a line could: a browser voice that never says it has ended must not hold the scene or call. */
function speakAndWait(text: string, voice: Voice): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const limit = Math.min(MAX_SPEAK_MS, 3000 + text.length * 350);
  return Promise.race([speakAndWaitOnce(text, voice), new Promise<void>((done) => setTimeout(done, limit))]);
}
function speakAndWaitOnce(text: string, voice: Voice): Promise<void> {
  const viaBrowser = () =>
    new Promise<void>((done) => {
      if (!("speechSynthesis" in window)) return done();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ja-JP";
      u.rate = 0.95;
      const v = window.speechSynthesis.getVoices().find((x) => x.lang.startsWith("ja"));
      if (v) u.voice = v;
      u.onend = () => done();
      u.onerror = () => done();
      window.speechSynthesis.speak(u);
    });
  const url = BASE && text.trim() ? speechUrl(BASE, text, voice) : "";
  if (!url || missing.has(url)) return viaBrowser();
  return playRecording(url, false).then((how) => (how === "absent" ? viaBrowser() : undefined));
}

/** Reads lines one after another, each in its voice, with a short pause between; a new call stops the last. */
export async function speakAll(lines: { text: string; voice: Voice }[], onLine?: (i: number) => void): Promise<void> {
  const me = ++playing;
  const old = current;
  current = null;
  old?.pause();
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  const end = beginSpeaking();
  for (let i = 0; i < lines.length; i++) {
    if (me !== playing) return end();
    onLine?.(i);
    setSpeaking(true); // (each line renews the guard: a long scene is not cut short)
    await speakAndWait(lines[i].text, lines[i].voice);
    await new Promise((ok) => setTimeout(ok, 350));
  }
  end();
  if (me === playing) onLine?.(-1);
}

/** A word said on its own, by its writing and reading (店 as みせ, not てん). */
export const speakWord = (label: string, reading?: string) => speak(wordSpeechText(label, reading), false, "nanami", reading || label);
