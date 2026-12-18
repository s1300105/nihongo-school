import { describe, expect, it } from "vitest";
import type { Exercise } from "./build";
import { onceSaver, tally } from "./saving";

const listen: Exercise = { kind: "listen", say: "a", options: ["a", "b"], answer: 0, meaning: "" };

describe("saving a lesson once", () => {
  it("saves once while the save waits, however often it is asked", () => {
    const saver = onceSaver<{ ok: boolean }>((o) => !o.ok);
    let calls = 0;
    const never = () => {
      calls++;
      return new Promise<{ ok: boolean }>(() => {});
    };
    for (let i = 0; i < 1500; i++) void saver.request(never);
    expect(calls).toBe(1);
  });

  it("saves once when it works", async () => {
    const saver = onceSaver<{ ok: boolean }>((o) => !o.ok);
    let calls = 0;
    const ok = async () => (calls++, { ok: true });
    await saver.request(ok);
    await saver.request(ok);
    await saver.retry(ok);
    expect(calls).toBe(1);
  });

  it("after a failure, saves again only when retried", async () => {
    const saver = onceSaver<{ ok: boolean }>((o) => !o.ok);
    let calls = 0;
    const bad = async () => (calls++, { ok: false });
    await saver.request(bad);
    await saver.request(bad);
    expect(calls).toBe(1);
    await saver.retry(bad);
    expect(calls).toBe(2);
    await saver.retry(async () => (calls++, { ok: true }));
    await saver.retry(bad);
    expect(calls).toBe(3);
  });
});

describe("what is counted", () => {
  it("leaves out a question skipped last", () => {
    const xs = [listen, listen, listen];
    const first = new Map([
      [0, true],
      [1, true],
    ]);
    expect(tally(xs, first, new Set([2]))).toEqual({ correct: 2, total: 2, firsts: [true, true, null] });
  });
});
