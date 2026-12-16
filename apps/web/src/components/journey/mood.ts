import * as THREE from "three";

/**
 * Each area of a region has its own air: the colour of the sky and haze, the sun and the light from the sky,
 * exposure and colour grade, and how much lights glow. The map and the journey blend the areas' moods by where
 * you are, so walking from the market into the shrine's woods dims and cools the light, and the festival glows
 * at dusk. Moods come from the region file (tools/world/<region>.json, `zones[].mood`).
 */
export type Mood = {
  sky: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  sun: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  exposure: number;
  tint: [number, number, number];
  saturation: number;
  bloom: number;
  /** 0 by day, 1 at night (stars and moon in the sky). */
  night?: number;
};

export type Zone = {
  id: string;
  at: [number, number];
  r: number;
  mood?: Mood | null;
  effect?: string | null;
  effectAt?: [number, number];
  effectR?: number;
  /** Where hot water steams in this area: [x, z, y, size?] each (see steamColumns in effects.ts). */
  steam?: number[][];
};

/** Between the areas: a clear spring day. */
export const BASE_MOOD: Mood = {
  sky: "#e6f0ea",
  fog: "#e6f0ea",
  fogNear: 45,
  fogFar: 140,
  sun: "#ffe9cc",
  sunIntensity: 2.4,
  hemiSky: "#fff6e8",
  hemiGround: "#8fb37c",
  hemiIntensity: 1.0,
  exposure: 1.02,
  tint: [1.03, 1.0, 0.95],
  saturation: 1.12,
  bloom: 0.22,
};

/** The live, blended mood, as three.js values, updated in place. */
export type Air = {
  sky: THREE.Color;
  fog: THREE.Color;
  fogNear: number;
  fogFar: number;
  sun: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  exposure: number;
  tint: THREE.Vector3;
  saturation: number;
  bloom: number;
  night: number;
};

export function newAir(m: Mood = BASE_MOOD): Air {
  return {
    sky: new THREE.Color(m.sky),
    fog: new THREE.Color(m.fog),
    fogNear: m.fogNear,
    fogFar: m.fogFar,
    sun: new THREE.Color(m.sun),
    sunIntensity: m.sunIntensity,
    hemiSky: new THREE.Color(m.hemiSky),
    hemiGround: new THREE.Color(m.hemiGround),
    hemiIntensity: m.hemiIntensity,
    exposure: m.exposure,
    tint: new THREE.Vector3(...m.tint),
    saturation: m.saturation,
    bloom: m.bloom,
    night: m.night ?? 0,
  };
}

/** The mood at a map point: each area weighs in near its centre, the base (the town's own air, or a clear
 * spring day) fills the rest. */
export function moodAt(zones: Zone[], x: number, z: number, out: Air, baseMood: Mood = BASE_MOOD) {
  const parts: [Mood, number][] = [];
  let total = 0;
  for (const zone of zones) {
    if (!zone.mood) continue;
    const d = Math.hypot(x - zone.at[0], z - zone.at[1]);
    const w = THREE.MathUtils.smoothstep(zone.r * 1.25 - d, 0, zone.r * 0.75);
    if (w > 0) {
      parts.push([zone.mood, w]);
      total += w;
    }
  }
  const base = Math.max(0, 1 - total);
  parts.push([baseMood, base]);
  const sum = total + base;
  const target = newAir(BASE_MOOD);
  const zero = (a: Air) => {
    a.sky.setRGB(0, 0, 0);
    a.fog.setRGB(0, 0, 0);
    a.sun.setRGB(0, 0, 0);
    a.hemiSky.setRGB(0, 0, 0);
    a.hemiGround.setRGB(0, 0, 0);
    a.tint.set(0, 0, 0);
    a.fogNear = a.fogFar = a.sunIntensity = a.hemiIntensity = a.exposure = a.saturation = a.bloom = a.night = 0;
  };
  zero(target);
  const c = new THREE.Color();
  for (const [m, w0] of parts) {
    const w = w0 / sum;
    target.sky.add(c.set(m.sky).multiplyScalar(w));
    target.fog.add(c.set(m.fog).multiplyScalar(w));
    target.sun.add(c.set(m.sun).multiplyScalar(w));
    target.hemiSky.add(c.set(m.hemiSky).multiplyScalar(w));
    target.hemiGround.add(c.set(m.hemiGround).multiplyScalar(w));
    target.tint.add(new THREE.Vector3(...m.tint).multiplyScalar(w));
    target.fogNear += m.fogNear * w;
    target.fogFar += m.fogFar * w;
    target.sunIntensity += m.sunIntensity * w;
    target.hemiIntensity += m.hemiIntensity * w;
    target.exposure += m.exposure * w;
    target.saturation += m.saturation * w;
    target.bloom += m.bloom * w;
    target.night += (m.night ?? 0) * w;
  }
  Object.assign(out, target);
  return out;
}

/** Moves the live air a step towards a target, so changes of mood are gradual. */
export function easeAir(live: Air, target: Air, k: number) {
  live.sky.lerp(target.sky, k);
  live.fog.lerp(target.fog, k);
  live.sun.lerp(target.sun, k);
  live.hemiSky.lerp(target.hemiSky, k);
  live.hemiGround.lerp(target.hemiGround, k);
  live.tint.lerp(target.tint, k);
  live.fogNear += (target.fogNear - live.fogNear) * k;
  live.fogFar += (target.fogFar - live.fogFar) * k;
  live.sunIntensity += (target.sunIntensity - live.sunIntensity) * k;
  live.hemiIntensity += (target.hemiIntensity - live.hemiIntensity) * k;
  live.exposure += (target.exposure - live.exposure) * k;
  live.saturation += (target.saturation - live.saturation) * k;
  live.bloom += (target.bloom - live.bloom) * k;
  live.night += (target.night - live.night) * k;
}

/** A fine, tileable speckle to lay over the ground (its colour stays the vertex colours'). */
export function groundDetail() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const img = g.createImageData(size, size);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const base = new Float32Array(size * size).map(() => rand());
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // a little blurred noise: soft speckles, as of soil, grit and short grass
      let v = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) v += base[((y + dy + size) % size) * size + ((x + dx + size) % size)];
      v = v / 9;
      const shade = 0.84 + v * 0.2 + (base[y * size + x] > 0.97 ? -0.12 : 0);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(Math.min(1, shade) * 255);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.8, 0.8);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
