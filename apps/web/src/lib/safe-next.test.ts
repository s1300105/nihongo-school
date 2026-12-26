import { describe, expect, it } from "vitest";
import { comeBackTo, safeNext } from "./safe-next";

const back = (url: string) => {
  const u = new URL(url, "https://x.test");
  return comeBackTo(u.pathname, u.searchParams);
};

describe("comeBackTo", () => {
  it("keeps the lesson and the rank", () => {
    expect(back("/place/p1?lesson=12")).toBe("/place/p1?lesson=12");
    expect(back("/practice/review?rank=n4")).toBe("/practice/review?rank=n4");
    expect(back("/home?town=n5-market")).toBe("/home?town=n5-market");
  });
  it("never starts a new test, and drops what it does not know", () => {
    expect(back("/gate/n5?start=1")).toBe("/gate/n5");
    expect(back("/place/p1?lesson=2&next=//evil.test")).toBe("/place/p1?lesson=2");
    expect(back("/place/p1?lesson=2%26x")).toBe("/place/p1");
    expect(back("/practice/review?rank=//evil.test")).toBe("/practice/review");
  });
  it("is a path safeNext takes", () => {
    expect(safeNext(back("/place/p1?lesson=2"))).toBe("/place/p1?lesson=2");
  });
});
