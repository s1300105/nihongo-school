import { describe, expect, it } from "vitest";
import { brushStroke } from "./brush";

describe("brushStroke", () => {
  it("stays on the paper however far round it goes", () => {
    for (const sweep of [10, 68, 114, 171, 342]) {
      const { ink, dry } = brushStroke(sweep);
      expect(ink + (dry ?? "")).not.toMatch(/NaN/);
      for (const [, x, y] of ink.matchAll(/(-?[\d.]+) (-?[\d.]+)(?=[LAz])/g)) expect(Math.hypot(Number(x) - 24, Number(y) - 24)).toBeLessThan(23);
    }
  });

  it("leaves dry lines on a long stroke alone", () => {
    expect(brushStroke(10).dry).toBeNull();
    expect(brushStroke(342).dry).not.toBeNull();
  });
});
