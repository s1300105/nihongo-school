import { describe, expect, it } from "vitest";
import { lessonCode, lessonOfCode, parseCode, placeCode, playedCode, townCode } from "./code";
import { lessonOrder } from "./order";

describe("the short names of lessons", () => {
  it("name a town, a place and a lesson", () => {
    expect([townCode("N5", 2), placeCode("n5", 2, 1), lessonCode("n5-2-1", 2)]).toEqual(["n5-2", "n5-2-1", "n5-2-1-2"]);
  });

  it("count lessons in the order they are played, not by the number they are kept under", () => {
    expect(lessonCode("n5-2-1", 3, 7)).toBe("n5-2-1-10");
    expect(lessonCode("n5-2-1", 4, 7)).toBe("n5-2-1-3");
    expect(lessonCode("n5-1-1", 3)).toBe("n5-1-1-3");
    expect(lessonCode("n5-1-1", 4)).toBe("n5-1-1"); // (no practice there)
    for (const practice of [0, 1, 7])
      for (const lesson of lessonOrder(practice)) expect(lessonOfCode(parseCode(lessonCode("n4-8-9", lesson, practice))!.n!, practice)).toBe(lesson);
    expect(lessonOfCode(4)).toBeNull();
  });

  it("are read as people type them, and nothing else is", () => {
    const code = { rank: "n5", town: 2, place: 1, n: 2 };
    expect(["n5-2-1-2", " N5-2-1-2 ", "ｎ５－２－１－２", "n5ー2ー1ー2"].map(parseCode)).toEqual([code, code, code, code]);
    expect(parseCode("n5-2")).toEqual({ rank: "n5", town: 2 });
    expect(parseCode("n4-2-10")).toEqual({ rank: "n4", town: 2, place: 10 });
    expect(["n5", "2-1", "n6-1", "n5-0", "n5-2-1-2-3", "n5-2-", "language"].map(parseCode)).toEqual(Array(7).fill(null));
  });

  it("says which lesson it was, for one its place has no more", () => {
    expect([1, 8, 3].map((l) => playedCode("n5-2-1", l, 5))).toEqual(["n5-2-1-1", "n5-2-1-7", "n5-2-1-8"]);
    expect([9, 10].map((l) => playedCode("n5-2-1", l, 5))).toEqual(["n5-2-1（旧 8 回目）", "n5-2-1（旧 9 回目）"]);
  });
});
