import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { N5_TOWNS } from "./journey";
import { TOWN_MOVIES, clipFor, townMovie } from "./movies";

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

  it("has a wide and a tall clip for every N5 town after the first", () => {
    for (const t of N5_TOWNS.filter((t) => t.number > 1)) {
      const m = townMovie(t.number);
      expect(m?.src, `town ${t.number}`).toBe(`/movies/town-${t.number}.mp4`);
      expect(m?.portrait?.src).toBe(`/movies/town-${t.number}-portrait.mp4`);
    }
  });

  it("has none for a missing town", () => {
    expect(townMovie(undefined)).toBeUndefined();
    expect(townMovie(99)).toBeUndefined();
  });
});
