import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createListening, createOutbox, GAP_MS, RETRY_MS, SLOW_MS } from "./listening";
import type { AudioAnswer, CheckItem } from "./town-audio";

const item = (n: number, answer?: AudioAnswer): CheckItem => ({ path: `nanami/${n}.mp3`, text: `文${n}`, voice: "nanami", where: "", answer });
const ok: AudioAnswer = { verdict: "ok", issues: [], comment: "" };

function setUp(items: CheckItem[], how?: { all: boolean }) {
  const played: string[] = [];
  const saved: [string, AudioAnswer | null][] = [];
  const reply = { error: "" };
  const sound = { play: vi.fn(async (p: string) => void played.push(p)), pause: vi.fn(), setRate: vi.fn(), preload: vi.fn() };
  const outbox = createOutbox(async (x, a) => {
    if (reply.error) return { error: reply.error };
    saved.push([x.text, a]);
    return { ok: true, at: new Date().toISOString() };
  });
  const p = createListening(items, sound, outbox, how);
  const verdicts = () => p.get().items.map((x) => x.answer?.verdict ?? "-").join(" ");
  const hearOut = async () => {
    p.ended();
    await vi.advanceTimersByTimeAsync(GAP_MS);
  };
  return { p, outbox, played, saved, reply, sound, verdicts, hearOut };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("hearing recordings one after another", () => {
  it("takes one that ends with nothing pressed as fine, and goes on by itself to the end", async () => {
    const t = setUp([item(1), item(2), item(3)]);
    t.p.toggleRun();
    await t.hearOut();
    expect(t.verdicts()).toBe("ok - -");
    t.p.fix(); // the second, while it plays: on to the third
    await t.hearOut();
    expect(t.verdicts()).toBe("ok fix ok");
    expect(t.played).toEqual(["nanami/1.mp3", "nanami/2.mp3", "nanami/3.mp3"]);
    expect(t.p.get()).toMatchObject({ run: "off" });
    expect(t.outbox.get().unsaved).toBe(0);
    expect(t.saved.map(([x, a]) => `${x} ${a?.verdict}`)).toEqual(["文1 ok", "文2 fix", "文3 ok"]);
  });

  it("begins with the first not answered, and passes over the answered ones", async () => {
    const t = setUp([item(1, ok), item(2), item(3, ok), item(4)]);
    expect(t.p.get().cur).toBe(1);
    t.p.toggleRun();
    await t.hearOut();
    expect(t.p.get().cur).toBe(3);
  });

  it("goes through every one in order when asked to (what a search found), and keeps the answers given before", async () => {
    const fix: AudioAnswer = { verdict: "fix", issues: ["cut"], comment: "" };
    const t = setUp([item(1, ok), item(2), item(3, fix)], { all: true });
    expect(t.p.get().cur).toBe(0);
    t.p.toggleRun();
    for (let i = 0; i < 3; i++) await t.hearOut();
    expect(t.played).toEqual(["nanami/1.mp3", "nanami/2.mp3", "nanami/3.mp3"]);
    expect(t.verdicts()).toBe("ok ok fix");
    expect(t.saved.map(([x]) => x)).toEqual(["文2"]);
    expect(t.p.get().run).toBe("off");
    t.p.toggleRun(); // once more, from the first
    expect(t.p.get().cur).toBe(0);
  });

  it("marks the one before as wrong without stopping the one playing", async () => {
    const t = setUp([item(1), item(2), item(3)]);
    t.p.toggleRun();
    await t.hearOut();
    t.p.fixBefore();
    expect(t.verdicts()).toBe("fix - -");
    expect(t.p.get()).toMatchObject({ cur: 1, run: "new" });
  });

  it("answers nothing when it does not run by itself, or after the corrected one was played", async () => {
    const t = setUp([{ ...item(1), doubt: { label: "読み", why: "", altPath: "check/1.mp3", pitch: null, same: [] } }, item(2)]);
    t.p.again();
    await t.hearOut();
    t.p.toggleRun();
    t.p.alt();
    await t.hearOut();
    expect(t.verdicts()).toBe("- -");
    expect(t.played.at(-1)).toBe("check/1.mp3");
  });

  it("plays all of them once more when every one is answered, and changes no answer", async () => {
    const t = setUp([item(1, ok), item(2, { verdict: "fix", issues: ["pitch"], comment: "低い" })]);
    t.p.open(1);
    t.p.toggleRun();
    await t.hearOut();
    await t.hearOut();
    expect(t.played).toEqual(["nanami/2.mp3", "nanami/1.mp3", "nanami/2.mp3"]);
    expect(t.saved).toEqual([]);
    expect(t.p.get().run).toBe("off");
  });

  it("stops, and does not take it as fine, when a recording cannot be played", async () => {
    const t = setUp([item(1), item(2)]);
    t.sound.play.mockRejectedValueOnce(new Error("no such file"));
    t.p.toggleRun();
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.p.get()).toMatchObject({ cur: 0, run: "off" });
    expect(t.p.get().message).toContain("鳴らせません");
    expect(t.verdicts()).toBe("- -");
  });

  it("keeps what is wrong and the note, and saves the latest", async () => {
    const t = setUp([item(1)]);
    t.p.fix();
    t.p.issue("reading");
    t.p.issue("pitch");
    t.p.issue("reading");
    t.p.comment("ひ");
    t.p.comment("ひく");
    await vi.advanceTimersByTimeAsync(1000);
    expect(t.saved.at(-1)).toEqual(["文1", { verdict: "fix", issues: ["pitch"], comment: "ひく" }]);
    t.p.ok(); // 次へ: it stays wrong
    await t.hearOut();
    expect(t.verdicts()).toBe("fix");
  });

  it("takes none as fine before it was heard to its end", async () => {
    const t = setUp([item(1), item(2)]);
    t.p.ok(); // nothing has sounded: it plays
    t.p.ok();
    t.p.ok();
    expect(t.played).toEqual(["nanami/1.mp3"]);
    expect(t.p.get()).toMatchObject({ cur: 0, waiting: true });
    expect(t.verdicts()).toBe("- -");
    t.p.ended(); // the OK counts now, and the next plays
    expect(t.verdicts()).toBe("ok -");
    expect(t.p.get()).toMatchObject({ cur: 1, waiting: false });
    t.p.ok();
    t.p.prev(); // left before its end: the OK is gone
    await t.hearOut();
    expect(t.verdicts()).toBe("ok -");
  });

  it("does not take one that could not be played as fine, however OK is pressed", async () => {
    const t = setUp([item(1), item(2)]);
    t.sound.play.mockRejectedValue(new Error("no such file"));
    t.p.toggleRun();
    await vi.advanceTimersByTimeAsync(0);
    t.p.ok();
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.verdicts()).toBe("- -");
    expect(t.p.get()).toMatchObject({ cur: 0, waiting: false });
  });

  it("changes a wrong one to fine only after it is heard, and stays on it", async () => {
    const t = setUp([item(1), item(2)]);
    t.p.fix();
    t.p.toOk();
    expect(t.verdicts()).toBe("fix -");
    t.p.ended();
    expect(t.verdicts()).toBe("ok -");
    expect(t.p.get().cur).toBe(0);
  });

  it("says so when an answer is refused, and sends it again on its own or when asked", async () => {
    const t = setUp([item(1), item(2)]);
    t.reply.error = "だめ";
    t.p.fix();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.outbox.get()).toMatchObject({ unsaved: 1, failed: "だめ" });
    t.outbox.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.saved).toEqual([]);
    t.reply.error = "";
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    expect(t.saved.map(([x]) => x)).toEqual(["文1"]);
    expect(t.outbox.get()).toEqual({ unsaved: 0, slow: false, failed: "" });
  });

  it("tells of an answer that is long on its way", async () => {
    let arrive = () => {};
    const outbox = createOutbox(() => new Promise((done) => (arrive = () => done({ ok: true, at: null }))));
    outbox.put(item(1), ok);
    await vi.advanceTimersByTimeAsync(SLOW_MS - 1);
    expect(outbox.get()).toMatchObject({ unsaved: 1, slow: false });
    await vi.advanceTimersByTimeAsync(1);
    expect(outbox.get()).toMatchObject({ unsaved: 1, slow: true });
    arrive();
    await vi.advanceTimersByTimeAsync(0);
    expect(outbox.get()).toEqual({ unsaved: 0, slow: false, failed: "" });
  });

  it("keeps a refused answer and its note when another list is opened", async () => {
    const t = setUp([item(1), item(2)]);
    t.reply.error = "だめ";
    t.p.fix();
    t.p.comment("要再録");
    t.p.leave();
    const next = createListening([item(2), item(1)], t.sound, t.outbox);
    expect(next.get().items[1].answer).toEqual({ verdict: "fix", issues: [], comment: "要再録" });
    t.reply.error = "";
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    expect(t.saved.at(-1)).toEqual(["文1", { verdict: "fix", issues: [], comment: "要再録" }]);
    expect(t.outbox.get().unsaved).toBe(0);
  });

  it("shows an answer given elsewhere since, but not one older than its own", async () => {
    const t = setUp([item(1)]);
    const list = (comment: string, at: number) => [{ ...item(1, { verdict: "fix", issues: [], comment }), answeredAt: new Date(at).toISOString() }];
    const shown = (items: CheckItem[]) => createListening(items, t.sound, t.outbox).get().items[0].answer?.comment;
    const before = Date.now();
    await vi.advanceTimersByTimeAsync(1000);
    t.p.fix();
    t.p.comment("a");
    expect(shown(list("よそ", before + 60000))).toBe("a"); // not stored yet: never lost
    await vi.advanceTimersByTimeAsync(1000);
    expect(t.outbox.get().unsaved).toBe(0);
    expect(shown(list("古い", before))).toBe("a"); // a list fetched before it was stored
    expect(shown([item(1)])).toBe("a");
    expect(shown(list("新しい", before + 60000))).toBe("新しい");
    expect(shown(list("古い", before))).toBe("新しい"); // an older list coming last does not bring "a" back
    expect(shown([item(1)])).toBe("新しい");
    t.p.comment("b"); // answered here once more: on its way
    expect(shown(list("新しい", before + 60000))).toBe("b");
  });

  it("plays as fast as asked, within bounds, and leaves less of a gap when fast", async () => {
    const t = setUp([item(1), item(2)]);
    t.p.setRate(9);
    expect(t.p.get().rate).toBe(2.5);
    t.p.setRate(2);
    t.p.toggleRun();
    expect(t.sound.play).toHaveBeenLastCalledWith("nanami/1.mp3", 2);
    t.p.ended();
    await vi.advanceTimersByTimeAsync(GAP_MS / 2);
    expect(t.p.get().cur).toBe(1);
  });
});
