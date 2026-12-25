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

/** The level of the river and the pools (WATER_LEVEL in tools/world/build.py). */
const WATER_LEVEL = -0.3;
/** How far beside itself, at most, a ripple looks in the mirror's picture (of its size). */
const WOBBLE = 0.05;
/** Water over the shallows (mostly see-through, over the sandy bed) and where it is deep. */
const SHALLOW = "#6a9f8e";
const DEEP = "#1f5a6a";
const SWAY_GRASS = 0.06;
/** Grass farther than GRASS_TONE_FROM metres from the eye is darkened, down to GRASS_FAR_TONE of its colour by
 * GRASS_TONE_TO (see addWind): close up, on the journey, it is as bright as ever. */
const GRASS_TONE_FROM = 15;
const GRASS_TONE_TO = 35;
const GRASS_FAR_TONE = 0.6;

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
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <normal_fragment_begin>",
          `#include <normal_fragment_begin>
        normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        nonPerturbedNormal = normal;`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        // far off (the map's view) a blade is a pixel wide or less, and bright blades on the darker ground
        // sparkle as they sway or the view moves: there they are toned down towards the ground
        diffuseColor.rgb *= mix(1.0, ${GRASS_FAR_TONE.toFixed(2)}, smoothstep(${GRASS_TONE_FROM.toFixed(1)}, ${GRASS_TONE_TO.toFixed(1)}, length(vViewPosition)));`,
        );
    }
  };
  m.customProgramCacheKey = () => `wind-${sway}-${grass}`;
  if (grass) m.side = THREE.DoubleSide;
  m.needsUpdate = true;
}

export function createNature(anisotropy: number, wind = 1) {
  const time = { value: 0 };
  let flowing: { tex: THREE.Texture; du: number; dv: number; owner: THREE.Material }[] = [];
  let foams: THREE.MeshStandardMaterial[] = [];
  const done = new WeakSet<THREE.Material>(); // materials already made living
  // the model's water → ours: with its depth in its colours, or without (shaded as deep)
  const waters = new WeakMap<THREE.Material, { depth?: THREE.MeshPhysicalMaterial; deep?: THREE.MeshPhysicalMaterial }>();

  // The world mirrored in the water: the scene drawn again from below the water's plane, into a smaller picture
  // that the water looks up (see mirror()).
  const mirrorCam = new THREE.PerspectiveCamera();
  let mirrorTarget: THREE.WebGLRenderTarget | null = null;
  const mirrorU = {
    uMirror: { value: null as THREE.Texture | null },
    uMirrorMatrix: { value: new THREE.Matrix4() },
    uMirrorOn: { value: 0 },
    uLevel: { value: WATER_LEVEL },
  };
  let ours: THREE.MeshPhysicalMaterial[] = []; // the water materials made here (hidden while the mirror draws)

  /** `deep` water has no depth of its own in its colours (a well, the kit's): it is shaded as deep. */
  function makeWater(from: THREE.Material, deep: boolean) {
    const r = bake(ripples);
    const a = copy(r.normal, ripples.size, anisotropy);
    const b = copy(r.normal, [1.3, 1.3], anisotropy);
    const tone = copy(r.map, ripples.size, anisotropy);
    b.rotation = 0.9;
    const water = new THREE.MeshPhysicalMaterial({
      name: "water",
      color: new THREE.Color("#ffffff"), // the colour comes from the depth, below
      roughness: 0.08,
      map: tone,
      metalness: 0,
      normalMap: a,
      normalScale: new THREE.Vector2(1.0, 1.0),
      clearcoat: 0.6,
      clearcoatRoughness: 0.05,
      clearcoatNormalMap: b,
      clearcoatNormalScale: new THREE.Vector2(0.6, 0.6),
      envMapIntensity: 0.7,
      transparent: true, // the bed shows through the shallows
      vertexColors: !deep,
    });
    water.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, mirrorU, {
        uShallow: { value: new THREE.Color(SHALLOW) },
        uDeep: { value: new THREE.Color(DEEP) },
      });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform mat4 uMirrorMatrix;\nvarying vec4 vMirror;\nvarying float vLevel;")
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          {
            #if defined( USE_BATCHING )
              mat4 toWorld = modelMatrix * batchingMatrix;
            #elif defined( USE_INSTANCING )
              mat4 toWorld = modelMatrix * instanceMatrix;
            #else
              mat4 toWorld = modelMatrix;
            #endif
            vec4 wp = toWorld * vec4(transformed, 1.0);
            vMirror = uMirrorMatrix * wp;
            vLevel = wp.y;
          }`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform sampler2D uMirror;
          uniform float uMirrorOn;
          uniform float uLevel;
          uniform vec3 uShallow;
          uniform vec3 uDeep;
          varying vec4 vMirror;
          varying float vLevel;`,
        )
        .replace(
          "#include <color_fragment>",
          `// the depth over the bed, in the colours as 0 (at the bank) to 1 (half a metre or more)
          #ifdef USE_COLOR
            float deep = smoothstep(0.0, 1.0, clamp(vColor.r, 0.0, 1.0));
          #else
            float deep = 1.0;
          #endif
          diffuseColor.rgb *= mix(uShallow, uDeep, deep);
          diffuseColor.a = mix(0.36, 0.94, deep);`,
        )
        .replace(
          "#include <opaque_fragment>",
          `{
            // more of the sky and the banks the lower you look across the water, more of the bed straight down
            float facing = saturate(dot(normal, normalize(vViewPosition)));
            float fresnel = pow(1.0 - facing, 3.0);
            float onPlane = 1.0 - smoothstep(0.03, 0.12, abs(vLevel - uLevel)); // pools higher up have no mirror
            float k = uMirrorOn * onPlane * (0.3 + 0.6 * fresnel);
            if (k > 0.0) {
              // the ripples break the reflection up; more than this and neighbouring pixels see far-apart parts of
              // the mirror, so the reflection turns to grain that flickers as the ripples move
              vec2 wobble = (normal - nonPerturbedNormal).xy * ${WOBBLE};
              vec3 seen = texture2DProj(uMirror, vec4(vMirror.xy + wobble * vMirror.w, vMirror.zw)).rgb;
              outgoingLight = mix(outgoingLight, seen * 0.92, k);
            }
            diffuseColor.a = mix(diffuseColor.a, 1.0, max(k, fresnel * 0.6));
          }
          #include <opaque_fragment>`,
        );
    };
    water.customProgramCacheKey = () => `water-${deep}`;
    flowing.push(
      { tex: a, du: 0.018, dv: 0.011, owner: from },
      { tex: tone, du: 0.018, dv: 0.011, owner: from },
      { tex: b, du: -0.026, dv: 0.017, owner: from },
    );
    const made = waters.get(from) ?? {};
    made[deep ? "deep" : "depth"] = water;
    waters.set(from, made);
    ours.push(water);
    return water;
  }

  const eye = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const up = new THREE.Vector3();
  const plane = new THREE.Plane();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();
  const px = new THREE.Vector2();

  const part = new THREE.Vector4();
  const corner = new THREE.Vector4();
  /** The part of the mirror's picture (x, y, width, height in pixels) where `water` lies, with room for the ripples,
   * which look a little beside themselves; all of it when that cannot be told. */
  function partOf(water: readonly THREE.Box3[] | null, w: number, h: number) {
    part.set(0, 0, w, h);
    if (!water) return part;
    let [x0, y0, x1, y1] = [1, 1, 0, 0];
    for (const b of water)
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z, 1).applyMatrix4(mirrorU.uMirrorMatrix.value);
        if (corner.w < 0.1) return part; // (behind the camera)
        const [x, y] = [corner.x / corner.w, corner.y / corner.w];
        [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      }
    const from = (v: number, n: number) => THREE.MathUtils.clamp(Math.floor((v - WOBBLE) * n) - 1, 0, n - 1);
    const to = (v: number, n: number) => THREE.MathUtils.clamp(Math.ceil((v + WOBBLE) * n) + 1, 1, n);
    const [x, y] = [from(x0, w), from(y0, h)];
    return part.set(x, y, Math.max(1, to(x1, w) - x), Math.max(1, to(y1, h) - y));
  }

  /**
   * Draws the world as the water mirrors it, before the frame (`scale` of the frame's size; 0 for none). The
   * camera is mirrored in the water's plane and the near plane tilted onto it (Lengyel's oblique clipping, as
   * three's Reflector does), so nothing under the water is in the reflection. All the big water lies on that
   * one plane; pools higher up show only the sky.
   */
  function mirror(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, scale: number, water: readonly THREE.Box3[] | null) {
    mirrorU.uMirrorOn.value = 0;
    if (scale <= 0 || !ours.length) return;
    renderer.getDrawingBufferSize(px);
    const w = Math.max(1, Math.round(px.x * scale));
    const h = Math.max(1, Math.round(px.y * scale));
    // multisampled like the frame: without it the reflected edges come out jagged and shimmer as the view moves
    if (!mirrorTarget) mirrorTarget = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    else if (mirrorTarget.width !== w || mirrorTarget.height !== h) mirrorTarget.setSize(w, h);

    camera.updateMatrixWorld();
    eye.setFromMatrixPosition(camera.matrixWorld);
    if (eye.y <= WATER_LEVEL) return;
    ahead.set(0, 0, -1).transformDirection(camera.matrixWorld).add(eye);
    up.set(0, 1, 0).transformDirection(camera.matrixWorld);
    mirrorCam.position.set(eye.x, 2 * WATER_LEVEL - eye.y, eye.z);
    mirrorCam.up.set(up.x, -up.y, up.z);
    mirrorCam.lookAt(ahead.x, 2 * WATER_LEVEL - ahead.y, ahead.z);
    mirrorCam.far = camera.far;
    mirrorCam.updateMatrixWorld();
    const pm = mirrorCam.projectionMatrix;
    pm.copy(camera.projectionMatrix);
    pm.elements[8] *= -1; // the picture is mirrored left to right
    pm.elements[12] *= -1;
    mirrorU.uMirrorMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(pm)
      .multiply(mirrorCam.matrixWorldInverse);
    plane.normal.set(0, 1, 0);
    plane.constant = -WATER_LEVEL;
    plane.applyMatrix4(mirrorCam.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = pm.elements;
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x;
    e[6] = clip.y;
    e[10] = clip.z + 1;
    e[14] = clip.w;

    // Only the part of the picture that the water can look up is drawn (whole pixels of it), or everything beside
    // the water would be drawn for nothing: the hills and the clouds at the edge of the world, the smoke of the roofs.
    const part = partOf(water, w, h);
    mirrorCam.userData.tall = e[5]; // (what is sized in pixels by the projection goes by the whole picture's)
    const [sx, sy] = [w / part.z, h / part.w];
    const [tx, ty] = [sx - 1 - (2 * part.x) / part.z, sy - 1 - (2 * part.y) / part.w];
    for (let c = 0; c < 16; c += 4) {
      e[c] = sx * e[c] + tx * e[c + 3];
      e[c + 1] = sy * e[c + 1] + ty * e[c + 3];
    }
    mirrorCam.projectionMatrixInverse.copy(pm).invert();
    mirrorTarget.viewport.copy(part);

    for (const m of ours) m.visible = false;
    for (const m of foams) m.visible = false;
    const before = renderer.getRenderTarget();
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; // the sun's shadows are already drawn for this frame
    renderer.setRenderTarget(mirrorTarget);
    renderer.clear();
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(before);
    renderer.shadowMap.autoUpdate = shadows;
    for (const m of ours) m.visible = true;
    for (const m of foams) m.visible = true;
    mirrorU.uMirror.value = mirrorTarget.texture;
    mirrorU.uMirrorOn.value = 1;
  }

  /**
   * A fall's sheet and its spray (falls_sheet in tools/world/build.py): its colours hold how much water there is
   * (r), how white it has churned (g) and whether it is spray (b). Two layers of streaks run down it at
   * different speeds; where the water thins they part into strands, and the churned water glows white even in
   * the shade of the rocks.
   */
  function makeCascade(m: THREE.MeshStandardMaterial) {
    const t = bake(sheet);
    const fast = copy(t.map, sheet.size, anisotropy);
    const slow = copy(t.map, [1.3, 4.6], anisotropy);
    Object.assign(m, {
      color: new THREE.Color("#ffffff"),
      map: fast,
      alphaMap: slow,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      roughness: 0.3,
      metalness: 0,
      emissive: new THREE.Color("#ffffff"),
      vertexColors: true,
    });
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <map_fragment>", "")
        .replace("#include <alphamap_fragment>", "")
        .replace(
          "#include <color_fragment>",
          `float body = vColor.r;
          float churn = vColor.g;
          float spray = vColor.b;
          float s1 = texture2D(map, vMapUv).r;
          float s2 = texture2D(alphaMap, vAlphaMapUv).r;
          float streak = mix(s1 * 0.6 + s2 * 0.4, s2, spray);
          diffuseColor.rgb = mix(vec3(0.6, 0.79, 0.86), vec3(1.0), clamp(churn * 0.75 + (streak - 0.5) * 0.9, 0.0, 1.0));
          float cover = smoothstep(0.15, 0.75, streak + body * 0.55 - 0.35);
          diffuseColor.a = mix(body * mix(0.5, 1.0, cover) * mix(0.65, 1.0, churn),
                               body * smoothstep(0.2, 0.9, streak) * 0.5, spray);`,
        )
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= diffuseColor.rgb * (0.12 + 0.3 * churn);");
    };
    m.customProgramCacheKey = () => "cascade";
    m.needsUpdate = true;
    flowing.push({ tex: fast, du: 0, dv: -1.2, owner: m }, { tex: slow, du: 0, dv: -0.6, owner: m });
  }

  /** Gives a drawn mesh of the world its living material, if it has one (the material once, however many
   * meshes share it). True for see-through foam, which stays out of the ambient occlusion. */
  function dress(mesh: THREE.Mesh): boolean {
    const m = mesh.material as THREE.MeshStandardMaterial;
    const name = m.name;
    const first = !done.has(m);
    done.add(m);
    if (GRASS.has(name)) {
      if (first) addWind(m, time, SWAY_GRASS * wind, true);
      mesh.castShadow = false; // thousands of thin blades would only streak the ground with hatching
    } else if (FOLIAGE.has(name)) {
      if (first) addWind(m, time, (SWAY[name] ?? SWAY_FOLIAGE) * wind, false);
    } else if (name === "water") {
      const deep = !mesh.geometry.getAttribute("color");
      mesh.material = waters.get(m)?.[deep ? "deep" : "depth"] ?? makeWater(m, deep);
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
    } else if (name === "cascade") {
      if (first) makeCascade(m);
      mesh.castShadow = false;
      mesh.renderOrder = 2; // over the pool and its foam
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
    const made = waters.get(m);
    for (const w of [made?.depth, made?.deep]) {
      if (!w) continue;
      w.dispose();
      ours = ours.filter((o) => o !== w);
    }
    waters.delete(m);
  }

  function dispose() {
    mirrorTarget?.dispose();
  }

  return { dress, update, retire, mirror, dispose };
}
