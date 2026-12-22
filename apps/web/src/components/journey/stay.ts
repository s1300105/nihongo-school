import * as THREE from "three";

/**
 * What the map keeps for a while after its page is left, so that coming back from another tab is quick: the
 * renderer with its canvas (its shaders made, its textures on the graphics card), and the region's description.
 * The town itself is let go of once the next one is drawn, as its shaders last only while something uses them,
 * or after KEEP_FOR: a lesson does not run with a map in memory behind it.
 */
const KEEP_FOR = 30_000;

let kept: { renderer: THREE.WebGLRenderer; free: () => void; timer: number } | null = null;

/** Leaves the renderer for the next visit; `free` lets go of what this one drew. */
export function keepRenderer(renderer: THREE.WebGLRenderer, free: () => void) {
  renderer.domElement.remove();
  drop();
  const timer = window.setTimeout(drop, KEEP_FOR);
  kept = { renderer, free, timer };
}

/** Lets go of a renderer whose graphics card was taken back: what it drew is gone from there already. */
export function dropRenderer(renderer: THREE.WebGLRenderer, free: () => void) {
  renderer.domElement.remove();
  renderer.forceContextLoss(); // (first: the card, if it is back, does not know what it is told to let go of)
  free();
  renderer.dispose();
}

function drop() {
  if (!kept) return;
  clearTimeout(kept.timer);
  kept.free();
  kept.renderer.dispose();
  kept.renderer.forceContextLoss(); // (its memory at once, not when the browser gets round to it)
  kept = null;
}

/** The renderer left by the last visit, or a new one, its canvas put into `into`. Call `shown` once the map is drawn. */
export function takeRenderer(into: HTMLElement) {
  if (kept?.renderer.getContext().isContextLost()) drop(); // (a phone may take it back while the page is away)
  const from = kept;
  kept = null;
  if (from) clearTimeout(from.timer);
  const renderer = from?.renderer ?? new THREE.WebGLRenderer({ antialias: true });
  renderer.domElement.className = "block size-full";
  into.appendChild(renderer.domElement);
  let freed = false;
  const shown = () => {
    if (freed) return;
    freed = true;
    from?.free();
  };
  return { renderer, shown };
}

const regions = new Map<string, Promise<unknown>>();

/** The region's region.json (the same for the whole visit to the site). */
export function loadRegion<T>(id: string): Promise<T> {
  let r = regions.get(id);
  if (!r) {
    r = fetch(`/world/${id}/region.json`, { signal: AbortSignal.timeout(15_000) }).then((x) => {
      if (!x.ok) throw new Error(`region ${id}: ${x.status}`);
      return x.json();
    });
    regions.set(id, r);
    r.catch(() => regions.delete(id));
  }
  return r as Promise<T>;
}

/** Lets go of all a scene holds on the graphics card (a surface shared with the next town stays, as that one uses it). */
export function freeScene(scene: THREE.Scene) {
  scene.traverse((o) => {
    const drawn = o as Partial<THREE.Mesh>;
    drawn.geometry?.dispose();
    for (const m of [drawn.material ?? []].flat()) {
      for (const t of Object.values(m)) if (t instanceof THREE.Texture) t.dispose();
      m.dispose();
    }
  });
}
