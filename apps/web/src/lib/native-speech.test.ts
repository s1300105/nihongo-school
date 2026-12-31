import { afterEach, describe, expect, it, vi } from "vitest";
import { NativeRecognizer } from "./native-speech";

function fakeApp() {
  let partial: ((d: { matches: string[] }) => void) | null = null;
  const sr = {
    requestPermissions: vi.fn(async () => ({ speechRecognition: "granted" })),
    removeAllListeners: vi.fn(async () => {}),
    addListener: vi.fn((_: string, fn: (d: { matches: string[] }) => void) => {
      partial = fn;
      return { remove: async () => {} };
    }),
    start: vi.fn(async () => {}),
    stop: vi.fn(async () => {}),
    available: vi.fn(async () => ({ available: true })),
  };
  vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { SpeechRecognition: sr } } });
  return { sr, say: (m: string[]) => partial?.({ matches: m }) };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("NativeRecognizer", () => {
  it("gives the last guess once the student is quiet", async () => {
    vi.useFakeTimers();
    const { sr, say } = fakeApp();
    const r = new NativeRecognizer();
    const got: string[][] = [];
    let ended = false;
    r.onresult = (e) => got.push(Array.from(e.results[0]).map((a) => a.transcript));
    r.onend = () => (ended = true);
    r.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(sr.start).toHaveBeenCalledWith(expect.objectContaining({ language: "ja-JP", partialResults: true }));
    say(["こん"]);
    await vi.advanceTimersByTimeAsync(1500); // (a stop to think is not the end)
    say(["こんにちは", "こんにちわ"]);
    await vi.advanceTimersByTimeAsync(2100);
    expect(got).toEqual([["こんにちは", "こんにちわ"]]);
    expect(ended).toBe(true);
    expect(sr.stop).toHaveBeenCalled();
  });

  it("is ready only once the phone has opened the microphone", async () => {
    const { sr } = fakeApp();
    let opened = () => {};
    sr.start.mockImplementationOnce(() => new Promise<void>((done) => (opened = done)));
    const r = new NativeRecognizer();
    const ready = vi.fn();
    r.onaudiostart = ready;
    r.start();
    await new Promise((res) => setTimeout(res, 0));
    expect(ready).not.toHaveBeenCalled();
    opened();
    await new Promise((res) => setTimeout(res, 0));
    expect(ready).toHaveBeenCalledTimes(1);
    r.abort();
  });

  it("reports no speech when nothing was heard", async () => {
    vi.useFakeTimers();
    fakeApp();
    const r = new NativeRecognizer();
    const errors: string[] = [];
    r.onerror = (e) => errors.push(e.error);
    r.start();
    await vi.advanceTimersByTimeAsync(9600);
    expect(errors).toEqual(["no-speech"]);
  });

  it("reports a refused microphone", async () => {
    const { sr } = fakeApp();
    sr.requestPermissions.mockResolvedValueOnce({ speechRecognition: "denied" });
    const r = new NativeRecognizer();
    const errors: string[] = [];
    r.onerror = (e) => errors.push(e.error);
    r.start();
    await new Promise((res) => setTimeout(res, 0));
    expect(errors).toEqual(["not-allowed"]);
    expect(sr.start).not.toHaveBeenCalled();
  });
});
