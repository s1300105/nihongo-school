import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { N5_TOWNS } from "./journey";
import { TOWN_MOVIES, townMovie } from "./movies";

const PUBLIC = path.join(path.dirname(new URL(import.meta.url).pathname), "../../public");

describe("town movies", () => {
  it("are for towns that exist, other than the first", () => {
    for (const n of Object.keys(TOWN_MOVIES).map(Number)) {
      expect(N5_TOWNS.some((t) => t.number === n)).toBe(true);
      expect(n).toBeGreaterThan(1);
    }
  });

  it("point to files that are there (mp4 clips and their stills)", () => {
    for (const m of Object.values(TOWN_MOVIES)) {
      for (const file of [m!.src, m!.poster]) {
        if (!file || /^https?:/.test(file)) continue;
        expect(file.startsWith("/movies/")).toBe(true);
        expect(existsSync(path.join(PUBLIC, file)), file).toBe(true);
      }
      if (!/^https?:/.test(m!.src)) expect(m!.src.endsWith(".mp4")).toBe(true);
    }
  });

  it("has none for a missing town", () => {
    expect(townMovie(undefined)).toBeUndefined();
    expect(townMovie(99)).toBeUndefined();
  });
});
