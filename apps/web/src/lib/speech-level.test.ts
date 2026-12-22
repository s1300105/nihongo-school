import { describe, expect, it } from "vitest";
import { measure, RATE, shiftGain, STEP_DB, stepsFor, TARGET } from "./speech-level";

/** One 48 kbit/s frame (144 bytes) of a 24 kHz mono MP3 with this global gain, the rest filled with a pattern. */
function frame(gain: number) {
  const f = new Uint8Array(144).fill(0xa5);
  f.set([0xff, 0xf3, 0x64, 0xc4]);
  const bits = [...f.subarray(7, 9)].map((b) => b.toString(2).padStart(8, "0")).join("");
  const set = bits.slice(0, 6) + gain.toString(2).padStart(8, "0") + bits.slice(14);
  f[7] = parseInt(set.slice(0, 8), 2);
  f[8] = parseInt(set.slice(8), 2);
  return f;
}
const file = (...gains: number[]) => new Uint8Array(gains.flatMap((g) => [...frame(g)]));

describe("speech levels", () => {
  it("measures the speech, not the silence around it", () => {
    const pcm = new Int16Array(RATE * 2);
    for (let i = RATE / 2; i < RATE; i++) pcm[i] = Math.round(0.2 * 32768 * Math.sin((2 * Math.PI * 200 * i) / RATE));
    const m = measure(pcm);
    expect(m.loud).toBeCloseTo(20 * Math.log10(0.2 / Math.SQRT2), 1);
    expect(m).toMatchObject({ lead: 0.5, length: 0.5, tail: 1 });
  });

  it("leaves what is near the target, and never turns up into clipping", () => {
    expect(stepsFor({ loud: TARGET + 1.4, peak: -4 })).toBe(0);
    expect(stepsFor({ loud: TARGET - 2.2, peak: -4 })).toBe(1);
    expect(stepsFor({ loud: TARGET - 4.4, peak: -6 })).toBe(3);
    expect(stepsFor({ loud: TARGET - 4.4, peak: -3 })).toBe(1);
    expect(stepsFor({ loud: TARGET + 3.1, peak: -1 })).toBe(-2);
    expect(stepsFor(measure(new Int16Array(RATE)))).toBe(0);
    expect(STEP_DB).toBeCloseTo(1.505, 3);
  });

  it("changes only the gain of each frame, and back", () => {
    const mp3 = file(140, 0, 171);
    expect(shiftGain(mp3, 2)).toEqual(file(142, 0, 173));
    expect(shiftGain(shiftGain(mp3, -3), 3)).toEqual(mp3);
  });

  it("refuses what it does not know", () => {
    expect(() => shiftGain(new Uint8Array(200), 1)).toThrow(/not a 24 kHz mono MP3/);
    expect(() => shiftGain(file(254), 3)).toThrow(/range/);
  });
});
