import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FRIENDS, introduced, introductionOf, metFriends, metGuests, N4_GUESTS } from "./friends";
import { N4_TOWNS, N5_TOWNS } from "./journey";
import { TALES } from "./yokai-tales";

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

describe("introducing the yokai", () => {
  it("introduces each host in full in the first town it keeps, and no one twice", () => {
    const met = [...N5_TOWNS.map((t) => introductionOf("n5", t.number)), ...N4_TOWNS.map((t) => introductionOf("n4", t.number))].flatMap((i) => i?.meet ?? []);
    expect(met).toEqual(["kappa", "tanuki", "kitsune", "chochin", "tengu", ...N4_GUESTS.map((g) => g.id)]);
  });

  it("town 1 names the others its lessons speak of", () => {
    expect(introductionOf("n5", 1)).toEqual({ meet: ["kappa"], names: ["tanuki", "kitsune", "tengu"] });
  });

  it("introduces the regular friends to a student who begins at N4, and not to one who came through N5", () => {
    expect(introductionOf("n4", 1, true)).toEqual({ meet: ["kappa", "ittan"], names: ["tanuki", "kitsune", "chochin", "tengu"] });
    expect(introductionOf("n4", 1)).toEqual({ meet: ["ittan"], names: [] });
  });

  it("has everyone introduced so far in the friends' book", () => {
    expect([...introduced({ n5: 1, n4: 0 })].sort()).toEqual(["kappa", "kitsune", "tanuki", "tengu"]);
    expect(introduced({ n5: 5, n4: 0 }).has("chochin")).toBe(true);
    expect(introduced({ n5: 1, n4: 2 }).size).toBe(7);
  });

  it("has a tale short enough for the card, and what it is like here, for everyone", () => {
    for (const f of [...FRIENDS, ...N4_GUESTS]) {
      expect(TALES[f.id].tale.length).toBeLessThanOrEqual(240);
      expect(TALES[f.id].from.length).toBeGreaterThan(0);
      expect(f.about.length).toBeGreaterThan(0);
    }
  });

  // A regular friend's name in a town's lessons (a guest speaks only in its own town, which introduces it).
  it("introduces the regular friends before any N5 lesson uses their name", () => {
    const written: Record<string, RegExp> = { kappa: /かっぱ|河童/, tanuki: /たぬき|狸/, kitsune: /きつね|狐/, chochin: /ちょうちん|提灯/, tengu: /てんぐ|天狗/ };
    const dir = new URL("../../../../content/syllabus/n5/places/", import.meta.url);
    const missing: string[] = [];
    for (const file of readdirSync(dir)) {
      const known = introduced({ n5: Number(file.split("-")[0]), n4: 0 });
      const text = readFileSync(new URL(file, dir), "utf8");
      for (const f of FRIENDS) if (written[f.id].test(text) && !known.has(f.id)) missing.push(`${file}: ${f.name}`);
    }
    expect(missing).toEqual([]);
  });
});
