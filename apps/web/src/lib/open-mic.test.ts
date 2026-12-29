import { describe, expect, it } from "vitest";
import { hearsTrack } from "./open-mic";

describe("hearsTrack", () => {
  it("is Chrome and Edge on a computer, from 135", () => {
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)";
    expect(hearsTrack(`${mac} Chrome/145.0.0.0 Safari/537.36`)).toBe(true);
    expect(hearsTrack(`${mac} Chrome/145.0.0.0 Safari/537.36 Edg/145.0.0.0`)).toBe(true);
    expect(hearsTrack(`${mac} Chrome/134.0.0.0 Safari/537.36`)).toBe(false);
    expect(hearsTrack(`${mac} Version/19.0 Safari/605.1.15`)).toBe(false);
    expect(hearsTrack("Mozilla/5.0 (Linux; Android 16) Chrome/145.0.0.0 Mobile Safari/537.36")).toBe(false);
    expect(hearsTrack("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) CriOS/145.0.0.0 Mobile/15E148")).toBe(false);
  });
});
