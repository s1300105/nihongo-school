import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BUILT_RANKS, TOWNS } from "./journey";
import { TOWN_MOVIES, clipFor, townMovie } from "./movies";

const PUBLIC = path.join(path.dirname(new URL(import.meta.url).pathname), "../../public");

describe("town movies", () => {
  it("are for towns that exist, other than N5's first (the journey starts there; N4's first is reached from the Spring Gate)", () => {
    for (const rank of BUILT_RANKS)
      for (const n of Object.keys(TOWN_MOVIES[rank]).map(Number)) {
        expect(TOWNS[rank].some((t) => t.number === n)).toBe(true);
        if (rank === "n5") expect(n).toBeGreaterThan(1);
      }
    expect(townMovie("n4", 1)).toBeDefined();
  });

  it("point to files that are there (mp4 clips and their stills)", () => {
    for (const m of BUILT_RANKS.flatMap((r) => Object.values(TOWN_MOVIES[r]))) {
      for (const clip of [m!, m!.portrait].filter((c) => c !== undefined)) {
        for (const file of [clip.src, clip.poster]) {
          if (!file || /^https?:/.test(file)) continue;
          expect(file.startsWith("/movies/")).toBe(true);
          expect(existsSync(path.join(PUBLIC, file)), file).toBe(true);
        }
        if (!/^https?:/.test(clip.src)) expect(clip.src.endsWith(".mp4")).toBe(true);
      }
    }
  });

  it("picks the tall clip for a screen taller than wide, where there is one", () => {
    const wide = { src: "/movies/w.mp4" };
    const tall = { src: "/movies/t.mp4" };
    expect(clipFor({ ...wide, portrait: tall }, 390, 844).src).toBe(tall.src);
    expect(clipFor({ ...wide, portrait: tall }, 1280, 800).src).toBe(wide.src);
    expect(clipFor({ ...wide, portrait: tall }, 800, 800).src).toBe(wide.src);
    expect(clipFor(wide, 390, 844).src).toBe(wide.src);
  });

  it.each([
    ["n5", "/movies"],
    ["n4", "/movies/n4"],
  ] as const)("has a wide and a tall clip for every %s town after the first, its own", (rank, dir) => {
    for (const t of TOWNS[rank].filter((t) => t.number > 1)) {
      const m = townMovie(rank, t.number);
      expect(m?.src, `${rank} town ${t.number}`).toBe(`${dir}/town-${t.number}.mp4`);
      expect(m?.portrait?.src).toBe(`${dir}/town-${t.number}-portrait.mp4`);
    }
  });

  it("has none for a missing town", () => {
    expect(townMovie("n5", undefined)).toBeUndefined();
    expect(townMovie("n4", 99)).toBeUndefined();
  });
});
