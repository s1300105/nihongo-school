import { expect, it } from "vitest";
import { lessonName, lessonOrder } from "./order";
import { inSetShape, newLessonsOf, shapeOf } from "./rules";
import { shapesOf } from "./shapes.suite";

it("is every town's but the first, once its content is stored for it", () => {
  expect(shapeOf("n5", 1)).toBe(null);
  expect([2, 3].map((t) => shapeOf("n5", t))).toEqual(["full", "full"]);
  expect([shapeOf("n5", 4), shapeOf("n4", 1), shapeOf("n4", 2)]).toEqual(["short", "short", "short"]);
  for (const [rank, town] of [["n5", 3], ["n5", 4], ["n4", 1]] as const) expect(inSetShape(rank, town, undefined)).toBe(false);
  expect(inSetShape("n5", 1, 0)).toBe(false);
  expect(inSetShape("n5", 4, 0)).toBe(true);
  expect(inSetShape("n5", 4, 7)).toBe(false);
  expect(inSetShape("n5", 3, 7)).toBe(true);
  expect(lessonOrder(2).map((l) => lessonName(l, 2, newLessonsOf(2)))).toEqual([null, null, null, null, null]);
});

shapesOf("n5");
