import { describe, expect, it } from "vitest";
import { fitsAvailability, substitutionErrorJa } from "./substitutions";

describe("fitsAvailability", () => {
  const tokyoWed = { weekday: 3, start_time: "19:00:00", end_time: "22:00:00", timezone: "Asia/Tokyo" };
  it("matches a lesson inside the slot, in the slot's time zone", () => {
    // Wednesday 20:00 in Tokyo = 11:00 UTC
    expect(fitsAvailability("2026-12-09T11:00:00Z", 50, [tokyoWed])).toBe(true);
  });
  it("rejects a lesson that runs past the end of the slot", () => {
    expect(fitsAvailability("2026-12-09T12:30:00Z", 50, [tokyoWed])).toBe(false);
  });
  it("rejects another weekday", () => {
    expect(fitsAvailability("2026-12-10T11:00:00Z", 50, [tokyoWed])).toBe(false);
  });
  it("uses each slot's own time zone", () => {
    // Wednesday 11:00 UTC is Wednesday 11:00 in London (winter)
    const london = { weekday: 3, start_time: "10:00", end_time: "12:00", timezone: "Europe/London" };
    expect(fitsAvailability("2026-12-09T11:00:00Z", 50, [london])).toBe(true);
    expect(fitsAvailability("2026-12-09T11:00:00Z", 50, [])).toBe(false);
  });
});

describe("substitutionErrorJa", () => {
  it("translates the database messages", () => {
    expect(substitutionErrorJa("the teacher already has a lesson at that time")).toContain("別の授業");
    expect(substitutionErrorJa("something else")).toContain("できませんでした");
  });
});
