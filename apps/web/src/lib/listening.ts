/**
 * Hearing a list of recordings one after another (/admin/audio): which one is on, its answer, how fast it plays. While
 * it runs by itself, a recording that ends with nothing pressed is fine, and the next one plays. The sound, the clock
 * and the saving are handed in, so the tests run it without a browser.
 */
import { type AudioAnswer, type AudioIssue, type AudioVerdict, type CheckItem, clampRate, nextUnheard } from "@/lib/town-audio";

/** After a recording ends, the time left to say it was wrong (shorter when played faster). */
export const GAP_MS = 700;
const TYPING_MS = 600;

export type Listening = {
  items: readonly CheckItem[];
  cur: number;
  /** Off, through the ones not answered yet, or through all of them once more (when every one is answered). */
  run: "off" | "new" | "again";
  rate: number;
  /** The one heard just before (while running): the hand is slower than the ear. */
  before: number | null;
  /** Answers not yet stored: being sent, or refused. */
  unsaved: number;
  message: string;
};

export type Sound = { play: (path: string, rate: number) => Promise<void>; pause: () => void; setRate: (rate: number) => void; preload: (path: string) => void };
export type Save = (item: CheckItem, answer: AudioAnswer | null) => Promise<{ ok: true } | { error: string }>;

export function createListening(items: readonly CheckItem[], sound: Sound, save: Save) {
  let state: Listening = { items, cur: Math.max(0, nextUnheard(items, -1)), run: "off", rate: 1, before: null, unsaved: 0, message: "" };
  const listeners = new Set<() => void>();
  const set = (change: Partial<Listening>) => {
    state = { ...state, ...change };
    for (const l of listeners) l();
  };

  // Saving: one write at a time for each recording, always its latest answer; a refused one waits for retry().
  const waiting = new Set<number>();
  const sending = new Set<number>();
  const typing = new Map<number, ReturnType<typeof setTimeout>>();
  const count = () => new Set([...waiting, ...sending, ...typing.keys()]).size;
  const send = async (i: number) => {
    clearTimeout(typing.get(i));
    typing.delete(i);
    waiting.add(i);
    set({ unsaved: count() });
    if (sending.has(i)) return;
    sending.add(i);
    let failed = "";
    while (waiting.has(i) && !failed) {
      waiting.delete(i);
      const item = state.items[i];
      const res = await save(item, item.answer ?? null).catch(() => ({ error: "通信できませんでした" }));
      if ("error" in res) {
        failed = res.error;
        waiting.add(i);
      }
    }
    sending.delete(i);
    set({ unsaved: count(), ...(failed ? { message: `答えを保存できませんでした（${failed}）。` } : {}) });
  };
  const answer = (i: number, a: AudioAnswer | undefined) => set({ items: state.items.map((x, k) => (k === i ? { ...x, answer: a } : x)) });
  const mark = (i: number, verdict: AudioVerdict) => {
    const old = state.items[i].answer;
    if (old?.verdict === verdict) return;
    answer(i, { verdict, issues: [], comment: "" });
    void send(i);
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  let playing: "it" | "alt" = "it";
  const stop = () => {
    clearTimeout(timer);
    if (state.run !== "off") set({ run: "off" });
  };
  const play = (path: string, what: "it" | "alt" = "it") => {
    clearTimeout(timer);
    playing = what;
    sound.play(path, state.rate).then(
      () => state.message && !state.unsaved && set({ message: "" }),
      (e: unknown) => {
        if ((e as { name?: string })?.name === "AbortError") return; // (another one began)
        stop();
        set({ message: "音を鳴らせませんでした。録音がないか、読み込めません。" });
      },
    );
  };
  const upcoming = () => (state.run === "again" ? (state.cur + 1 < state.items.length ? state.cur + 1 : -1) : nextUnheard(state.items, state.cur));
  const go = (i: number, sounding: boolean, before: number | null = null) => {
    if (!state.items[i]) return;
    clearTimeout(timer);
    set({ cur: i, before });
    if (!sounding) return;
    play(state.items[i].path);
    const n = upcoming();
    if (n >= 0) sound.preload(state.items[n].path);
  };
  const step = () => {
    const n = upcoming();
    if (n >= 0) return go(n, true, state.run === "off" ? null : state.cur);
    stop();
    set({ message: "最後まで聞きました。" });
  };

  return {
    get: () => state,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    /** The sound came to its end. */
    ended: () => {
      if (state.run === "off" || playing !== "it") return;
      timer = setTimeout(() => {
        if (!state.items[state.cur].answer) mark(state.cur, "ok");
        step();
      }, GAP_MS / Math.max(1, state.rate));
    },
    toggleRun: () => {
      if (state.run !== "off") {
        stop();
        sound.pause();
        return;
      }
      if (!state.items.length) return;
      const n = state.items[state.cur].answer ? nextUnheard(state.items, state.cur) : state.cur;
      set({ run: n < 0 ? "again" : "new", message: "" });
      go(n >= 0 ? n : state.cur + 1 < state.items.length ? state.cur : 0, true);
    },
    /** Fine: on to the next (one marked wrong stays so: this only goes on). */
    ok: () => {
      if (state.items[state.cur]?.answer?.verdict !== "fix") mark(state.cur, "ok");
      step();
    },
    /** Wrong: while running, on to the next; otherwise it stays, to say what is wrong. */
    fix: () => {
      clearTimeout(timer);
      mark(state.cur, "fix");
      if (state.run !== "off") step();
    },
    /** The one before was wrong; what is playing goes on. */
    fixBefore: () => {
      if (state.before !== null) mark(state.before, "fix");
    },
    /** A wrong one is fine after all. */
    change: (verdict: AudioVerdict) => mark(state.cur, verdict),
    issue: (code: AudioIssue) => {
      const i = state.cur;
      const a = state.items[i].answer;
      if (a?.verdict !== "fix") return;
      answer(i, { ...a, issues: a.issues.includes(code) ? a.issues.filter((c) => c !== code) : [...a.issues, code] });
      void send(i);
    },
    comment: (text: string) => {
      const i = state.cur;
      const a = state.items[i].answer;
      if (a?.verdict !== "fix") return;
      answer(i, { ...a, comment: text });
      clearTimeout(typing.get(i));
      typing.set(i, setTimeout(() => void send(i), TYPING_MS));
      set({ unsaved: count() });
    },
    open: (i: number) => {
      stop();
      go(i, true);
    },
    prev: () => {
      stop();
      go((state.cur - 1 + state.items.length) % state.items.length, true);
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
    retry: () => {
      set({ message: "" });
      for (const i of [...waiting]) void send(i);
    },
    /** The page is left. */
    leave: () => {
      stop();
      sound.pause();
      for (const i of [...typing.keys()]) void send(i);
    },
  };
}
export type Player = ReturnType<typeof createListening>;
