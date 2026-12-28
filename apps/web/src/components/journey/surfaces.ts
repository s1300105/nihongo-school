import * as THREE from "three";
import { BY_MATERIAL, painting, type Pixels, SURFACES, type Surface, surfaceOf, type SurfaceName, UV_SPAN } from "./paint";
import type { Painted } from "./paint.worker";

/**
 * The surfaces of the world (paint.ts) as textures, laid on its materials. Painting them is most of the work of
 * putting a town together (some 0.6 s on a slow phone), so a worker does it while the town's files are on their way.
 * What the worker has not painted, or cannot, is painted here when it is needed.
 *
 * The shade multiplies the material's own colour, which is raised by the shade's mean, so a surface keeps the
 * colour it had without one.
 */

type Baked = { map: THREE.DataTexture; normal: THREE.DataTexture; rough?: THREE.DataTexture; mean: number };
const baked = new Map<Surface, Baked>();

function texture(data: Uint8Array<ArrayBuffer>, w: number, h: number) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.colorSpace = THREE.NoColorSpace; // the shade is a plain multiplier, not a colour picture
  t.needsUpdate = true;
  return t;
}

function keep(s: Surface, p: Pixels): Baked {
  const out: Baked = {
    map: texture(p.map, p.w, p.h),
    normal: texture(p.normal, p.w, p.h),
    rough: p.rough && texture(p.rough, p.w, p.h),
    mean: p.mean,
  };
  baked.set(s, out);
  return out;
}

export function bake(s: Surface): Baked {
  const hit = baked.get(s);
  if (hit) return hit;
  const steps = painting(s);
  for (;;) {
    const step = steps.next();
    if (step.done) return keep(s, step.value);
  }
}

/** Bakes the surface of a material (by name), if it has one that is not baked yet, a few rows in each step. */
export function* bakeFor(name: string): Generator<void, void> {
  const s = surfaceOf(name);
  if (s && !baked.has(s)) keep(s, yield* painting(s));
}

// ------------------------------------------------------------------ the worker

const NAMES = new Map(Object.entries(SURFACES).map(([name, s]) => [s, name as SurfaceName]));
/** How long the worker may take over what is asked of it (ms); after that the page paints. */
const PATIENCE = 6000;
let worker: Worker | null = null;
let broken = typeof Worker === "undefined";
/** What the worker is painting, and what tells that it is done. */
const asked = new Map<Surface, { done: Promise<void>; tell: () => void }>();

function giveUp() {
  broken = true;
  worker?.terminate();
  worker = null;
  for (const a of asked.values()) a.tell();
  asked.clear();
}

function got({ data }: MessageEvent<Painted>) {
  const s = SURFACES[data.name];
  if (!baked.has(s)) keep(s, data.pixels);
  asked.get(s)?.tell();
  asked.delete(s);
  if (asked.size) return;
  worker?.terminate(); // (a new one comes if another town needs more)
  worker = null;
}

/** Has the worker paint these surfaces; resolves when they are ready to use, or the page has to paint them itself. */
function order(surfaces: Iterable<Surface>): Promise<void> {
  const waits: Promise<void>[] = [];
  for (const s of surfaces) {
    const name = NAMES.get(s);
    if (broken || !name || baked.has(s)) continue;
    let a = asked.get(s);
    if (!a) {
      try {
        if (!worker) {
          worker = new Worker(new URL("./paint.worker.ts", import.meta.url), { type: "module" });
          worker.onmessage = got;
          worker.onerror = giveUp;
        }
        worker.postMessage(name);
      } catch {
        giveUp();
        break;
      }
      let tell = () => {};
      const done = new Promise<void>((r) => (tell = r));
      asked.set(s, (a = { done, tell }));
    }
    waits.push(a.done);
  }
  if (!waits.length || performance.now() >= by) return Promise.resolve();
  const late = setTimeout(giveUp, PATIENCE);
  return new Promise((go) => {
    waiting.add(go);
    void Promise.all(waits).then(() => {
      clearTimeout(late);
      waiting.delete(go);
      go();
    });
  });
}

/** Until when a wait for the worker may last (a time of `performance.now`), and who waits. */
let by = Infinity;
const waiting = new Set<() => void>();

/**
 * Something cannot wait for the worker longer than this (ms): from then on, what comes in is let go at once and the
 * page paints what is missing. Returns what ends it.
 */
export function paintBy(ms: number) {
  const at = performance.now() + ms;
  by = at;
  const timer = setTimeout(() => {
    for (const go of waiting) go();
    waiting.clear();
  }, ms);
  return () => {
    clearTimeout(timer);
    if (by === at) by = Infinity;
  };
}

/** The same, for the materials (by name) of a piece of the town that has just come in. */
export function paintFor(materials: Iterable<string>) {
  const need = new Set<Surface>();
  for (const m of materials) {
    const s = surfaceOf(m);
    if (s) need.add(s);
  }
  return order(need);
}

/** Lays its surface on a material of the world model, if it has one. */
export function dressMaterial(m: THREE.MeshStandardMaterial, anisotropy: number) {
  const s = BY_MATERIAL[m.name];
  if (!s) return;
  const b = bake(s);
  const fit = (t: THREE.Texture) => {
    // a copy per size (straw shares thatch's picture at a smaller size)
    const c = t.clone();
    c.repeat.set(UV_SPAN / s.size[0], UV_SPAN / s.size[1]);
    c.anisotropy = anisotropy;
    c.needsUpdate = true;
    return c;
  };
  m.map = fit(b.map);
  m.normalMap = fit(b.normal);
  if (b.rough) {
    m.roughnessMap = fit(b.rough);
    m.roughness = 1; // the map holds the roughness itself
  }
  m.color.multiplyScalar(1 / Math.max(0.4, b.mean));
  m.needsUpdate = true;
}

/**
 * Bakes the surfaces most towns use while the town's files are still on their way: in the worker, or without one
 * here, one at a time so that the page stays free, and none while `held`. Returns what stops it (once the files are
 * in, each material bakes what it needs itself).
 */
export function bakeAhead(held: () => boolean) {
  const { planks, grain, plaster, rock, kawara, noshi, thatch, granite, mossRock, cloth, lacquer, shoji, ripples } = SURFACES;
  const left: Surface[] = [planks, grain, plaster, rock, kawara, noshi, thatch, granite, mossRock, cloth, lacquer, shoji, ripples];
  void order(left);
  let timer = window.setTimeout(function next() {
    if (!broken) return; // the worker paints them
    if (held()) {
      timer = window.setTimeout(next, 100);
      return;
    }
    const s = left.shift();
    if (!s) return;
    bake(s);
    timer = window.setTimeout(next);
  });
  return () => clearTimeout(timer);
}
