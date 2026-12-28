import * as THREE from "three";

/** Where the kappa stands on the map (the middle of it), and how much the mist thins out in front of it (0 to 1). */
export const clearing = { at: { value: new THREE.Vector3() }, on: { value: 0 } };
/** How high the kappa's middle is over its feet, in metres, while things in front of it open; 0 while they stay whole. */
export const opening = { value: 0 };

/** How far round the kappa's middle a gate or a roof in front of it opens (metres), and how much of that is a soft rim. */
const OPEN = 1.8;
const RIM = 0.4;
/** What lies underfoot never opens. Everything else (gates, roofs, trees, stalls, lanterns, railings) may. */
const UNDERFOOT = /^(ground|soil|grass.*|paddy|water|puddle|.*_water|onsen_.*|pool_.*|swell|shore_foam|cascade|falls|step_stone|slab.*)$/;

const opened = new WeakSet<THREE.Material>();

/**
 * Walking under a gate or behind a roof, the kappa would be lost from sight. What stands between it and the camera
 * opens in a round window over it, while the thing itself, its shadow and its reflection stay whole. The road stays
 * too, whatever it is made of: a bridge's deck may rise towards the camera, so more is kept the nearer it is to it.
 *
 * `front` is how far before the kappa's middle a thing must be to open (metres).
 */
export function openOver<M extends THREE.Material>(m: M, front = 0): M {
  if (opened.has(m) || UNDERFOOT.test(m.name)) return m;
  opened.add(m);
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    shader.uniforms.uOpenAt = clearing.at;
    shader.uniforms.uOpenOn = opening;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vOpen;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvOpen = mvPosition.xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec3 uOpenAt; uniform float uOpenOn; varying vec3 vOpen;\nvoid main() {")
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        if (uOpenOn > 0.0) {
          vec3 mid = (viewMatrix * vec4(uOpenAt, 1.0)).xyz;
          // how far from the kappa's middle this is on the screen, in metres where the kappa stands
          float d = distance(vOpen.xy * (mid.z / vOpen.z), mid.xy);
          if (d < ${OPEN.toFixed(2)} && vOpen.z > mid.z + ${front.toFixed(2)}) {
            vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
            vec3 to = vOpen - mid;
            float above = dot(to, up);
            float away = length(to - up * above);
            // the soft rim is a fine grain of dots: these things stay opaque, and need no sorting
            float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            if (above > 0.2 - uOpenOn + 0.35 * away && grain > smoothstep(${(OPEN - RIM).toFixed(2)}, ${OPEN.toFixed(2)}, d)) discard;
          }
        }`,
      );
  };
  m.customProgramCacheKey = () => `open-${front} ${key}`;
  m.needsUpdate = true;
  return m;
}

/**
 * Mist drifts in big flat puffs, and one that cuts through the kappa hides its face but for the beak. These thin out
 * softly over the kappa, and only in front of it, so that its face is always plain to see and the town keeps its air.
 */
/**
 * Clouds drifting through a town are drawn after the rest, over the depth the contact shadows have drawn (look.ts
 * SoftAir), and fade where they meet the ground or a mountain instead of being cut along it in a straight line, and as
 * the camera comes up close to them. `on` is 1 only while they are drawn so; elsewhere (medium and low quality, a
 * reflection) `overLand` tells them how high the land lies.
 */
export const softAir = {
  on: { value: 0 },
  depth: { value: null as THREE.Texture | null },
  res: { value: new THREE.Vector2(1, 1) },
  near: { value: 0.3 },
  far: { value: 1400 },
};
/**
 * How high the land lies, seen from above (land.ts), over `reach` metres to each side of the town's middle: 0 to 1 from
 * `span`'s first height over its second.
 */
export const overLand = {
  on: { value: 0 },
  heights: { value: null as THREE.Texture | null },
  reach: { value: new THREE.Vector2(1, 1) },
  span: { value: new THREE.Vector2(0, 1) },
};
/** How high over the land (metres) a cloud is whole again. */
const OVER_LAND = 5;
/** How deep (metres) a cloud fades out where it reaches into what stands behind it, and how near the camera it thins. */
const SOFT_DEPTH = 6;
const SOFT_NEAR: [number, number] = [2, 9];
/** How much of a cloud is left right in front of the camera: a veil passed through, not a wall. */
const SOFT_CLOSE = 0.4;
/** …and how it goes before the camera passes through it (metres): to nothing, not all at once. */
const SOFT_GONE: [number, number] = [0.4, 4];

export function keepClear(m: THREE.SpriteMaterial, soft = false) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uClearAt = clearing.at;
    shader.uniforms.uClearOn = clearing.on;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uClearAt; varying vec3 vPuff; varying vec3 vClear;${soft ? " varying vec3 vAir;" : ""}`)
      .replace("#include <logdepthbuf_vertex>", `#include <logdepthbuf_vertex>\nvPuff = mvPosition.xyz; vClear = (viewMatrix * vec4(uClearAt, 1.0)).xyz;${soft ? " vAir = (mvPosition.xyz - viewMatrix[3].xyz) * mat3(viewMatrix);" : ""}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uClearOn; varying vec3 vPuff; varying vec3 vClear;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        {
          // how far from the kappa's middle this is on the screen, in metres where the kappa stands
          float d = distance(vPuff.xy * (vClear.z / vPuff.z), vClear.xy);
          float front = smoothstep(-2.5, -0.5, vPuff.z - vClear.z);
          diffuseColor.a *= 1.0 - 0.85 * uClearOn * front * (1.0 - smoothstep(1.1, 3.2, d));
        }${
          soft
            ? `
        if (uSoftOn > 0.5) {
          float sceneD = texture2D(uSoftDepth, gl_FragCoord.xy * uSoftRes).x;
          // (the view's distance to what is drawn there: the depth is the camera's own, not linear)
          float sceneZ = (uSoftNear * uSoftFar) / ((uSoftFar - uSoftNear) * sceneD - uSoftFar);
          diffuseColor.a *= smoothstep(0.0, ${SOFT_DEPTH.toFixed(1)}, vPuff.z - sceneZ);
        } else if (uLandOn > 0.5) {
          // (from above, north is up: the picture's top is where z is least)
          float land = uLandSpan.x + uLandSpan.y * texture2D(uLand, 0.5 + 0.5 * vec2(vAir.x, -vAir.z) / uLandReach).x;
          diffuseColor.a *= smoothstep(0.0, ${OVER_LAND.toFixed(1)}, vAir.y - land);
        }
        if (uSoftOn > 0.5 || uLandOn > 0.5) {
          diffuseColor.a *= mix(${SOFT_CLOSE.toFixed(2)}, 1.0, smoothstep(${SOFT_NEAR[0].toFixed(1)}, ${SOFT_NEAR[1].toFixed(1)}, -vPuff.z))
            * smoothstep(${SOFT_GONE[0].toFixed(1)}, ${SOFT_GONE[1].toFixed(1)}, -vPuff.z);
        }`
            : ""
        }`,
      );
    if (soft) {
      Object.assign(shader.uniforms, { uSoftOn: softAir.on, uSoftDepth: softAir.depth, uSoftRes: softAir.res, uSoftNear: softAir.near, uSoftFar: softAir.far });
      Object.assign(shader.uniforms, { uLandOn: overLand.on, uLand: overLand.heights, uLandReach: overLand.reach, uLandSpan: overLand.span });
      shader.fragmentShader = shader.fragmentShader.replace(
        "uniform float uClearOn;",
        "uniform float uClearOn; uniform float uSoftOn; uniform sampler2D uSoftDepth; uniform vec2 uSoftRes; uniform float uSoftNear; uniform float uSoftFar; uniform float uLandOn; uniform sampler2D uLand; uniform vec2 uLandReach; uniform vec2 uLandSpan; varying vec3 vAir;",
      );
    }
  };
  m.customProgramCacheKey = () => (soft ? "keep-clear-soft" : "keep-clear");
  return m;
}
