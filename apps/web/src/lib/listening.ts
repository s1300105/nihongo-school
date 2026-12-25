/**
 * Hearing a list of recordings one after another (/admin/audio): which one is on, its answer, how fast it plays. While
 * it runs by itself, a recording that ends with nothing pressed is fine, and the next one plays. None is fine before it
 * was heard to its end: OK pressed earlier waits for the end. The sound, the clock and the saving are handed in, so the
 * tests run it without a browser.
 */
import { type AudioAnswer, type AudioIssue, type AudioVerdict, type CheckItem, clampRate, nextUnheard } from "@/lib/town-audio";

/** After a recording ends, the time left to say it was wrong (shorter when played faster). */
export const GAP_MS = 700;
const TYPING_MS = 600;
/** A refused answer is sent again by itself after this long. */
export const RETRY_MS = 10000;
/** Answers on their way for longer than this are told of: with no connection, a send can wait instead of failing. */
export const SLOW_MS = 4000;

export type Listening = {
  items: readonly CheckItem[];
  cur: number;
  /** Off, through the ones not answered yet, or through all of them once more (when every one is answered). */
  run: "off" | "new" | "again";
  rate: number;
  /** The one heard just before (while running): the hand is slower than the ear. */
  before: number | null;
  /** OK was pressed before the end: it counts when the recording has been heard. */
  waiting: boolean;
  message: string;
};

export type Sound = { play: (path: string, rate: number) => Promise<void>; pause: () => void; setRate: (rate: number) => void; preload: (path: string) => void };
export type Save = (item: CheckItem, answer: AudioAnswer | null) => Promise<{ ok: true; /** When it was stored. */ at: string | null } | { error: string }>;

/** The answers on their way to be stored. */
export type Outgoing = { /** Not stored yet: being typed, being sent, or refused. */ unsaved: number; /** They have been on their way for long. */ slow: boolean; /** Why the last one was refused. */ failed: string };

/**
 * Stores the answers, one write at a time for each recording, always its latest. It outlives the list on the screen:
 * another town can be opened while an answer is on its way or was refused, and it is still sent.
 */
export function createOutbox(save: Save) {
  let state: Outgoing = { unsaved: 0, slow: false, failed: "" };
  const listeners = new Set<() => void>();
  const latest = new Map<string, { item: CheckItem; answer: AudioAnswer; /** When it was stored; none while it is on its way. */ at?: number }>();
  const due = new Set<string>();
  const sending = new Set<string>();
  const typing = new Map<string, ReturnType<typeof setTimeout>>();
  let again: ReturnType<typeof setTimeout> | undefined;
  let wait: ReturnType<typeof setTimeout> | undefined;
  const tell = (failed = state.failed, slow = state.slow) => {
    const unsaved = new Set([...due, ...sending, ...typing.keys()]).size;
    if (!unsaved) clearTimeout(wait);
    else if (!state.unsaved) wait = setTimeout(() => tell(undefined, true), SLOW_MS);
    state = { unsaved, slow: unsaved > 0 && slow, failed: unsaved ? failed : "" };
    for (const l of listeners) l();
  };
  const send = async (path: string) => {
    clearTimeout(typing.get(path));
    typing.delete(path);
    due.add(path);
    tell();
    if (sending.has(path)) return;
    sending.add(path);
    let failed = "";
    while (due.has(path) && !failed) {
      due.delete(path);
      const sent = latest.get(path)!;
      const { item, answer } = sent;
      const res = await save(item, answer).catch(() => ({ error: "通信できませんでした" }));
      if ("error" in res) {
        failed = res.error;
        due.add(path);
      } else sent.at = Date.parse(res.at ?? "") || 0;
    }
    sending.delete(path);
    if (failed) {
      clearTimeout(again);
      again = setTimeout(retry, RETRY_MS);
    }
    tell(failed || undefined);
  };
  const retry = () => {
    clearTimeout(again);
    for (const path of [...due]) void send(path);
  };
  return {
    get: () => state,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    put: (item: CheckItem, answer: AudioAnswer, typed = false) => {
      latest.set(item.path, { item, answer });
      if (!typed) return void send(item.path);
      clearTimeout(typing.get(item.path));
      typing.set(item.path, setTimeout(() => void send(item.path), TYPING_MS));
      tell();
    },
    /** The answer to show for a recording as the server sent it: the one given here while it is on its way, or when it
     * is newer than the server's (a list fetched before it was stored); otherwise the server's, given elsewhere since,
     * which is then kept in its place (an older list may still come after it). */
    answerTo: (item: CheckItem) => {
      const { path, answer, answeredAt } = item;
      const mine = latest.get(path);
      if (!mine) return answer;
      const at = Date.parse(answeredAt ?? "");
      if (mine.at === undefined || !answer || !(at > mine.at)) return mine.answer;
      latest.set(path, { item, answer, at });
      return answer;
    },
    retry,
  };
}
export type Outbox = ReturnType<typeof createOutbox>;

/** `all`: it goes through every one in order, those answered too (what a search found), not only the ones left. */
export function createListening(given: readonly CheckItem[], sound: Sound, outbox: Pick<Outbox, "put" | "answerTo">, { all = false } = {}) {
  const items = given.map((x) => ({ ...x, answer: outbox.answerTo(x) }));
  let state: Listening = { items, cur: all ? 0 : Math.max(0, nextUnheard(items, -1)), run: "off", rate: 1, before: null, waiting: false, message: "" };
  const listeners = new Set<() => void>();
  const set = (change: Partial<Listening>) => {
    state = { ...state, ...change };
    for (const l of listeners) l();
  };
  const answer = (i: number, a: AudioAnswer, typed = false) => {
    set({ items: state.items.map((x, k) => (k === i ? { ...x, answer: a } : x)) });
    outbox.put(state.items[i], a, typed);
  };
  const mark = (i: number, verdict: AudioVerdict) => {
    if (state.items[i].answer?.verdict !== verdict) answer(i, { verdict, issues: [], comment: "" });
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  /** What sounds now: the recording, the corrected one, or nothing. */
  let sounding: "it" | "alt" | null = null;
  /** The current recording has been heard to its end. */
  let heard = false;
  /** What an OK pressed before the end does then. */
  let after: "step" | "stay" | null = null;
  const forget = () => {
    clearTimeout(timer);
    after = null;
    if (state.waiting) set({ waiting: false });
  };
  const stop = () => {
    forget();
    if (state.run !== "off") set({ run: "off" });
  };
  let plays = 0;
  const play = (path: string, what: "it" | "alt" = "it") => {
    clearTimeout(timer);
    sounding = what;
    const mine = ++plays;
    sound.play(path, state.rate).then(
      () => mine === plays && state.message && set({ message: "" }),
      () => {
        if (mine !== plays) return; // (another one began)
        sounding = null;
        stop();
        set({ message: "音を鳴らせませんでした。録音がないか、読み込めません。" });
      },
    );
  };
  const upcoming = () => (all || state.run === "again" ? (state.cur + 1 < state.items.length ? state.cur + 1 : -1) : nextUnheard(state.items, state.cur));
  const go = (i: number, before: number | null = null) => {
    if (!state.items[i]) return;
    forget();
    heard = false;
    set({ cur: i, before });
    play(state.items[i].path);
    const n = upcoming();
    if (n >= 0) sound.preload(state.items[n].path);
  };
  const step = () => {
    const n = upcoming();
    if (n >= 0) return go(n, state.run === "off" ? null : state.cur);
    stop();
    set({ message: "最後まで聞きました。" });
  };
  /** Fine, once it has been heard to its end: at once, or when it ends (played now if it is not sounding). */
  const fine = (then: "step" | "stay") => {
    if (heard) {
      mark(state.cur, "ok");
      if (then === "step") step();
      return;
    }
    after = then;
    set({ waiting: true });
    if (sounding !== "it") play(state.items[state.cur].path);
  };

  return {
    get: () => state,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    /** The sound came to its end. */
    ended: () => {
      const what = sounding;
      sounding = null;
      if (what !== "it") return;
      heard = true;
      if (after) {
        const then = after;
        forget();
        fine(then);
      } else if (state.run !== "off") {
        timer = setTimeout(() => {
          if (!state.items[state.cur].answer) mark(state.cur, "ok");
          step();
        }, GAP_MS / Math.max(1, state.rate));
      }
    },
    toggleRun: () => {
      if (state.run !== "off") {
        stop();
        sound.pause();
        sounding = null;
        return;
      }
      if (!state.items.length) return;
      const n = all ? -1 : state.items[state.cur].answer ? nextUnheard(state.items, state.cur) : state.cur;
      set({ run: n < 0 ? "again" : "new", message: "" });
      go(n >= 0 ? n : state.cur + 1 < state.items.length ? state.cur : 0);
    },
    /** Fine: on to the next (one answered already stays as it is: this only goes on). */
    ok: () => {
      if (state.items[state.cur].answer) step();
      else fine("step");
    },
    /** Wrong: while running, on to the next; otherwise it stays, to say what is wrong. */
    fix: () => {
      forget();
      mark(state.cur, "fix");
      if (state.run !== "off") step();
    },
    /** The one before was wrong; what is playing goes on. */
    fixBefore: () => {
      if (state.before !== null) mark(state.before, "fix");
    },
    /** A wrong one is fine after all. */
    toOk: () => fine("stay"),
    issue: (code: AudioIssue) => {
      const a = state.items[state.cur].answer;
      if (a?.verdict !== "fix") return;
      answer(state.cur, { ...a, issues: a.issues.includes(code) ? a.issues.filter((c) => c !== code) : [...a.issues, code] });
    },
    comment: (text: string) => {
      const a = state.items[state.cur].answer;
      if (a?.verdict === "fix") answer(state.cur, { ...a, comment: text }, true);
    },
    open: (i: number) => {
      stop();
      go(i);
    },
    prev: () => {
      stop();
      go((state.cur - 1 + state.items.length) % state.items.length);
    },
    again: () => play(state.items[state.cur].path),
    alt: () => {
      const alt = state.items[state.cur].doubt?.altPath;
      if (!alt) return;
      stop();
      play(alt, "alt");
    },
    setRate: (r: number) => {
      const rate = clampRate(r);
      sound.setRate(rate);
      set({ rate });
    },
    /** The page is left. (The answers go on being stored: createOutbox.) */
    leave: () => {
      stop();
      sound.pause();
      sounding = null;
    },
  };
}
export type Player = ReturnType<typeof createListening>;
