import * as THREE from "three";
import { bake, fbm, noise, smooth, type Surface, UV_SPAN } from "./surfaces";

/**
 * The living parts of the world: foliage and grass stirring in the wind, water with ripples and the sky in
 * it, foam where it meets the bank, and the waterfall running.
 *
 * Foliage and grass come from the model with their light and shade in the vertex colours, and in their
 * texture coordinates what the wind needs: u a phase for the plant, v how far it sways (0 at the ground).
 * Grass blades are lit as if they faced straight up, on both sides, so they take the light like the ground.
 */

const GRASS = new Set(["grass", "grass_lush", "grass_dark", "grass_gold"]);
const FOLIAGE = new Set(["cherry", "cherry_deep", "leaf", "pine", "maple", "cedar", "willow", "bamboo_leaf", "reed", "foliage"]);

/** How far, in metres, a part sways at its tip. "foliage" is the kit's trees, each in one material: their wind
 * weights already carry each part's share of the most (a willow's), see one_material in tools/world/build.py. */
const SWAY: Record<string, number> = {
  willow: 0.16,
  bamboo_leaf: 0.1,
  reed: 0.07,
  cedar: 0.035,
  pine: 0.035,
  foliage: 0.16,
};
const SWAY_FOLIAGE = 0.06;
const SWAY_GRASS = 0.06;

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

function copy(t: THREE.Texture, size: [number, number], anisotropy: number) {
  const c = t.clone();
  c.repeat.set(UV_SPAN / size[0], UV_SPAN / size[1]);
  c.anisotropy = anisotropy;
  c.needsUpdate = true;
  return c;
}

/** Sways a material's vertices with the wind, by the weights in its texture coordinates. */
function addWind(m: THREE.MeshStandardMaterial, time: { value: number }, sway: number, grass: boolean) {
  m.vertexColors = true;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uSway = { value: sway };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uSway;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        {
          // in metres: the model's positions are stored compressed, and each piece's matrix (in a batch)
          // or node scales them back
          #if defined( USE_BATCHING )
            mat4 toWorld = modelMatrix * batchingMatrix;
          #elif defined( USE_INSTANCING )
            mat4 toWorld = modelMatrix * instanceMatrix;
          #else
            mat4 toWorld = modelMatrix;
          #endif
          vec3 wp = (toWorld * vec4(position, 1.0)).xyz;
          float w = uv.y;
          float ph = uv.x * 6.2831;
          float gust = 0.65 + 0.35 * sin(uTime * 0.31 + wp.x * 0.04 + wp.z * 0.03);
          float s = sin(uTime * 1.5 + wp.x * 0.3 + wp.z * 0.22 + ph) * 0.7
                  + sin(uTime * 2.7 + wp.x * 0.8 + ph * 2.0) * 0.3;
          vec3 push = vec3(1.0, 0.0, 0.5) * s * w * uSway * gust;
          transformed += inverse(mat3(toWorld)) * push;
        }`,
      );
    if (grass) {
      // both sides of a blade take the light as the ground does: its normal points straight up
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
        normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        nonPerturbedNormal = normal;`,
      );
    }
  };
  m.customProgramCacheKey = () => `wind-${sway}-${grass}`;
  if (grass) m.side = THREE.DoubleSide;
  m.needsUpdate = true;
}

export function createNature(anisotropy: number) {
  const time = { value: 0 };
  let flowing: { tex: THREE.Texture; du: number; dv: number; owner: THREE.Material }[] = [];
  let foams: THREE.MeshStandardMaterial[] = [];
  const done = new WeakSet<THREE.Material>(); // materials already made living
  const waters = new WeakMap<THREE.Material, THREE.MeshPhysicalMaterial>(); // the model's water → ours

  function makeWater(from: THREE.Material) {
    const r = bake(ripples);
    const a = copy(r.normal, ripples.size, anisotropy);
    const b = copy(r.normal, [1.3, 1.3], anisotropy);
    const tone = copy(r.map, ripples.size, anisotropy);
    b.rotation = 0.9;
    const water = new THREE.MeshPhysicalMaterial({
      name: "water",
      color: new THREE.Color("#2c7489"),
      roughness: 0.1,
      map: tone,
      metalness: 0,
      normalMap: a,
      normalScale: new THREE.Vector2(1.2, 1.2),
      clearcoat: 0.6,
      clearcoatRoughness: 0.05,
      clearcoatNormalMap: b,
      clearcoatNormalScale: new THREE.Vector2(0.6, 0.6),
      envMapIntensity: 0.7,
    });
    flowing.push(
      { tex: a, du: 0.018, dv: 0.011, owner: from },
      { tex: tone, du: 0.018, dv: 0.011, owner: from },
      { tex: b, du: -0.026, dv: 0.017, owner: from },
    );
    waters.set(from, water);
    return water;
  }

  /** Gives a drawn mesh of the world its living material, if it has one (the material once, however many
   * meshes share it). True for see-through foam, which stays out of the ambient occlusion. */
  function dress(mesh: THREE.Mesh): boolean {
    const m = mesh.material as THREE.MeshStandardMaterial;
    const name = m.name;
    const first = !done.has(m);
    done.add(m);
    if (GRASS.has(name)) {
      if (first) addWind(m, time, SWAY_GRASS, true);
      mesh.castShadow = false; // thousands of thin blades would only streak the ground with hatching
    } else if (FOLIAGE.has(name)) {
      if (first) addWind(m, time, SWAY[name] ?? SWAY_FOLIAGE, false);
    } else if (name === "water") {
      mesh.material = waters.get(m) ?? makeWater(m);
      mesh.castShadow = false;
    } else if (name === "shore_foam") {
      if (first) {
        const f = bake(foam);
        const alpha = copy(f.map, foam.size, anisotropy);
        alpha.repeat.set(UV_SPAN / foam.size[0], 1);
        alpha.wrapT = THREE.ClampToEdgeWrapping;
        Object.assign(m, {
          color: new THREE.Color("#ffffff"),
          alphaMap: alpha,
          transparent: true,
          depthWrite: false,
          roughness: 0.6,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
        m.needsUpdate = true;
        flowing.push({ tex: alpha, du: 0.01, dv: 0, owner: m });
        foams.push(m);
      }
      mesh.castShadow = false;
      mesh.renderOrder = 1;
      return true;
    } else if (name === "falls" && first) {
      const f = bake(falling);
      m.map = copy(f.map, falling.size, anisotropy);
      m.emissiveMap = m.map;
      m.needsUpdate = true;
      flowing.push({ tex: m.map, du: 0, dv: 0.9, owner: m });
    }
    return false;
  }

  function update(dt: number) {
    time.value += dt;
    for (const f of flowing) {
      f.tex.offset.x = (f.tex.offset.x + f.du * dt) % 1;
      f.tex.offset.y = (f.tex.offset.y + f.dv * dt) % 1;
    }
    const breathe = 0.7 + 0.25 * Math.sin(time.value * 0.9);
    for (const m of foams) m.opacity = breathe;
  }

  /** Forgets a material that nothing loaded uses any more, with its moving textures (and frees them). */
  function retire(m: THREE.Material) {
    for (const f of flowing) if (f.owner === m) f.tex.dispose();
    flowing = flowing.filter((f) => f.owner !== m);
    foams = foams.filter((f) => f !== m);
    waters.get(m)?.dispose();
    waters.delete(m);
  }

  return { dress, update, retire };
}
