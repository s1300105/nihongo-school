/**
 * The pictures of the world's surfaces, painted in code: roof tiles (kawara), wood grain, plaster, thatch, stone,
 * paper, cloth and water. Each is a small tileable texture (a shade, a relief turned into a normal map, and for tiles
 * a sheen), so the model file stays small. Only sums, no three.js: a worker paints them (paint.worker.ts), so that the
 * page is not held up, and where there is none the page does (surfaces.ts).
 *
 * The model's texture coordinates are in metres, divided by UV_SPAN (see tools/world/build.py): on a roof u runs along
 * the eave and v down the slope, and wood grain runs along v. A surface's size is how many metres one copy covers;
 * every size must divide 2.4 m, the step the model shifts each face by.
 */

/** The model's texture coordinates are metres divided by this (as UV_SPAN in tools/world/build.py). */
export const UV_SPAN = 48;

type Pixel = { h: number; a: number; r?: number; tint?: [number, number, number] };
type Painter = (x: number, y: number, u: number, v: number) => Pixel;

export type Surface = {
  /** metres covered by one copy, along u and v */
  size: [number, number];
  px: [number, number];
  relief: number;
  painter: () => Painter;
};

// ------------------------------------------------------------------ noise

function random(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Smooth value noise that wraps every `cx` by `cy` cells; read it with u, v in [0, 1). */
export function noise(cx: number, cy: number, seed: number) {
  const r = random(seed);
  const g = Float32Array.from({ length: cx * cy }, () => r());
  return (u: number, v: number) => {
    const x = u * cx;
    const y = v * cy;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % cx) + cx) % cx;
    const y0 = ((yi % cy) + cy) % cy;
    const x1 = (x0 + 1) % cx;
    const y1 = (y0 + 1) % cy;
    const a = g[y0 * cx + x0];
    const b = g[y0 * cx + x1];
    const c = g[y1 * cx + x0];
    const d = g[y1 * cx + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

/** A few octaves of noise, 0..1 around 0.5. */
export function fbm(cx: number, cy: number, seed: number, octaves = 4) {
  const layers = Array.from({ length: octaves }, (_, o) => noise(cx << o, cy << o, seed + o * 101));
  return (u: number, v: number) => {
    let sum = 0;
    let amp = 0.5;
    let total = 0;
    for (const n of layers) {
      sum += n(u, v) * amp;
      total += amp;
      amp *= 0.5;
    }
    return sum / total;
  };
}

/** One random number per cell of a grid, stable for the same cell. */
export function cells(seed: number) {
  return (i: number, j: number) => {
    let h = (i * 374761393 + j * 668265263 + seed * 2246822519) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const frac = (x: number) => x - Math.floor(x);

// ------------------------------------------------------------------ the surfaces

/**
 * Hongawara: rows of rounded cover tiles (marugawara) running down the slope over the joints of concave pan
 * tiles (hiragawara). Seen from afar it is the cover rows that read, so they are bold and the courses faint.
 */
const kawara: Surface = {
  size: [0.8, 0.6],
  px: [256, 192],
  relief: 3.2,
  painter() {
    const grit = fbm(16, 12, 3);
    const tone = cells(11);
    const channels = 4;
    const courses = 3;
    const R = 0.3; // half the cover tile's width, as a share of a channel
    return (_x, _y, u, v) => {
      const cu = u * channels;
      const across = frac(cu); // 0 and 1 are the joints, where the cover tiles sit
      const dx = Math.min(across, 1 - across);
      const cv = v * courses;
      const row = Math.floor(cv);
      const down = frac(cv); // 0 at the top of a course, 1 at its lower lip
      const cover = dx < R;
      let h: number;
      let a: number;
      if (cover) {
        const round = Math.sqrt(1 - (dx / R) ** 2);
        h = 0.45 + 0.55 * round + 0.06 * down;
        // lit along the crown, dark where it meets the pan tiles
        a = 0.5 + 0.5 * round ** 0.6 + (tone(Math.round(cu) % channels, row) - 0.5) * 0.12;
        a *= 0.8 + 0.2 * smooth(0, 0.06, down); // the small step where one cover tile sits on the next
      } else {
        const s = (dx - R) / (0.5 - R);
        h = 0.25 - 0.15 * Math.sin((s * Math.PI) / 2) + 0.08 * down;
        a = (0.6 + 0.12 * s + (tone(Math.floor(cu), row + 7) - 0.5) * 0.12) * (0.75 + 0.25 * smooth(0, 0.12, down));
        a *= 0.55 + 0.45 * smooth(0, 0.18, s); // the shadow beside each cover row
      }
      a *= 0.94 + (grit(u, v) - 0.5) * 0.14;
      const r = (cover ? 0.38 : 0.6) + (grit(v, u) - 0.5) * 0.2;
      return { h, a, r };
    };
  },
};

/** The ridge: thin tiles stacked in layers. */
const noshi: Surface = {
  size: [0.6, 0.6],
  px: [128, 128],
  relief: 1.6,
  painter() {
    const grit = fbm(8, 8, 5);
    const tone = cells(13);
    return (_x, _y, u, v) => {
      const layer = v * 12;
      const s = frac(layer);
      const h = Math.sin(s * Math.PI) ** 0.5;
      const a = (0.8 + (tone(0, Math.floor(layer)) - 0.5) * 0.12 + (grit(u, v) - 0.5) * 0.1) * (0.7 + 0.3 * h);
      return { h, a, r: 0.45 + (grit(v, u) - 0.5) * 0.2 };
    };
  },
};

/** Thatch: bundles of straw, combed down the slope and cut in courses. */
const thatch: Surface = {
  size: [0.6, 0.6],
  px: [256, 256],
  relief: 2.6,
  painter() {
    const strands = noise(160, 6, 21);
    const fine = noise(320, 12, 22);
    const clump = fbm(8, 4, 23);
    return (_x, _y, u, v) => {
      const course = frac(v * 2 + (clump(u, 0.3) - 0.5) * 0.25);
      const s = strands(u, v) * 0.65 + fine(u, v) * 0.35;
      const butt = smooth(0.82, 1, course); // the cut ends, lighter and standing out
      const h = s * 0.7 + course * 0.4 + butt * 0.2;
      const a = (0.62 + s * 0.38 + butt * 0.1) * (0.75 + 0.25 * smooth(0, 0.18, course)) * (0.9 + clump(u, v) * 0.2);
      return { h, a };
    };
  },
};

/** Boards side by side, the grain running along v, with dark joints and the odd knot. */
const planks: Surface = {
  size: [1.2, 2.4],
  px: [256, 512],
  relief: 2,
  painter() {
    const boards = 8;
    const warp = fbm(4, 2, 31);
    const fiber = noise(256, 24, 32);
    const tone = cells(33);
    const knot = cells(34);
    return (_x, _y, u, v) => {
      const bu = u * boards;
      const b = Math.floor(bu);
      const across = frac(bu);
      const seed = tone(b, 0);
      const joint = frac(v + seed); // boards end at different heights
      const end = Math.min(joint, 1 - joint) < 0.004 && seed > 0.45;
      const edge = Math.min(across, 1 - across);
      const seam = smooth(0, 0.05, edge) * (end ? 0.35 : 1);
      const rings = Math.sin((across * 3 + warp(u, v) * 6 + seed * 10) * Math.PI * 2);
      const grain = 0.5 + 0.5 * rings;
      // a knot: a dark eye with the grain around it
      const kv = frac(v * 2 + knot(b, 1)) - 0.5;
      const ku = across - 0.5;
      const kd = Math.hypot(ku * 1.0, kv * 6);
      const eye = knot(b, 2) > 0.7 ? 1 - smooth(0.05, 0.12, kd) : 0;
      const f = fiber(u, v);
      const a =
        (0.76 + (seed - 0.5) * 0.22 + grain * 0.16 + (f - 0.5) * 0.14 - eye * 0.35) * (0.3 + 0.7 * seam);
      const h = seam * 0.6 + grain * 0.12 + f * 0.1 - eye * 0.1;
      return { h, a, r: 0.7 + (f - 0.5) * 0.15 };
    };
  },
};

/** Grain alone, for beams, posts and trunks. */
const grain: Surface = {
  size: [0.6, 1.2],
  px: [128, 256],
  relief: 0.9,
  painter() {
    const warp = fbm(3, 2, 41);
    const fiber = noise(128, 16, 42);
    return (_x, _y, u, v) => {
      const rings = 0.5 + 0.5 * Math.sin((u * 9 + warp(u, v) * 5) * Math.PI * 2);
      const f = fiber(u, v);
      return { h: rings * 0.3 + f * 0.25, a: 0.8 + rings * 0.12 + (f - 0.5) * 0.14 };
    };
  },
};

/** Bark: deep strips running up the trunk. */
const bark: Surface = {
  size: [0.6, 1.2],
  px: [128, 256],
  relief: 3,
  painter() {
    const strips = noise(24, 3, 51);
    const fine = noise(96, 12, 52);
    return (_x, _y, u, v) => {
      const s = strips(u, v);
      const f = fine(u, v);
      const h = s * 0.7 + f * 0.3;
      return { h, a: 0.6 + h * 0.45 };
    };
  },
};

/** Lacquer, as on a torii: almost smooth, worn in places. */
const lacquer: Surface = {
  size: [1.2, 1.2],
  px: [128, 128],
  relief: 0.4,
  painter() {
    const wear = fbm(6, 6, 61);
    const fine = noise(64, 64, 62);
    return (_x, _y, u, v) => {
      const w = wear(u, v);
      const worn = smooth(0.7, 0.8, w);
      return { h: fine(u, v) * 0.3 + worn * 0.15, a: 0.96 - worn * 0.1 + (fine(u, v) - 0.5) * 0.04, r: 0.4 + worn * 0.3 };
    };
  },
};

/** Bamboo: a node every so often, fine streaks between. */
const bamboo: Surface = {
  size: [0.3, 0.4],
  px: [64, 128],
  relief: 1.6,
  painter() {
    const streak = noise(48, 4, 71);
    return (_x, _y, u, v) => {
      const d = Math.abs(v - 0.5);
      const node = 1 - smooth(0.0, 0.03, d);
      const ring = 1 - smooth(0.03, 0.06, d);
      const s = streak(u, v);
      return { h: node * 0.8 + s * 0.15, a: 0.9 + node * 0.12 - ring * 0.08 + (s - 0.5) * 0.08, r: 0.35 + node * 0.2 };
    };
  },
};

/** Plaster: soft clouds of tone and a fine grit. */
const plaster: Surface = {
  size: [2.4, 2.4],
  px: [256, 256],
  relief: 0.5,
  painter() {
    const cloud = fbm(6, 6, 81, 4);
    const grit = noise(256, 256, 82);
    return (_x, _y, u, v) => {
      const c = cloud(u, v);
      const g = grit(u, v);
      return { h: c * 0.5 + g * 0.25, a: 0.93 + (c - 0.5) * 0.12 + (g - 0.5) * 0.04 };
    };
  },
};

/** Weathered stone, with a few cracks. */
const rock: Surface = {
  size: [1.2, 1.2],
  px: [256, 256],
  relief: 2.2,
  painter() {
    const body = fbm(8, 8, 91, 5);
    const crack = fbm(6, 6, 92, 3);
    const where = noise(3, 3, 94);
    const speck = noise(256, 256, 93);
    return (_x, _y, u, v) => {
      const b = body(u, v);
      const c = (1 - smooth(0, 0.012, Math.abs(crack(u, v) - 0.5))) * smooth(0.55, 0.7, where(u, v));
      const s = speck(u, v);
      const a = 0.8 + (b - 0.5) * 0.42 + (s > 0.86 ? 0.08 : s < 0.1 ? -0.08 : 0) - c * 0.3;
      return { h: b * 0.8 - c * 0.3 + s * 0.05, a };
    };
  },
};

/** Stone with moss in its hollows. */
const mossRock: Surface = {
  ...rock,
  painter() {
    const stone = rock.painter();
    const moss = fbm(5, 5, 95);
    return (x, y, u, v) => {
      const p = stone(x, y, u, v);
      const m = smooth(0.52, 0.68, moss(u, v)) * (1 - p.h * 0.5);
      const k = Math.min(1, m);
      return { h: p.h + m * 0.15, a: p.a * (1 - k * 0.12), tint: [1 - k * 0.28, 1 - k * 0.06, 1 - k * 0.42] };
    };
  },
};

/** Dressed granite for paving and stepping stones: speckled and fine. */
const granite: Surface = {
  size: [0.6, 0.6],
  px: [128, 128],
  relief: 0.6,
  painter() {
    const speck = noise(128, 128, 101);
    const cloud = fbm(4, 4, 102);
    return (_x, _y, u, v) => {
      const s = speck(u, v);
      const c = cloud(u, v);
      const a = 0.86 + (c - 0.5) * 0.14 + (s > 0.8 ? 0.1 : s < 0.18 ? -0.14 : 0);
      return { h: c * 0.3 + s * 0.2, a };
    };
  },
};

/** Shoji: paper with a thin wooden lattice. */
const shoji: Surface = {
  size: [0.6, 0.6],
  px: [256, 256],
  relief: 1.2,
  painter() {
    const fiber = noise(96, 96, 111);
    return (_x, _y, u, v) => {
      const du = Math.abs(frac(u * 5) - 0.5);
      const dv = Math.abs(frac(v * 4) - 0.5);
      const bar = Math.max(smooth(0.465, 0.48, du), smooth(0.465, 0.48, dv));
      const f = fiber(u, v);
      const a = 0.97 + (f - 0.5) * 0.05 - bar * 0.35;
      return { h: bar * 0.8 + f * 0.05, a, tint: [1, 1 - bar * 0.18, 1 - bar * 0.38] };
    };
  },
};

/** Woven cloth with soft folds, for noren, banners and awnings. */
const cloth: Surface = {
  size: [0.3, 0.3],
  px: [128, 128],
  relief: 0.9,
  painter() {
    const slub = noise(32, 32, 121);
    return (x, y, u, v) => {
      const warp = 0.5 + 0.5 * Math.sin((x / 2) * Math.PI);
      const weft = 0.5 + 0.5 * Math.sin((y / 2) * Math.PI);
      const over = (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? warp : weft;
      const fold = 0.5 + 0.5 * Math.sin(u * Math.PI * 2);
      const s = slub(u, v);
      return { h: over * 0.25 + fold * 0.6, a: 0.9 + over * 0.06 + fold * 0.05 + (s - 0.5) * 0.06 };
    };
  },
};

// ------------------------------------------------------------------ water

/** Ripples: soft swells crossed by finer wavelets. */
const ripples: Surface = {
  size: [2.4, 2.4],
  px: [256, 256],
  relief: 1.1,
  painter() {
    const swell = fbm(4, 4, 201, 3);
    const fine = fbm(12, 12, 202, 3);
    return (_x, _y, u, v) => {
      const a = swell(u, v);
      const b = 1 - Math.abs(fine(u, v) - 0.5) * 2; // ridged: sharp crests
      const h = a * 0.6 + b * b * 0.4;
      return { h, a: 0.78 + h * 0.3 }; // troughs a little deeper in colour
    };
  },
};

/** Foam: clusters of bubbles, thick at the bank and fraying out into the water. */
const foam: Surface = {
  size: [2.4, 1],
  px: [256, 64],
  relief: 0,
  painter() {
    const clumps = fbm(6, 2, 211, 3);
    const bubbles = noise(96, 24, 212);
    return (_x, _y, u, v) => {
      const edge = smooth(0.25, 0.95, v); // v: 0 in the water, 1 at the bank
      const c = clumps(u, v);
      const b = bubbles(u, v);
      const a = edge * smooth(0.35, 0.65, c * 0.7 + edge * 0.35) * (0.65 + 0.35 * b);
      return { h: 0, a: Math.min(1, a * 1.15) };
    };
  },
};

/** The waterfall: white streaks of falling water. */
const falling: Surface = {
  size: [0.6, 2.4],
  px: [64, 256],
  relief: 0,
  painter() {
    const streaks = noise(24, 3, 221);
    const fleck = noise(48, 24, 222);
    return (_x, _y, u, v) => {
      const s = streaks(u, v);
      return { h: 0, a: 0.72 + s * 0.22 + (fleck(u, v) > 0.8 ? 0.06 : 0) };
    };
  },
};

/** A fall's sheet of water: streaks running down it, bunched into ropes, flecked with white. */
const sheet: Surface = {
  size: [0.8, 3.2],
  px: [64, 256],
  relief: 0,
  painter() {
    const lanes = noise(24, 3, 231);
    const ropes = noise(9, 2, 232);
    const fleck = noise(40, 48, 233);
    return (_x, _y, u, v) => {
      const a = smooth(0.25, 0.85, lanes(u, v) * 0.55 + ropes(u, v) * 0.45) * 0.8 + smooth(0.62, 0.9, fleck(u, v)) * 0.35;
      return { h: 0, a: Math.min(1, a) };
    };
  },
};

// ------------------------------------------------------------------ painting

/** A painted surface: RGBA pixels, row by row. */
export type Pixels = { w: number; h: number; map: Uint8Array<ArrayBuffer>; normal: Uint8Array<ArrayBuffer>; rough?: Uint8Array<ArrayBuffer>; mean: number };

/** How many rows of pixels are painted in one step. */
const ROWS = 32;

/** Paints a surface, a few rows in each step. */
export function* painting(s: Surface): Generator<void, Pixels> {
  const [W, H] = s.px;
  const paint = s.painter();
  const height = new Float32Array(W * H);
  const shade = new Uint8Array(W * H * 4);
  const sheen = new Uint8Array(W * H * 4);
  let hasSheen = false;
  let sum = 0;
  for (let y = 0; y < H; y++) {
    if (y && y % ROWS === 0) yield;
    for (let x = 0; x < W; x++) {
      // pixel centres, so the copies meet without a seam
      const p = paint(x, y, (x + 0.5) / W, (y + 0.5) / H);
      const i = y * W + x;
      height[i] = p.h;
      const a = Math.min(1, Math.max(0, p.a));
      const [tr, tg, tb] = p.tint ?? [1, 1, 1];
      shade[i * 4] = Math.round(a * tr * 255);
      shade[i * 4 + 1] = Math.round(a * tg * 255);
      shade[i * 4 + 2] = Math.round(a * tb * 255);
      shade[i * 4 + 3] = 255;
      sum += a * (0.3 * tr + 0.59 * tg + 0.11 * tb);
      if (p.r !== undefined) hasSheen = true;
      const r = Math.round(Math.min(1, Math.max(0.05, p.r ?? 1)) * 255);
      sheen[i * 4] = sheen[i * 4 + 1] = sheen[i * 4 + 2] = r;
      sheen[i * 4 + 3] = 255;
    }
  }
  // the relief as a normal map: rows run with v, so v grows with y
  const normal = new Uint8Array(W * H * 4);
  const k = s.relief * Math.max(W / s.size[0], H / s.size[1]) * 0.01;
  for (let y = 0; y < H; y++) {
    if (y % ROWS === 0) yield;
    for (let x = 0; x < W; x++) {
      const at = (xx: number, yy: number) => height[((yy + H) % H) * W + ((xx + W) % W)];
      const dx = (at(x + 1, y) - at(x - 1, y)) * 0.5 * k;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 0.5 * k;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * W + x) * 4;
      normal[i] = Math.round((-dx / len * 0.5 + 0.5) * 255);
      normal[i + 1] = Math.round((-dy / len * 0.5 + 0.5) * 255);
      normal[i + 2] = Math.round((1 / len * 0.5 + 0.5) * 255);
      normal[i + 3] = 255;
    }
  }
  return { w: W, h: H, map: shade, normal, rough: hasSheen ? sheen : undefined, mean: sum / (W * H) };
}

// ------------------------------------------------------------------ which material gets which

/** Straw shares thatch's picture at a smaller size. */
const straw: Surface = { ...thatch, size: [0.3, 0.3] };

/** Every surface by name: what the page asks the worker for. */
export const SURFACES = {
  kawara, noshi, thatch, straw, planks, grain, bark, lacquer, bamboo, plaster, rock, mossRock, granite, shoji, cloth,
  ripples, foam, falling, sheet,
};
export type SurfaceName = keyof typeof SURFACES;

export const BY_MATERIAL: Record<string, Surface> = {
  tile: kawara,
  roof_slate: kawara,
  roof_red: kawara,
  tile_ridge: noshi,
  thatch,
  thatch_dark: thatch,
  reed_thatch: thatch,
  straw,
  wood: planks,
  timber: planks,
  board_fence: planks,
  wood_dark: grain,
  lattice: grain,
  kanban: grain,
  cedar_bark: bark,
  torii: lacquer,
  bamboo,
  plaster,
  wall: plaster,
  stone: rock,
  stone_dark: rock,
  kappa_stone: rock,
  rock_mountain: rock,
  moss_stone: mossRock,
  slab: granite,
  slab_dark: granite,
  step_stone: granite,
  shoji,
  ...Object.fromEntries(
    [
      "indigo",
      "nobori_white",
      "nobori_red",
      "nobori_indigo",
      "awning_red",
      "awning_blue",
      "awning_green",
      "cloth",
      "cloth_ochre",
      "cloth_green",
      "kohaku_red",
      "felt",
    ].map((m) => [m, cloth]),
  ),
};

/** The water's, which nature.ts lays on (it is more than a picture). */
const BY_WATER: Record<string, Surface> = { water: ripples, shore_foam: foam, cascade: sheet, falls: falling };

/** The surface of a material of the world, by its name, if it has one. */
export const surfaceOf = (material: string): Surface | undefined => BY_MATERIAL[material] ?? BY_WATER[material];
