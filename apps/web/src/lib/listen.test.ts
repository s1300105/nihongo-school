import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { joinHeard, listenOnce, type Recognizer, SILENT_MS } from "./listen";

type Part = [said: string[], settled: boolean];
let made: Fake[] = [];
class Fake implements Recognizer {
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  onstart: Recognizer["onstart"] = null;
  onaudiostart: Recognizer["onaudiostart"] = null;
  onresult: Recognizer["onresult"] = null;
  onerror: Recognizer["onerror"] = null;
  onend: Recognizer["onend"] = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    made.push(this);
  }
  say(...parts: Part[]) {
    this.onresult?.({ results: parts.map(([said, isFinal]) => Object.assign(said.map((transcript) => ({ transcript })), { isFinal })) });
  }
}

function listen(right = "ねこがすきです") {
  const log: string[] = [];
  const cancel = listenOnce(Fake, {
    accept: (heard) => heard.includes(right),
    onReady: () => log.push("ready"),
    onHeard: (heard, ok) => log.push(`${ok ? "right" : "wrong"}: ${heard.join("|")}`),
    onUnheard: (why) => log.push(why),
  });
  return { log, cancel, r: made[made.length - 1] };
}

beforeEach(() => {
  made = [];
  vi.useFakeTimers();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("listenOnce", () => {
  it("says it is ready only when the microphone is open", () => {
    const { log, r } = listen();
    r.onstart?.();
    vi.advanceTimersByTime(300);
    expect(log).toEqual([]);
    r.onaudiostart?.();
    vi.advanceTimersByTime(1000);
    expect(log).toEqual(["ready"]);
  });

  it("is ready soon after starting in a browser that never says the microphone is open", () => {
    const { log, r } = listen();
    r.onstart?.();
    vi.advanceTimersByTime(900);
    expect(log).toEqual(["ready"]);
  });

  it("ends at once on a right answer, and not on a guess", () => {
    const { log, r } = listen();
    r.onaudiostart?.();
    r.say([["ねこがすきです"], false]);
    expect(log).toEqual(["ready"]);
    r.say([["ねこがすきです", "ねこがすき"], true]);
    expect(log).toEqual(["ready", "right: ねこがすきです|ねこがすき"]);
    expect(r.abort).toHaveBeenCalled();
    r.onend?.();
    vi.advanceTimersByTime(30000);
    expect(log).toHaveLength(2);
  });

  it("waits for the rest after a pause to think", () => {
    const { log, r } = listen();
    r.onaudiostart?.();
    r.say([["ねこが"], true]);
    vi.advanceTimersByTime(1000);
    r.say([["ねこが"], true], [["すき"], false]);
    vi.advanceTimersByTime(1000);
    r.say([["ねこが"], true], [["すきです"], true]);
    expect(log).toEqual(["ready", "right: ねこがすきです"]);
  });

  it("gives a wrong answer once the student is quiet", () => {
    const { log, r } = listen();
    r.onaudiostart?.();
    r.say([["いぬ"], true]);
    vi.advanceTimersByTime(1600);
    expect(log).toEqual(["ready", "wrong: いぬ"]);
  });

  it("takes the last guess when the recognizer never settles it", () => {
    const { log, r } = listen("ねこ");
    r.onaudiostart?.();
    r.say([["ねこ"], false]);
    vi.advanceTimersByTime(2000);
    expect(r.stop).toHaveBeenCalled();
    vi.advanceTimersByTime(1300);
    expect(log).toEqual(["ready", "right: ねこ"]);
  });

  it("takes the last guess when the recognizer ends by itself", () => {
    const { log, r } = listen("ねこ");
    r.onaudiostart?.();
    r.say([["ねこ"], false]);
    r.onend?.();
    expect(log).toEqual(["ready", "right: ねこ"]);
  });

  it("tries again by itself, once, when the microphone never opened", () => {
    const { log, r } = listen("ねこ");
    r.onerror?.({ error: "aborted" });
    r.onend?.();
    expect(log).toEqual([]);
    vi.advanceTimersByTime(300);
    expect(made).toHaveLength(2);
    made[1].onaudiostart?.();
    made[1].say([["ねこ"], true]);
    expect(log).toEqual(["ready", "right: ねこ"]);
  });

  it("tells of the first failure when the second go fails too", () => {
    const { log, r } = listen();
    r.onerror?.({ error: "audio-capture" });
    r.onend?.();
    vi.advanceTimersByTime(300);
    made[1].onerror?.({ error: "not-allowed" });
    made[1].onend?.();
    vi.advanceTimersByTime(30000);
    expect(log).toEqual(["failed"]);
    expect(made).toHaveLength(2);
  });

  it("does not try again when the microphone is not allowed", () => {
    const { log, r } = listen();
    r.onerror?.({ error: "not-allowed" });
    r.onend?.();
    vi.advanceTimersByTime(30000);
    expect(log).toEqual(["blocked"]);
    expect(made).toHaveLength(1);
  });

  it("gives up when no words come", () => {
    const { log, r } = listen();
    r.onaudiostart?.();
    vi.advanceTimersByTime(SILENT_MS + 10);
    expect(log).toEqual(["ready", "silent"]);
  });

  it("says nothing once cancelled", () => {
    const { log, cancel, r } = listen("ねこ");
    cancel();
    r.onaudiostart?.();
    r.say([["ねこ"], true]);
    vi.advanceTimersByTime(30000);
    expect(log).toEqual([]);
    expect(r.abort).toHaveBeenCalled();
  });

  const track = {} as MediaStreamTrack;
  const onTrack = async (right = "ねこ") => {
    const log: string[] = [];
    listenOnce(Fake, { accept: (h) => h.includes(right), track: async () => track, onReady: () => log.push("ready"), onHeard: (h, ok) => log.push(`${ok ? "right" : "wrong"}: ${h.join("|")}`), onUnheard: (w) => log.push(w) });
    await vi.advanceTimersByTimeAsync(0);
    return log;
  };

  it("listens in both ways to a microphone already open, and takes the answer from either", async () => {
    const log = await onTrack();
    expect(made.map((r) => [r.continuous, r.start.mock.calls])).toEqual([[true, [[track]]], [false, [[track]]]]);
    made[0].onaudiostart?.();
    made[1].onaudiostart?.();
    made[0].say([[""], true]);
    made[1].say([["はこ", "ねこ"], true]);
    expect(log).toEqual(["ready", "right: はこ|ねこ"]);
    expect(made[0].abort).toHaveBeenCalled();
  });

  it("waits for the one that listens on when the other has ended at a pause", async () => {
    const log = await onTrack("ねこがすき");
    made[0].onaudiostart?.();
    made[1].say([["ねこが"], true]);
    made[1].onend?.();
    made[0].say([["ねこが"], true]);
    await vi.advanceTimersByTimeAsync(1000);
    made[0].say([["ねこが"], true], [["すき"], true]);
    expect(log).toEqual(["ready", "right: ねこがすき"]);
  });

  it("gives what both heard when neither is right", async () => {
    const log = await onTrack();
    made[0].onaudiostart?.();
    made[1].say([["いぬ"], true]);
    made[1].onend?.();
    made[0].say([["いぬ", "いむ"], true]);
    await vi.advanceTimersByTimeAsync(1600);
    expect(log).toEqual(["ready", "wrong: いぬ|いむ"]);
  });

  it("lets one recognizer open its own microphone when the open one fails", async () => {
    const log = await onTrack();
    for (const r of [...made]) {
      r.onerror?.({ error: "audio-capture" });
      r.onend?.();
    }
    await vi.advanceTimersByTimeAsync(300);
    expect(made).toHaveLength(3);
    expect(made[2].start).toHaveBeenCalledWith();
    made[2].say([["ねこ"], true]);
    expect(log).toEqual(["ready", "right: ねこ"]);
  });

  it("says soon that it could not make out what was said, when the words come back empty", () => {
    const { log, r } = listen();
    r.onaudiostart?.();
    r.say([[""], true]);
    vi.advanceTimersByTime(1600);
    expect(log).toEqual(["ready", "unclear"]);
  });

  it("stops at the first pause for a word alone", () => {
    listenOnce(Fake, { accept: () => true, word: true, onReady: () => {}, onHeard: () => {}, onUnheard: () => {} });
    expect(made[0].continuous).toBe(false);
  });

  it("tells when the student does not allow the microphone", async () => {
    const why: string[] = [];
    listenOnce(Fake, { accept: () => true, track: () => Promise.reject(new Error("no")), onReady: () => {}, onHeard: () => {}, onUnheard: (w) => why.push(w) });
    await vi.advanceTimersByTimeAsync(3000);
    expect(why).toEqual(["blocked"]);
    expect(made).toHaveLength(0);
  });

  it("does not start once cancelled while the microphone opens", async () => {
    const cancel = listenOnce(Fake, { accept: () => true, track: async () => null, onReady: () => {}, onHeard: () => {}, onUnheard: () => {} });
    cancel();
    await vi.advanceTimersByTimeAsync(3000);
    expect(made).toHaveLength(0);
  });

  it("does not listen on in Chrome on Android, which repeats itself", () => {
    expect(listen().r.continuous).toBe(true);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Linux; Android 16) Chrome/140" });
    expect(listen().r.continuous).toBe(false);
  });
});

describe("joinHeard", () => {
  it("joins parts, keeping the other ways each was heard", () => {
    expect(joinHeard([["猫が", "ねこが"], ["好きです", "すきです"]])).toEqual(["猫が好きです", "猫がすきです", "ねこが好きです"]);
  });
  it("takes a part that repeats what came before in its place", () => {
    expect(joinHeard([["猫"], ["猫が"], ["猫が好きです"]])).toEqual(["猫が好きです"]);
    expect(joinHeard([["猫"], ["猫"]])).toEqual(["猫"]);
  });
});
