import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A page at `pathname`, where a link to `to` is pressed by `press`. */
function page(pathname: string) {
  let listener: (e: unknown) => void = () => {};
  const location = { pathname };
  vi.stubGlobal("window", { location });
  vi.stubGlobal("document", { addEventListener: (_: string, f: typeof listener) => (listener = f) });
  const press = (to: string, more = {}) => listener({ target: { closest: () => ({ target: "", pathname: to }) }, ...more });
  return { location, press };
}

describe("the map stands still while another page is opened", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("from the press until that page is there, or a while has passed", async () => {
    const { location, press } = page("/home");
    const { pageHeld } = await import("./hold");
    expect(pageHeld()).toBe(false);
    press("/place/1");
    expect(pageHeld()).toBe(true);
    vi.advanceTimersByTime(6001);
    expect(pageHeld()).toBe(false);
    press("/home");
    expect(pageHeld()).toBe(false); // (another town of the same page)
    press("/place/1", { metaKey: true });
    expect(pageHeld()).toBe(false); // (a new tab)
    press("/place/1");
    location.pathname = "/place/1";
    expect(pageHeld()).toBe(false);
  });

  it("lets go once the map has gone, or the student went back: the same page again is not held", async () => {
    const { location, press } = page("/home");
    const { letGo, pageHeld } = await import("./hold");
    press("/practice");
    location.pathname = "/practice"; // (the map goes)
    letGo();
    vi.advanceTimersByTime(1600);
    location.pathname = "/home";
    expect(pageHeld()).toBe(false);
  });

  it("does not hold a map that is opened by a link", async () => {
    const { location, press } = page("/profile");
    const { pageHeld } = await import("./hold");
    press("/home");
    location.pathname = "/home";
    expect(pageHeld()).toBe(false);
  });

  it("goes on when free, and never once the page has gone", async () => {
    page("/home");
    const { whenFree } = await import("./hold");
    let held = true;
    let gone = false;
    const went: string[] = [];
    void whenFree(() => held, () => gone).then(() => went.push("free"));
    await vi.advanceTimersByTimeAsync(500);
    expect(went).toEqual([]);
    held = false;
    await vi.advanceTimersByTimeAsync(100);
    expect(went).toEqual(["free"]);
    gone = true;
    void whenFree(() => held, () => gone).then(() => went.push("gone"));
    await vi.advanceTimersByTimeAsync(5000);
    expect(went).toEqual(["free"]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
