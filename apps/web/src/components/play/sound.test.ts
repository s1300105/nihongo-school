import { beforeEach, describe, expect, it, vi } from "vitest";

/** The one element that reads: the test says when a recording ends. */
class FakeAudio {
  static made: FakeAudio[] = [];
  src = "";
  currentTime = 0;
  paused = true;
  onended?: () => void;
  onpause?: () => void;
  constructor() {
    FakeAudio.made.push(this);
  }
  addEventListener() {}
  load() {}
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
    this.onpause?.();
  }
}
const settle = () => new Promise((r) => setTimeout(r, 5));

let sound: typeof import("./sound");
/** The text being read now ("" when none). */
const reading = () => {
  const a = FakeAudio.made[0];
  return a && !a.paused ? a.src : "";
};
const end = async () => {
  const a = FakeAudio.made[0];
  a.paused = true;
  a.onended?.();
  await settle();
};

beforeEach(async () => {
  vi.resetModules();
  FakeAudio.made = [];
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://bucket");
  vi.stubGlobal("window", {});
  vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("Audio", FakeAudio);
  // (each recording's address in memory is its text's own address)
  vi.stubGlobal("fetch", async (url: string) => ({ ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(url).buffer }));
  vi.doMock("@/lib/clip", () => ({ readyClip: async (b: ArrayBuffer) => new TextDecoder().decode(b) }));
  vi.doMock("@/lib/speech", () => ({ speechUrl: (_: string, text: string) => text, wordSpeechText: (label: string) => label }));
  vi.spyOn(URL, "createObjectURL").mockImplementation((x) => x as unknown as string);
  sound = await import("./sound");
});

describe("a word said by a tap", () => {
  it("does not cut off the sentence being read", async () => {
    sound.speak("sentence");
    await settle();
    expect(sound.speakAside("tile")).toBe(false);
    await settle();
    expect(reading()).toBe("sentence");
    await end();
    expect(sound.isSpeaking()).toBe(false);
    expect(sound.speakAside("tile")).toBe(true);
    await settle();
    expect(reading()).toBe("tile");
  });
  it("does not take the place of a sentence still being fetched", async () => {
    sound.speak("sentence");
    expect(sound.speakAside("tile")).toBe(false);
    await settle();
    expect(reading()).toBe("sentence");
  });
  it("replaces another tapped word, and a sentence replaces it", async () => {
    sound.speakAside("tile 1");
    await settle();
    expect(sound.speakAside("tile 2")).toBe(true);
    await settle();
    expect(reading()).toBe("tile 2");
    sound.speak("sentence");
    await settle();
    expect(reading()).toBe("sentence");
    expect(sound.speakAside("tile 3")).toBe(false);
  });
});

describe("afterSpeaking", () => {
  it("runs at once when nothing is read, else when the reading has ended", async () => {
    const say = vi.fn();
    sound.afterSpeaking(say);
    expect(say).toHaveBeenCalledTimes(1);
    sound.speak("sentence");
    await settle();
    sound.afterSpeaking(say);
    expect(say).toHaveBeenCalledTimes(1);
    await end();
    expect(say).toHaveBeenCalledTimes(2);
  });
  it("does not run after a stop, another reading, or being called off", async () => {
    const say = vi.fn();
    sound.speak("sentence");
    await settle();
    sound.afterSpeaking(say);
    sound.stopSpeaking();
    sound.speak("sentence");
    await settle();
    sound.afterSpeaking(say);
    sound.speak("other");
    await settle();
    sound.afterSpeaking(say)();
    await end();
    expect(say).not.toHaveBeenCalled();
  });
});
