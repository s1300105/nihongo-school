import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createListening, GAP_MS } from "./listening";
import type { AudioAnswer, CheckItem } from "./town-audio";

const item = (n: number, answer?: AudioAnswer): CheckItem => ({ path: `nanami/${n}.mp3`, text: `文${n}`, voice: "nanami", where: "", answer });
const ok: AudioAnswer = { verdict: "ok", issues: [], comment: "" };

function setUp(items: CheckItem[]) {
  const played: string[] = [];
  const saved: [string, AudioAnswer | null][] = [];
  const reply = { error: "" };
  const sound = { play: vi.fn(async (p: string) => void played.push(p)), pause: vi.fn(), setRate: vi.fn(), preload: vi.fn() };
  const p = createListening(items, sound, async (x, a) => {
    if (reply.error) return { error: reply.error };
    saved.push([x.text, a]);
    return { ok: true };
  });
  const verdicts = () => p.get().items.map((x) => x.answer?.verdict ?? "-").join(" ");
  const hearOut = async () => {
    p.ended();
    await vi.advanceTimersByTimeAsync(GAP_MS);
  };
  return { p, played, saved, reply, sound, verdicts, hearOut };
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
    expect(t.p.get()).toMatchObject({ run: "off", unsaved: 0 });
    expect(t.saved.map(([x, a]) => `${x} ${a?.verdict}`)).toEqual(["文1 ok", "文2 fix", "文3 ok"]);
  });

  it("begins with the first not answered, and passes over the answered ones", async () => {
    const t = setUp([item(1, ok), item(2), item(3, ok), item(4)]);
    expect(t.p.get().cur).toBe(1);
    t.p.toggleRun();
    await t.hearOut();
    expect(t.p.get().cur).toBe(3);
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
    expect(t.verdicts()).toBe("fix");
  });

  it("says so when an answer is refused, keeps it, and sends it again", async () => {
    const t = setUp([item(1), item(2)]);
    t.reply.error = "だめ";
    t.p.ok();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.p.get().unsaved).toBe(1);
    expect(t.p.get().message).toContain("保存できませんでした");
    t.reply.error = "";
    t.p.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.saved.map(([x]) => x)).toEqual(["文1"]);
    expect(t.p.get()).toMatchObject({ unsaved: 0, message: "" });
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
