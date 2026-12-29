import { describe, expect, it } from "vitest";
import { dropSlot } from "./drop-slot";

const t = (w: number) => ({ w, h: 40 });
const [are, wa, watashi, no, bangou] = [t(60), t(40), t(40), t(40), t(110)];

describe("dropSlot", () => {
  it("puts a wide last tile before each of the others (あれ・は・私・の + 番号です)", () => {
    const others = [are, wa, watashi, no];
    // the left edges of the others: 0, 68, 116, 164, then the end
    for (const [k, x] of [0, 68, 116, 164, 212].entries()) {
      expect(dropSlot(bangou, others, 500, 8, x, 0)).toBe(k);
      expect(dropSlot(bangou, others, 500, 8, x + 10, 12)).toBe(k);
    }
  });
  it("puts a short first tile after a wide one", () => {
    expect(dropSlot(wa, [bangou, no], 500, 8, 0, 0)).toBe(0);
    expect(dropSlot(wa, [bangou, no], 500, 8, 118, 0)).toBe(1);
    expect(dropSlot(wa, [bangou, no], 500, 8, 400, 0)).toBe(2);
  });
  it("follows the rows when the line wraps", () => {
    // width 200: [あれ は 私] / [の …]; a wide tile fits the first row only near its start
    const others = [are, wa, watashi, no];
    expect(dropSlot(bangou, others, 200, 8, 0, 0)).toBe(0);
    expect(dropSlot(bangou, others, 200, 8, 68, 0)).toBe(1);
    expect(dropSlot(bangou, others, 200, 8, 48, 48)).toBe(4);
  });
  it("tells apart two places that both wrap to the start of the next row", () => {
    // width 220: [あれ は 私 の] / [番号です]; before の it wraps to the same spot as after の
    const others = [are, wa, watashi, no];
    expect(dropSlot(bangou, others, 220, 8, 0, 48)).toBe(4); // lifted and put back
    expect(dropSlot(bangou, others, 220, 8, 164, 0)).toBe(3); // over の
    expect(dropSlot(bangou, others, 220, 8, 116, 0)).toBe(2); // over 私
  });
  it("takes an empty line", () => {
    expect(dropSlot(bangou, [], 200, 8, 90, 30)).toBe(0);
  });
});
