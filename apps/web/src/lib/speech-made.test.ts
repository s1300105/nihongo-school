import { expect, it } from "vitest";
import { isToMake, madeOf, readAsMade, withMade } from "./speech-made";

const line = { path: "nanami/a.mp3", corrected: true, elsewhere: false, stays: false, asked: false, from: madeOf("まち") };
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

it("makes a line again without its correction once that is taken out, but not when the other rank still has it", () => {
  const made = { [line.path]: line.from };
  expect(isToMake({ ...line, corrected: false }, have, made)).toBe(true);
  expect(isToMake({ ...line, corrected: false, elsewhere: true }, have, made)).toBe(false);
  expect(isToMake({ ...line, corrected: false, stays: true }, have, made)).toBe(false);
  // (made so, it has no mark any more: put back, the same correction is a change)
  const after = withMade(made, { [line.path]: null });
  expect(after).toEqual({});
  expect(isToMake({ ...line, corrected: false }, have, after)).toBe(false);
  expect(isToMake(line, have, after)).toBe(true);
});

it("stops at a made.json that is broken", () => {
  expect(readAsMade({})).toEqual({});
  expect(readAsMade({ "nanami/0a1b.mp3": madeOf("まち") })).toEqual({ "nanami/0a1b.mp3": madeOf("まち") });
  for (const x of [[], null, "", 1, { "nanami/0a1b.mp3": 1 }, { "nanami/0a1b.mp3": "まち" }, { error: madeOf("まち") }]) expect(() => readAsMade(x), JSON.stringify(x)).toThrow();
});
