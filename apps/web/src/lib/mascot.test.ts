import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  calmer,
  CHARACTER_IDS,
  CHARACTERS,
  CLIP_WIDTHS,
  clipMove,
  clipsBetween,
  clipUrl,
  isClipped,
  KAPPA_ACTIONS,
  KAPPA_LOOP_MS,
  KAPPA_PROPERTY,
  type KappaClip,
  SIDE_ACTIONS,
  YOKAI_ACTIONS,
} from "./mascot";
import { pickWidth } from "./stacked-alpha";

// The animation file is made outside this repository; these are the names the app relies on.
const riv = readFileSync(new URL("../../public/animations/kappa.riv", import.meta.url)).toString("latin1");

describe("kappa.riv", () => {
  it("is a Rive file with the property the app uses", () => {
    expect(riv.startsWith("RIVE")).toBe(true);
    expect(riv).toContain(KAPPA_PROPERTY);
  });

  it.each(CHARACTER_IDS.filter((id) => !isClipped(id)))("has the %s's artboard and state machine, and a still for it", (id) => {
    const c = CHARACTERS[id];
    expect(riv).toContain(c.artboard);
    expect(riv).toContain(c.machine);
    expect(existsSync(new URL(`../../public${c.still}`, import.meta.url))).toBe(true);
  });

  it("has every move the app can ask for", () => {
    for (const a of KAPPA_ACTIONS) expect(riv).toContain(a);
  });
});

const exists = (path: string) => existsSync(new URL(`../../public${path}`, import.meta.url));

describe("the kappa's clips", () => {
  const joins: KappaClip[] = ["walk_in", "walk_out"];
  it.each([
    ["kappa", [...KAPPA_ACTIONS, ...joins]],
    ["kappa-side", [...SIDE_ACTIONS, ...joins]],
  ] as const)("has every clip of the %s at every width, and a still", (id, clips) => {
    for (const c of clips) for (const w of CLIP_WIDTHS) expect(exists(clipUrl(id, c, w)), `${id} ${c}.${w}`).toBe(true);
    expect(CHARACTERS[id].still).toContain("/mascot/");
    expect(exists(CHARACTERS[id].still)).toBe(true);
  });

  it("picks the smallest width that is sharp enough on the screen", () => {
    expect(pickWidth(96, 2)).toBe(240);
    expect(pickWidth(96, 3)).toBe(240);
    expect(pickWidth(240, 1)).toBe(240);
    expect(pickWidth(340, 1)).toBe(480);
    expect(pickWidth(340, 3)).toBe(480);
    expect(pickWidth(420, 2)).toBe(960);
  });

  it("joins standing to the walk and back", () => {
    expect(clipsBetween(null, "walk")).toEqual(["walk_in", "walk"]);
    expect(clipsBetween("idle", "walk")).toEqual(["walk_in", "walk"]);
    expect(clipsBetween("walk", "idle")).toEqual(["walk_out", "idle"]);
    expect(clipsBetween("walk", "joy")).toEqual(["walk_out", "joy"]);
    expect(clipsBetween("idle", "wave")).toEqual(["wave"]);
  });

  it("stands the side view still for a move it does not have", () => {
    expect(clipMove("kappa-side", "wave")).toBe("idle");
    expect(clipMove("kappa-side", "joy")).toBe("joy");
    expect(clipMove("kappa", "wave")).toBe("wave");
  });
});

describe("moves", () => {
  it("knows how long each move but idle and walk lasts", () => {
    expect(KAPPA_ACTIONS.filter((a) => !KAPPA_LOOP_MS[a])).toEqual(["idle", "walk"]);
  });

  it("gives the yokai every move but walking", () => {
    expect(YOKAI_ACTIONS).toHaveLength(KAPPA_ACTIONS.length - 1);
    expect(YOKAI_ACTIONS).not.toContain("walk");
  });

  it("turns spins and jumps into a nod for less motion", () => {
    expect(calmer("spinpose")).toBe("nod");
    expect(calmer("joy")).toBe("nod");
    expect(calmer("sad")).toBe("sad");
    expect(calmer("idle")).toBe("idle");
  });
});
