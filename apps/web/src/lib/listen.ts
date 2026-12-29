/**
 * Hearing one spoken answer, for every screen with a microphone (a word or sentence read aloud, a word from its
 * English, calls, meetings on the road). The browser's recognizer is not ready when it is started: the microphone opens a
 * moment later, longest the first time, and what is said before that is lost. So the screen says "speak" only at `onReady`.
 */
import { nativePlugin } from "@/lib/native";
import { NativeRecognizer } from "@/lib/native-speech";

type Result = ArrayLike<{ transcript: string }> & { isFinal?: boolean };
export type Recognizer = {
  lang: string;
  continuous?: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop?(): void;
  abort(): void;
  onstart?: (() => void) | null;
  onaudiostart?: (() => void) | null;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type Browser = { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer };
export const recognizerClass = (): (new () => Recognizer) | undefined => {
  if (typeof window === "undefined") return undefined;
  if (nativePlugin("SpeechRecognition")) return NativeRecognizer;
  const w = window as unknown as Browser;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

/** Why nothing was heard: the microphone is not allowed, no words came, or the recognizer failed. None costs a try. */
export type Unheard = "blocked" | "silent" | "failed";

/** No words by this long after the microphone opened: give up. */
export const SILENT_MS = 10000;
/** The longest one answer may take, from the microphone opening. */
const LONGEST_MS = 15000;
/** How long the recognizer may take to open the microphone (the browser may be asking to allow it). */
const OPEN_MS = 20000;
/** Quiet this long after the last words ends the answer; shorter once the recognizer has settled them. */
const QUIET_MS = 2000;
const QUIET_SETTLED_MS = 1500;
/** A recognizer told to stop has this long to settle its last words. */
const SETTLE_MS = 1200;
/** Started, but a browser that never says the microphone is open: taken as open after this. */
const ASSUME_OPEN_MS = 800;
const AGAIN_MS = 250;

/** The parts of an answer said with pauses, as one: each way the recognizer heard it. Some phones send the whole answer
 * so far again as each new part, so a part that begins with what came before takes its place. */
export function joinHeard(parts: readonly (readonly string[])[]): string[] {
  let all: string[] = [];
  for (const p of parts) {
    const part = p.map((x) => x.trim()).filter(Boolean);
    if (!part.length) continue;
    if (!all.length || part[0].startsWith(all[0])) all = part;
    else all = [...part.map((x) => all[0] + x), ...all.slice(1).map((x) => x + part[0])];
  }
  return [...new Set(all)].slice(0, 10);
}

/**
 * Listens for one answer. `accept` tells whether what was heard is right: then it ends at once, else it waits for the
 * student to go on after a pause. Exactly one of `onHeard` and `onUnheard` is called, once, unless cancelled by the
 * function returned.
 */
export function listenOnce(
  R: new () => Recognizer,
  on: { accept: (heard: string[]) => boolean; onReady: () => void; onHeard: (heard: string[], right: boolean) => void; onUnheard: (why: Unheard) => void },
): () => void {
  let r: Recognizer;
  let over = false;
  let ready = false;
  let again = false;
  let error: string | null = null; // (the first one: a second go may fail only for want of a tap)
  let final: string[] = [];
  let heard: string[] = []; // (with the words not settled yet)
  const timers: Record<string, ReturnType<typeof setTimeout>> = {};
  const after = (name: string, ms: number, fn: () => void) => {
    clearTimeout(timers[name]);
    timers[name] = setTimeout(fn, ms);
  };
  const close = () => {
    over = true;
    Object.values(timers).forEach(clearTimeout);
    r.abort();
  };
  const settle = () => {
    if (over) return;
    close();
    if (heard.length) on.onHeard(heard, on.accept(heard));
    else on.onUnheard(error === "not-allowed" ? "blocked" : error && error !== "no-speech" ? "failed" : "silent");
  };
  const open = () => {
    if (over || ready) return;
    ready = true;
    clearTimeout(timers.open);
    after("silent", SILENT_MS, settle);
    after("longest", LONGEST_MS, settle);
    on.onReady();
  };
  const stop = () => {
    after("settle", SETTLE_MS, settle);
    if (r.stop) r.stop();
    else settle();
  };

  const begin = () => {
    const me = (r = new R());
    const mine = () => !over && r === me;
    me.lang = "ja-JP";
    // (Chrome on Android repeats itself when it listens on, and ends by itself at a pause)
    me.continuous = !/Android/i.test(typeof navigator === "undefined" ? "" : navigator.userAgent);
    me.interimResults = true; // (a short word is often guessed and never settled)
    me.maxAlternatives = 5;
    me.onstart = () => mine() && after("open", ASSUME_OPEN_MS, open);
    me.onaudiostart = () => mine() && open();
    me.onresult = (e) => {
      if (!mine()) return;
      open();
      const parts = Array.from(e.results, (x) => ({ said: Array.from(x, (a) => a.transcript), settled: x.isFinal !== false }));
      const now = joinHeard(parts.map((p) => p.said));
      if (!now.length) return;
      final = joinHeard(parts.filter((p) => p.settled).map((p) => p.said));
      const settled = parts.every((p) => p.settled);
      const same = now[0] === heard[0] && !settled;
      heard = now;
      clearTimeout(timers.silent);
      // (a guess is never enough: 見えます may be on its way to 見えません)
      if (settled && on.accept(final)) return settle();
      if (!same) after("quiet", settled ? QUIET_SETTLED_MS : QUIET_MS, settled ? settle : stop);
    };
    me.onerror = (e) => {
      if (!mine()) return;
      error ??= e.error;
      after("settle", SETTLE_MS, ended); // (if it never says it has ended)
    };
    me.onend = () => mine() && ended();
    const ended = () => {
      if (!mine()) return;
      // It gave up before the microphone opened (often the first time, as the app's own sound still holds the speaker).
      if (!ready && !again && error !== "not-allowed") {
        again = true;
        clearTimeout(timers.settle);
        clearTimeout(timers.open);
        r.onend = r.onerror = null;
        r.abort();
        after("open", OPEN_MS, settle);
        after("again", AGAIN_MS, begin);
      } else settle();
    };
    try {
      me.start();
    } catch {
      error ??= "failed";
      ended();
    }
  };
  after("open", OPEN_MS, settle);
  begin();
  return () => {
    if (!over) close();
  };
}
