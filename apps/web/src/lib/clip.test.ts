import { describe, expect, it } from "vitest";
import { CLIP_RATE, soundStart, wavFile } from "./clip";

const quietThen = (silence: number, sound: number) => {
  const pcm = new Float32Array(Math.round((silence + sound) * CLIP_RATE));
  for (let i = Math.round(silence * CLIP_RATE); i < pcm.length; i++) pcm[i] = i % 2 ? 0.3 : -0.3;
  return pcm;
};

describe("the silence at a recording's start", () => {
  it("is cut to 40 ms before the first sound", () => {
    expect(soundStart(quietThen(0.2, 0.5)) / CLIP_RATE).toBeCloseTo(0.16, 3);
  });

  it("is left when it is short already, or when there is only silence", () => {
    expect(soundStart(quietThen(0.03, 0.5))).toBe(0);
    expect(soundStart(new Float32Array(1000))).toBe(0);
  });

  it("does not hide a soft sound before a loud one", () => {
    const pcm = quietThen(0.3, 0.5);
    pcm[Math.round(0.2 * CLIP_RATE)] = 0.005; // −46 dB
    expect(soundStart(pcm) / CLIP_RATE).toBeCloseTo(0.16, 3);
  });
});

describe("the WAV file", () => {
  it("holds the samples from the start on, and says how many", () => {
    const v = new DataView(wavFile(new Float32Array([0, 0, 1, -1, 0.5]), 2));
    expect(v.byteLength).toBe(44 + 6);
    expect(v.getUint32(40, true)).toBe(6);
    expect(v.getUint32(24, true)).toBe(24000);
    expect([0, 1, 2].map((i) => v.getInt16(44 + i * 2, true))).toEqual([32767, -32767, 16384]);
  });
});
