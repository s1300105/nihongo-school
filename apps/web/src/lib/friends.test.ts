import { describe, expect, it } from "vitest";
import { FRIENDS, metFriends, metGuests, N4_GUESTS } from "./friends";
import { N4_TOWNS, N5_TOWNS } from "./journey";

describe("the friends' book", () => {
  it("has every host of the N5 towns", () => {
    for (const t of N5_TOWNS) expect(FRIENDS.some((f) => f.id === t.host)).toBe(true);
  });

  it("starts with the kappa only", () => {
    expect([...metFriends({ talks: [], doneTowns: [] })]).toEqual([["kappa", 1]]);
  });

  it("meets a friend by a talk or by a place done in a town they keep, in the first such town", () => {
    const met = metFriends({ talks: [{ from: "kitsune", town: 1 }, { from: "tanuki", town: 3 }, { from: "someone", town: 1 }], doneTowns: [1, 2] });
    expect(met.get("kitsune")).toBe(1);
    expect(met.get("tanuki")).toBe(2);
    expect(met.has("chochin")).toBe(false);
    expect(met.size).toBe(3);
  });
});

describe("N4_GUESTS", () => {
  it("has one guest for each of N4's eight towns", () => {
    expect(N4_GUESTS.map((g) => g.town)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(new Set(N4_GUESTS.map((g) => g.id)).size).toBe(8);
  });
});

describe("metGuests", () => {
  it("each N4 town's host is its guest", () => {
    for (const t of N4_TOWNS) expect(N4_GUESTS.find((g) => g.town === t.number)?.id).toBe(t.host);
  });
  it("meets a guest by a talk or by a place done in its town, in the first such town", () => {
    const met = metGuests({ talks: [{ from: "karakasa", town: 1 }, { from: "kitsune", town: 1 }], doneTowns: [1, 3] });
    expect(met.get("karakasa")).toBe(1);
    expect(met.get("ittan")).toBe(1);
    expect(met.get("zashiki")).toBe(3);
    expect(met.size).toBe(3);
  });
});
