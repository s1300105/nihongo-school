import * as THREE from "three";
import { keepClear } from "./clearing";
import { buildPuffs, OVER_MIST } from "./puffs";

/**
 * A town's own hour and weather, beyond its areas' moods (the region file's `atmos`): where the sun stands and
 * how soft its shadows are, the colour of the sky overhead and of what the town reflects, the land and clouds
 * round it (a sea of cloud below the pass), the hue of its ground, grass and leaves, how hard the wind blows,
 * how wet everything is, the grade (contrast, vignette), how thick the air is on the map, and what moves in the
 * air all over it: motes of dust in the sun, birds, kites wheeling high, swallows skimming low, cloud drifting
 * through, mist lying on the ground. Every field may be left out (the clear spring day of before).
 */
export type Atmos = {
  /** Where the sunlight comes from: a direction (x, y, z) on the map, any length (x right, y up, z to the viewer). */
  sun?: [number, number, number];
  /** How soft the shadows' edges are (3 by default; overcast towns more). */
  shadowSoft?: number;
  /** The sky overhead on the journey (its horizon is the areas' haze). */
  skyTop?: string;
  /** What shines back from water, roofs and leaves: the sky above, its horizon, the ground below. */
  env?: [string, string, string];
  /** The land round the town: the fields, the rolling hills, the woods hard by its edge, the far mountains. */
  land?: { field?: string; hills?: [string, string]; woods?: [string, string]; forest?: string; rock?: string; snow?: string };
  /** Clouds high up (how many, their colour, height, glow); `sea` lays a sea of cloud below the town in that colour. */
  clouds?: { n?: number; color?: string; y?: number; glow?: number; sea?: string };
  /** Multiplies the colours (as seen) of the ground (and its roads), the grass, and the leaves of the trees. */
  tint?: { ground?: [number, number, number]; grass?: [number, number, number]; foliage?: [number, number, number] };
  /** How hard the wind blows the grass and leaves (1 as before). */
  wind?: number;
  /** 0 to 1: ground, stone and roofs wet and shining (the rainy season). */
  wet?: number;
  /** The grade: contrast (1 as before) and the map's vignette (0.28 as before). */
  contrast?: number;
  vignette?: number;
  /** How thick the air is on the map: 0 as before, up to 1 (rain, steam); below 0 clearer still (the mountain). */
  haze?: number;
  /** What moves in the air all over the town: "motes", "birds", "kites", "swallows", "drift", "groundmist". */
  air?: string[];
  /** The motes' colour. */
  airColor?: string;
  /** How thick the ground mist lies (its opacity, 0.24 by default). */
  mist?: number;
};

const LEAVES = new Set(["leaf", "pine", "maple", "cedar", "willow", "bamboo_leaf", "reed", "foliage", "zelkova", "persimmon_leaf", "fern", "susuki_leaf", "hydrangea_leaf"]);
const GRASSES = new Set(["grass", "grass_lush", "grass_dark", "grass_gold"]);
const WETTABLE = new Set(["ground", "stone", "slab", "slab_dark", "tile", "kawara", "dike", "gravel", "rock", "mossy_rock"]);

/** Gives one of the town's materials its hue and wetness (once per material). */
export function dressForAtmos(m: THREE.MeshStandardMaterial, atmos: Atmos | null | undefined) {
  if (!atmos) return;
  const t = m.name === "ground" ? atmos.tint?.ground : GRASSES.has(m.name) ? atmos.tint?.grass : LEAVES.has(m.name) ? atmos.tint?.foliage : undefined;
  // (the factors are as seen, on the screen's colours: the material's colour is stored linear)
  if (t) m.color.multiply(new THREE.Color(t[0] ** 2.2, t[1] ** 2.2, t[2] ** 2.2));
  const wet = atmos.wet ?? 0;
  if (wet > 0 && WETTABLE.has(m.name) && "roughness" in m) {
    m.roughness = Math.max(0.12, m.roughness * (1 - 0.6 * wet));
    m.envMapIntensity = (m.envMapIntensity ?? 1) * (1 + 1.8 * wet);
  }
}

/** The sun's place relative to what it lights, at the old distance (about 40 m). */
export function sunOffset(atmos: Atmos | null | undefined) {
  const [x, y, z] = atmos?.sun ?? [-24, 26, 18];
  return new THREE.Vector3(x, y, z).normalize().multiplyScalar(39.7);
}

/** What moves in the air all over a town (see Atmos.air); `update` follows where you look. */
export function buildAir(atmos: Atmos | null | undefined, size: [number, number]) {
  const group = new THREE.Group();
  const runs: ((dt: number, at: THREE.Vector3, time: number) => void)[] = [];
  const kinds = atmos?.air ?? [];
  const [W, D] = size;
  let seed = 17;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const disc = softDisc();

  if (kinds.includes("motes")) {
    // Specks of dust and pollen in the sun, round where you look, drifting and catching the light.
    const N = 320;
    const pos = new Float32Array(N * 3);
    const phase = new Float32Array(N).map(() => rand() * 6.28);
    const seedAt = (i: number, at: THREE.Vector3) => {
      pos[i * 3] = at.x + (rand() - 0.5) * 44;
      pos[i * 3 + 1] = 0.3 + rand() * 7;
      pos[i * 3 + 2] = at.z + (rand() - 0.5) * 44;
    };
    const pts = new THREE.Points(
      new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3)),
      new THREE.PointsMaterial({ size: 0.24, map: disc, color: atmos?.airColor ?? "#ffe2a0", transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    );
    pts.frustumCulled = false;
    group.add(pts);
    let seeded = false;
    runs.push((dt, at, time) => {
      for (let i = 0; i < N; i++) {
        if (!seeded) seedAt(i, at);
        pos[i * 3] += (0.18 + Math.sin(time * 0.3 + phase[i]) * 0.25) * dt;
        pos[i * 3 + 1] += Math.sin(time * 0.6 + phase[i] * 3) * 0.12 * dt;
        pos[i * 3 + 2] += Math.cos(time * 0.4 + phase[i]) * 0.2 * dt;
        if (Math.abs(pos[i * 3] - at.x) > 22 || Math.abs(pos[i * 3 + 2] - at.z) > 22) seedAt(i, at);
      }
      seeded = true;
      pts.geometry.attributes.position.needsUpdate = true;
    });
  }

  // Birds: dark wings flapping as they go round. Flocks wheel over the town; kites circle slowly, high up;
  // swallows skim low and fast over the ground.
  const flock = (n: number, scale: number, height: [number, number], radius: [number, number], speed: number, flap: number, low: boolean) => {
    const tex = birdTexture();
    const birds: { s: THREE.Sprite; c: [number, number]; r: number; a: number; w: number; y: number; ph: number }[] = [];
    const groups = low ? n : Math.max(1, Math.round(n / 5));
    for (let g = 0; g < groups; g++) {
      const c: [number, number] = [(rand() - 0.5) * W * 0.7, (rand() - 0.5) * D * 0.7];
      const r = radius[0] + rand() * (radius[1] - radius[0]);
      const per = low ? 1 : Math.ceil(n / groups);
      for (let k = 0; k < per; k++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: "#2b2a2e", transparent: true, depthWrite: false }));
        s.scale.set(scale, scale * 0.5, 1);
        s.renderOrder = OVER_MIST;
        group.add(s);
        birds.push({ s, c, r: r + (rand() - 0.5) * 3, a: rand() * 6.28, w: speed * (0.85 + rand() * 0.3) * (rand() < 0.5 ? 1 : -1), y: height[0] + rand() * (height[1] - height[0]), ph: rand() * 6.28 });
      }
    }
    runs.push((dt, _at, time) => {
      for (const b of birds) {
        b.a += (b.w * dt) / b.r;
        const wob = low ? Math.sin(time * 1.3 + b.ph) * b.r * 0.35 : 0; // swallows weave
        b.s.position.set(b.c[0] + Math.cos(b.a) * (b.r + wob), b.y + (low ? Math.sin(time * 2.1 + b.ph) * 0.8 : Math.sin(time * 0.5 + b.ph)), b.c[1] + Math.sin(b.a) * (b.r - wob));
        const f = Math.sin(time * flap + b.ph);
        b.s.scale.y = scale * (0.25 + 0.3 * Math.abs(f));
        (b.s.material as THREE.SpriteMaterial).rotation = f * 0.15;
      }
    });
  };
  if (kinds.includes("birds")) flock(15, 0.75, [13, 20], [10, 22], 5, 9, false);
  if (kinds.includes("kites")) flock(5, 1.9, [24, 32], [10, 20], 3.2, 1.4, false);
  if (kinds.includes("swallows")) flock(9, 0.55, [1.6, 3.6], [6, 14], 9, 14, true);

  // Big soft clouds, drifting through the air above the town (on the pass).
  // They are drawn on their own (`soft`), fading where they meet the ground (look.ts SoftAir).
  const soft = new THREE.Group();
  group.add(soft);
  const drift = (n: number, w: number, h: number, y: [number, number], opacity: number, color: string, speed: number) => {
    const puffs: { s: THREE.Sprite; v: number }[] = [];
    for (let k = 0; k < n; k++) {
      const s = new THREE.Sprite(keepClear(new THREE.SpriteMaterial({ map: disc, color, transparent: true, opacity, depthWrite: false, fog: false }), true));
      const k_ = 0.7 + rand() * 0.6;
      s.scale.set(w * k_, h * k_, 1);
      s.position.set((rand() - 0.5) * (W + 40), y[0] + rand() * (y[1] - y[0]), (rand() - 0.5) * D * 0.95);
      soft.add(s);
      puffs.push({ s, v: speed * (0.7 + rand() * 0.6) });
    }
    runs.push((dt) => {
      for (const p of puffs) {
        p.s.position.x += p.v * dt;
        if (p.s.position.x > W / 2 + 20) p.s.position.x = -W / 2 - 20;
      }
    });
  };
  if (kinds.includes("drift")) drift(34, 26, 11, [12, 30], 0.42, "#ffffff", 1.4);
  // The same, lying low as mist.
  if (kinds.includes("groundmist")) {
    const lying = Array.from({ length: 40 }, () => {
      const k = 0.7 + rand() * 0.6;
      return { size: [20 * k, 7 * k] as [number, number], x: (rand() - 0.5) * (W + 40), y: 0.6 + rand() * 1.4, z: (rand() - 0.5) * D * 0.95, v: 0.35 * (0.7 + rand() * 0.6) };
    });
    const puffs = buildPuffs(disc, "#f3f8f6", atmos?.mist ?? 0.24, lying.map((p) => p.size));
    group.add(puffs.mesh);
    runs.push((dt) =>
      lying.forEach((p, i) => {
        p.x += p.v * dt;
        if (p.x > W / 2 + 20) p.x = -W / 2 - 20;
        puffs.put(i, p.x, p.y, p.z);
      }),
    );
  }

  return {
    group,
    /** The clouds, drawn after the rest where they can fade into the ground (empty when the town has none). */
    soft,
    update(dt: number, at: THREE.Vector3, time: number) {
      for (const run of runs) run(dt, at, time);
    },
  };
}

function softDisc() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** A bird seen from below or above: two swept wings. */
function birdTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 32;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.moveTo(2, 8);
  g.quadraticCurveTo(18, 6, 32, 20);
  g.quadraticCurveTo(46, 6, 62, 8);
  g.quadraticCurveTo(46, 12, 32, 26);
  g.quadraticCurveTo(18, 12, 2, 8);
  g.fill();
  return new THREE.CanvasTexture(c);
}
