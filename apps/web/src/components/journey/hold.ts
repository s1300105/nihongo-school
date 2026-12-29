const HOLD_FOR = 6000; // ms the map stands still after a link is pressed

let pressed = { on: "", until: 0 };

// (from when this file is read, not from when the map is mounted: "Start" can be pressed while the page is waking up)
if (typeof document !== "undefined")
  document.addEventListener(
    "click",
    (e) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (!a || a.target || a.pathname === window.location.pathname || e.metaKey || e.ctrlKey || e.shiftKey) return;
      pressed = { on: window.location.pathname, until: performance.now() + HOLD_FOR };
    },
    true,
  );

/** The page that was waited for is there (the map has gone), or the student went back: coming to the map again, it does not
 * wait out what is left of the press before. */
export const letGo = () => void (pressed = { on: "", until: 0 });
if (typeof window !== "undefined") window.addEventListener?.("popstate", letGo);

/**
 * Whether a link to another page was pressed on this one and that page is still to come. The map then stands still, and
 * so does what is left of getting it ready (its surfaces, its batches, its shaders): on a slow device they would hold up
 * the page being opened. (Should that page not come, the map goes on after a while.)
 */
export function pageHeld() {
  return performance.now() < pressed.until && window.location.pathname === pressed.on;
}

/** Resolves once `held` says no more; never, and with nothing left running, once `gone` does. */
export async function whenFree(held: () => boolean, gone: () => boolean) {
  while (gone() || held()) await new Promise((done) => gone() || setTimeout(done, 100));
}

let left = { region: "", at: -Infinity };
/** The map of `region` was left, and what it drew with is kept for `KEEP_FOR` (./stay). */
export const leaving = (region: string) => void (left = { region, at: performance.now() });
/** How long the map's renderer is kept once its page is left (ms). */
export const KEEP_FOR = 30_000;
/** Whether a map (this `region`'s, or any) was left so lately that coming back to it is quick. */
export const leftLately = (region = left.region) => typeof window !== "undefined" && region === left.region && performance.now() - left.at < KEEP_FOR;
