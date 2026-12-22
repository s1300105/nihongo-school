import { describe, expect, it } from "vitest";
import { enterPresses } from "./keys";

const el = (tag: "button" | "input", pressed?: string) =>
  ({ matches: () => tag === "button", getAttribute: () => pressed ?? null }) as unknown as Element;

describe("enterPresses", () => {
  it("leaves Enter to the button in focus, going round with Tab", () => {
    expect(enterPresses(el("button"), true, false)).toBe(true);
    expect(enterPresses(el("button", "false"), true, true)).toBe(true);
  });
  it("checks when the answer in focus is the one picked", () => {
    expect(enterPresses(el("button", "true"), true, true)).toBe(false);
    // (a mark on Kappa's page can be taken off again: nothing is ready to check yet)
    expect(enterPresses(el("button", "true"), true, false)).toBe(true);
  });
  it("checks after a tap, while typing, and with nothing in focus", () => {
    expect(enterPresses(el("button"), false, true)).toBe(false);
    expect(enterPresses(el("input"), true, true)).toBe(false);
    expect(enterPresses(null, true, true)).toBe(false);
  });
});
