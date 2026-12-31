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
  start(track?: MediaStreamTrack): void;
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

/** Why nothing was heard: the microphone is not allowed, no words came, something was said but no words were made of it, or
 * the recognizer failed. None costs a try. */
export type Unheard = "blocked" | "silent" | "unclear" | "failed";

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

/** One recognizer at work: what it heard, with the words not settled yet, and whether it has ended. */
type Ear = { r: Recognizer; heard: string[]; settled: boolean; ended: boolean };

/**
 * Listens for one answer. `accept` tells whether what was heard is right: then it ends at once, else it waits for the
 * student to go on after a pause. Exactly one of `onHeard` and `onUnheard` is called, once, unless cancelled by the
 * function returned.
 *
 * Chrome hears in two ways: until the first pause (better at a word alone: a short word often came back empty or as
 * something else the other way) and on and on (which waits while the student thinks). On a microphone already open both
 * listen at once, and either may have heard the answer; otherwise one does, by whether the answer is a `word`.
 */
export function listenOnce(
  R: new () => Recognizer,
  on: {
    accept: (heard: string[]) => boolean;
    /** the answer is one word */
    word?: boolean;
    /** a microphone already open (null: the recognizer opens its own) */
    track?: () => Promise<MediaStreamTrack | null>;
    onReady: () => void;
    onHeard: (heard: string[], right: boolean) => void;
    onUnheard: (why: Unheard) => void;
  },
): () => void {
  let ears: Ear[] = [];
  let over = false;
  let ready = false;
  let again = false;
  let sound = false; // (something was said, though it may have been made nothing of)
  let error: string | null = null; // (the first one: a second go may fail only for want of a tap)
  const timers: Record<string, ReturnType<typeof setTimeout>> = {};
  const after = (name: string, ms: number, fn: () => void) => {
    clearTimeout(timers[name]);
    timers[name] = setTimeout(fn, ms);
  };
  const close = () => {
    over = true;
    Object.values(timers).forEach(clearTimeout);
    for (const e of ears) e.r.abort();
  };
  const settle = () => {
    if (over) return;
    close();
    const said = ears.map((e) => e.heard).filter((h) => h.length);
    const right = said.find((h) => on.accept(h));
    // (not joined to be judged: a call looks at the first of what one recognizer heard)
    if (right) on.onHeard(right, true);
    else if (said.length) on.onHeard([...new Set(said.flat())], false);
    else on.onUnheard(error === "not-allowed" ? "blocked" : sound ? "unclear" : error && error !== "no-speech" ? "failed" : "silent");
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
    for (const e of ears) if (!e.ended) e.r.stop?.();
  };
  const ended = (me: Ear) => {
    if (over || me.ended || !ears.includes(me)) return;
    me.ended = true;
    if (ears.some((e) => !e.ended)) return;
    // It gave up before the microphone opened (often the first time, as the app's own sound still holds the speaker).
    if (!ready && !again && error !== "not-allowed") {
      again = true;
      clearTimeout(timers.settle);
      for (const e of ears) e.r.abort();
      ears = [];
      after("open", OPEN_MS, settle);
      after("again", AGAIN_MS, () => begin(null)); // (it opens its own microphone now)
    } else settle();
  };

  const listen = (goesOn: boolean, track: MediaStreamTrack | null) => {
    const r = new R();
    const me: Ear = { r, heard: [], settled: false, ended: false };
    const mine = () => !over && !me.ended && ears.includes(me);
    ears.push(me);
    r.lang = "ja-JP";
    r.continuous = goesOn;
    r.interimResults = true; // (a short word is often guessed and never settled)
    r.maxAlternatives = 10;
    r.onstart = () => mine() && !ready && after("open", ASSUME_OPEN_MS, open);
    r.onaudiostart = () => mine() && open();
    r.onresult = (e) => {
      if (!mine()) return;
      open();
      const parts = Array.from(e.results, (x) => ({ said: Array.from(x, (a) => a.transcript), settled: x.isFinal !== false }));
      if (!parts.length) return;
      sound = true;
      clearTimeout(timers.silent);
      const now = joinHeard(parts.map((p) => p.said));
      const same = now[0] === me.heard[0] && !parts.every((p) => p.settled);
      me.settled = parts.every((p) => p.settled);
      me.heard = now;
      // (a guess is never enough: 見えます may be on its way to 見えません)
      if (me.settled && now.length && on.accept(now)) return settle();
      const all = ears.every((x) => x.ended || x.settled);
      if (!same) after("quiet", all ? QUIET_SETTLED_MS : QUIET_MS, all ? settle : stop);
    };
    r.onerror = (e) => {
      if (!mine()) return;
      error ??= e.error;
      setTimeout(() => ended(me), SETTLE_MS); // (if it never says it has ended)
    };
    r.onend = () => ended(me);
    return () => {
      try {
        if (track) r.start(track);
        else r.start();
      } catch {
        error ??= "failed";
        ended(me);
      }
    };
  };
  const begin = (track: MediaStreamTrack | null) => {
    if (over) return;
    // (Chrome on Android repeats itself when it listens on, and ends by itself at a pause)
    const goesOn = !/Android/i.test(typeof navigator === "undefined" ? "" : navigator.userAgent);
    const ways = track ? [true, false] : [goesOn && !on.word];
    for (const start of ways.map((w) => listen(w, track))) start();
  };
  after("open", OPEN_MS, settle);
  if (!on.track) begin(null);
  else
    on.track().then(begin, () => {
      error = "not-allowed";
      settle();
    });
  return () => {
    if (!over) close();
  };
}
