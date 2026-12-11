import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { calmer, CHARACTER_IDS, CHARACTERS, KAPPA_ACTIONS, KAPPA_LOOP_MS, KAPPA_PROPERTY, YOKAI_ACTIONS } from "./mascot";

// The animation file is made outside this repository; these are the names the app relies on.
const riv = readFileSync(new URL("../../public/animations/kappa.riv", import.meta.url)).toString("latin1");

describe("kappa.riv", () => {
  it("is a Rive file with the property the app uses", () => {
    expect(riv.startsWith("RIVE")).toBe(true);
    expect(riv).toContain(KAPPA_PROPERTY);
  });

  it.each(CHARACTER_IDS)("has the %s's artboard and state machine, and a still for it", (id) => {
    const c = CHARACTERS[id];
    expect(riv).toContain(c.artboard);
    expect(riv).toContain(c.machine);
    expect(existsSync(new URL(`../../public${c.still}`, import.meta.url))).toBe(true);
  });

  it("has every move the app can ask for", () => {
    for (const a of KAPPA_ACTIONS) expect(riv).toContain(a);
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
