import { expect, it } from "vitest";
import { isToMake, madeOf } from "./speech-made";

const line = { path: "nanami/a.mp3", corrected: true, stays: false, asked: false, from: madeOf("まち") };
const have = new Set([line.path]);

it("makes a corrected line again only when its correction has changed", () => {
  expect(isToMake(line, have, { [line.path]: madeOf("まち") })).toBe(false);
  expect(isToMake(line, have, { [line.path]: madeOf("ちょう") })).toBe(true);
  expect(isToMake(line, have, {})).toBe(true); // corrected now, and made before that
});

it("makes a line that has no recording, or is asked for, whatever was made before", () => {
  const made = { [line.path]: line.from };
  expect(isToMake(line, new Set(), made)).toBe(true);
  expect(isToMake({ ...line, stays: true }, new Set(), made)).toBe(true);
  expect(isToMake({ ...line, asked: true }, have, made)).toBe(true);
});

it("leaves a line with no correction, and one bent by hand", () => {
  expect(isToMake({ ...line, corrected: false }, have, {})).toBe(false);
  expect(isToMake({ ...line, stays: true }, have, {})).toBe(false);
});
