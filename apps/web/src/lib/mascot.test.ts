import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { calmer, KAPPA_ACTIONS, KAPPA_ARTBOARD, KAPPA_LOOP_MS, KAPPA_MACHINE, KAPPA_PROPERTY, KAPPA_STILL } from "./mascot";

// The animation file is made outside this repository; these are the names the app relies on.
const riv = readFileSync(new URL("../../public/animations/kappa.riv", import.meta.url)).toString("latin1");

describe("kappa.riv", () => {
  it("is a Rive file with the artboard, state machine and property the app uses", () => {
    expect(riv.startsWith("RIVE")).toBe(true);
    for (const name of [KAPPA_ARTBOARD, KAPPA_MACHINE, KAPPA_PROPERTY]) expect(riv).toContain(name);
  });

  it("has a still to show while it loads", () => {
    expect(existsSync(new URL(`../../public${KAPPA_STILL}`, import.meta.url))).toBe(true);
  });

  it("has every move the app can ask for", () => {
    for (const a of KAPPA_ACTIONS) expect(riv).toContain(a);
  });
});

describe("moves", () => {
  it("knows how long each move but idle and walk lasts", () => {
    expect(KAPPA_ACTIONS.filter((a) => !KAPPA_LOOP_MS[a])).toEqual(["idle", "walk"]);
  });

  it("turns spins and jumps into a nod for less motion", () => {
    expect(calmer("spinpose")).toBe("nod");
    expect(calmer("joy")).toBe("nod");
    expect(calmer("sad")).toBe("sad");
    expect(calmer("idle")).toBe("idle");
  });
});
