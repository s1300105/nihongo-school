import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NAME_GROUPS, TOWN_JA } from "./admin-names";
import { findNames } from "./find-names";
import { BUILT_RANKS, TOWNS } from "./journey";

const ROOT = path.join(__dirname, "../../../..");

describe("the list of names (/admin/names)", () => {
  it("has each group once, and each name once in its group", () => {
    const ids = NAME_GROUPS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const g of NAME_GROUPS) {
      const names = g.names.map((n) => n.name);
      expect(names.filter((n, i) => names.indexOf(n) !== i), g.title).toEqual([]);
    }
  });

  it("calls the towns what the syllabus calls them", () => {
    for (const rank of BUILT_RANKS) {
      const lines = readFileSync(path.join(ROOT, `content/syllabus/${rank}/places.txt`), "utf8").split("\n").filter((l) => l.startsWith("== "));
      const towns = lines.map((l) => l.slice(3).split("|").map((x) => x.trim()));
      expect(TOWNS[rank].map((t, i) => [String(t.number), t.map, t.name, TOWN_JA[rank][i]])).toEqual(towns.map((t) => t.slice(0, 4)));
    }
  });

  it("names documents that are there", () => {
    const files = NAME_GROUPS.flatMap((g) => g.source?.match(/[^\s、]+\.(?:md|txt|ts)/g) ?? []);
    expect(files.length).toBeGreaterThan(5);
    expect(files.filter((f) => !existsSync(path.join(ROOT, f)))).toEqual([]);
  });

  it("is searched by a name, what it was called before, or its name in the code", () => {
    const found = (q: string) => findNames(NAME_GROUPS, q).flatMap((g) => g.names.map((n) => n.name));
    expect(found("マス")).toEqual(expect.arrayContaining(["Chapter", "Square"]));
    expect(found("ＰＬＡＣＥ syllabus")).toEqual(["Chapter"]);
    expect(found("この名前はない")).toEqual([]);
    expect(findNames(NAME_GROUPS, "  ")).toEqual(NAME_GROUPS);
  });
});
