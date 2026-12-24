import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SPLASH_SCREENS, splashFile, splashImages } from "./splash";

describe("splash screens", () => {
  it("has a picture for every screen (scripts/splash.ts makes them)", () => {
    const missing = SPLASH_SCREENS.map(splashFile).filter((f) => !existsSync(path.resolve(import.meta.dirname, "../../public", f.slice(1))));
    expect(missing).toEqual([]);
  });

  it("gives each device one picture only", () => {
    expect(new Set(splashImages.map((i) => i.media)).size).toBe(splashImages.length);
    expect(new Set(splashImages.map((i) => i.url)).size).toBe(splashImages.length);
  });
});
