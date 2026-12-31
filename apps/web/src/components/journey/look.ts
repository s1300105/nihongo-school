import * as THREE from "three";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Pass } from "three/addons/postprocessing/Pass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { openOver, softAir } from "./clearing";

/**
 * How the journey map is finished: soft contact shadows where things meet (ambient occlusion), a glow on
 * lanterns, the sky reflected in water and roofs, a gentle colour grade with a vignette, and on the journey a
 * shallow depth of field. On slower devices it steps down by itself (see `adapt`).
 */

/** The longest the first frame is held back for its shaders (ms). */
const WARM_FOR = 4000;

/** How strong the contact shadows are. */
const AO = 0.9;

export type Quality = "high" | "medium" | "low";

/**
 * The first frames are drawn small (this many of the picture's pixels to one of the page's) until it is known whether
 * the device can draw at all quickly: they come and go under the map's cover (./cover), and on a device that draws with its
 * processor each full one would hold up a press on "Start" for a second or more.
 */
const SKETCH = 0.5;

const Grade = {
  uniforms: {
    tDiffuse: { value: null },
    saturation: { value: 1.12 },
    tint: { value: new THREE.Vector3(1.03, 1.0, 0.95) },
    vignette: { value: 0.28 },
    contrast: { value: 1.0 },
  },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float saturation; uniform vec3 tint; uniform float vignette; uniform float contrast; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, saturation) * tint;
      c.rgb = max(vec3(0.0), (c.rgb - 0.5) * contrast + 0.5);
      float d = distance(vUv, vec2(0.5));
      c.rgb *= mix(1.0, smoothstep(0.9, 0.3, d), vignette);
      gl_FragColor = c;
    }`,
};

/** A sky-coloured environment for reflections: blue above, a warm haze at the horizon, green below. */
export function skyEnvironment(renderer: THREE.WebGLRenderer, colors?: [string, string, string]) {
  const env = new THREE.Scene();
  env.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(10, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          top: { value: new THREE.Color(colors?.[0] ?? "#8cc2ee") },
          horizon: { value: new THREE.Color(colors?.[1] ?? "#f4eee2") },
          bottom: { value: new THREE.Color(colors?.[2] ?? "#7fa868") },
        },
        vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader:
          "uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vDir; void main(){ float h = vDir.y; vec3 c = h > 0.0 ? mix(horizon, top, pow(h, 0.6)) : mix(horizon, bottom, pow(-h, 0.5)); gl_FragColor = vec4(c, 1.0); }",
      }),
    ),
  );
  const pmrem = new THREE.PMREMGenerator(renderer);
  const map = pmrem.fromScene(env, 0.02);
  pmrem.dispose();
  return map;
}

/** Hides some objects for the passes after it, and a second one shows them again as they were. */
class Hide extends Pass {
  constructor(
    private objects: THREE.Object3D[],
    private saved: Map<THREE.Object3D, boolean>,
    private hide: boolean,
  ) {
    super();
    this.needsSwap = false;
  }
  render() {
    for (const o of this.objects) {
      if (this.hide) {
        this.saved.set(o, o.visible);
        o.visible = false;
      } else {
        o.visible = this.saved.get(o) ?? o.visible;
      }
    }
  }
}

/**
 * The depth of field, taking the depth the contact shadows have just drawn when they are on, instead of drawing the
 * whole scene once more for it (docs/依頼/app/2026-12-27_assetsからapp_一人称の旅の描画負荷.md: a third of the
 * journey's drawing). That depth leaves out what is in the air (`airy`), which is not where anything is in focus.
 */
class SharedDepthBokeh extends BokehPass {
  private readonly plain: THREE.ShaderMaterial;
  private readonly packed: THREE.ShaderMaterial;
  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera, params: ConstructorParameters<typeof BokehPass>[2], private readonly depth: () => THREE.Texture | null) {
    super(scene, camera, params);
    this.packed = this.materialBokeh;
    // the same uniforms, reading a depth texture as it is
    this.plain = this.packed.clone();
    this.plain.uniforms = this.packed.uniforms;
    this.plain.defines = { ...this.packed.defines, DEPTH_PACKING: 0 };
  }
  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget, deltaTime: number, maskActive: boolean) {
    const depth = this.depth();
    const uniforms = this.uniforms as Record<string, THREE.IUniform>;
    const quad = (this as unknown as { _fsQuad: { material: THREE.Material; render(r: THREE.WebGLRenderer): void } })._fsQuad;
    const own = (this as unknown as { _renderTargetDepth: THREE.WebGLRenderTarget })._renderTargetDepth;
    if (!depth) {
      quad.material = this.packed;
      uniforms.tDepth.value = own.texture;
      return super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    }
    quad.material = this.plain;
    uniforms.tDepth.value = depth;
    uniforms.tColor.value = readBuffer.texture;
    uniforms.nearClip.value = (this.camera as THREE.PerspectiveCamera).near;
    uniforms.farClip.value = (this.camera as THREE.PerspectiveCamera).far;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    if (!this.renderToScreen) renderer.clear();
    quad.render(renderer);
  }
}

/**
 * Clouds that drift through a town (`soft`), drawn after the rest of the picture over the depth the contact shadows
 * have drawn, so that they fade where they meet the ground or a mountain instead of being cut along it in a straight
 * line (docs/依頼/app/2026-12-27_assetsからapp_N5の峠で雲の下端が横線になる.md). Without that depth (contact shadows
 * off), they are drawn with the rest, as before.
 */
class SoftAir extends Pass {
  private readonly materials: THREE.Material[] = [];
  constructor(
    private readonly soft: THREE.Object3D[],
    private readonly camera: THREE.PerspectiveCamera,
    private readonly ao: GTAOPass,
    private readonly hide: boolean,
  ) {
    super();
    this.needsSwap = false;
  }
  render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const depth = this.ao.enabled ? this.ao.depthTexture : null;
    if (this.hide) {
      // (before the picture: out of it when they are drawn after it)
      for (const o of this.soft) o.visible = !depth;
      return;
    }
    if (!depth) return;
    softAir.depth.value = depth;
    softAir.res.value.set(1 / readBuffer.width, 1 / readBuffer.height);
    softAir.near.value = this.camera.near;
    softAir.far.value = this.camera.far;
    softAir.on.value = 1;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    for (const o of this.soft) {
      o.visible = true;
      this.materials.length = 0;
      // (what lies behind is in the depth: nothing to test against here)
      o.traverse((c) => (c as THREE.Sprite).isSprite && this.materials.push((c as THREE.Sprite).material));
      for (const m of this.materials) m.depthTest = false;
      if (o.parent?.visible !== false) renderer.render(o, this.camera);
      for (const m of this.materials) m.depthTest = true;
    }
    renderer.autoClear = auto;
    softAir.on.value = 0;
  }
}

/**
 * `airy` are things drawn in the air (mist, petals, fireworks): they are in the picture, but left out of the
 * ambient occlusion, which would read them as solid and shade dark squares round them.
 */
export function createLook(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, airy: THREE.Object3D[] = [], soft: THREE.Object3D[] = []) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const ao = new GTAOPass(scene, camera, 1, 1);
  composer.addPass(new SoftAir(soft, camera, ao, true));
  composer.addPass(new RenderPass(scene, camera));

  const saved = new Map<THREE.Object3D, boolean>();
  composer.addPass(new Hide(airy, saved, true));
  ao.blendIntensity = AO;
  ao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 });
  openOver(ao.normalMaterial, 1.4); // (no shade of a roof that is opened; the kappa itself reaches 1.2 m to the front)
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  composer.addPass(ao);
  composer.addPass(new Hide(airy, saved, false));
  composer.addPass(new SoftAir(soft, camera, ao, false));

  const dof = new SharedDepthBokeh(scene, camera, { focus: 5, aperture: 0.0009, maxblur: 0.007 }, () => (ao.enabled ? ao.depthTexture : null));
  dof.enabled = false;
  composer.addPass(dof);

  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.45, 0.97) // only lanterns and lights glow;
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(Grade);
  composer.addPass(grade);

  let quality: Quality = "high";
  let sketching = false;
  const size = { w: 1, h: 1 };
  const resize = () => {
    composer.setPixelRatio(sketching ? SKETCH : renderer.getPixelRatio());
    composer.setSize(size.w, size.h); // sizes every pass too
  };
  let vignette = 0.28;
  let whole = false; // all of the picture is drawn, its contact shadows too
  const apply = () => {
    ao.enabled = quality === "high" && whole;
    bloom.enabled = quality !== "low";
  };

  return {
    setSize(w: number, h: number) {
      size.w = w;
      size.h = h;
      resize();
    },
    /** Draws small (see SKETCH), or at full size again. */
    sketch(on: boolean) {
      if (on === sketching) return;
      sketching = on;
      resize();
    },
    /** The area's grade and glow (from its mood). */
    air(tint: THREE.Vector3, saturation: number, bloomStrength: number) {
      (grade.uniforms.tint.value as THREE.Vector3).copy(tint);
      grade.uniforms.saturation.value = saturation;
      bloom.strength = bloomStrength;
    },
    /** The town's own grade: contrast and the map's vignette. */
    look(contrast = 1, mapVignette = 0.28) {
      grade.uniforms.contrast.value = contrast;
      vignette = mapVignette;
      grade.uniforms.vignette.value = vignette;
    },
    /** On the journey: focus on the kappa, blur what lies far beyond, a stronger vignette. */
    journey(on: boolean, focus = 5) {
      dof.enabled = on && quality === "high";
      (dof.uniforms as Record<string, { value: number }>).focus.value = focus;
      grade.uniforms.vignette.value = on ? Math.max(0.5, vignette) : vignette;
    },
    get sketching() {
      return sketching;
    },
    /** Whether the frames are as they stay: at full size, with the contact shadows (see `complete`). */
    get whole() {
      return whole && !sketching;
    },
    /** Whether the contact shadows' depth is there for the clouds to fade by (SoftAir). */
    get fades() {
      return ao.enabled;
    },
    /** Brings the contact shadows in. Their shaders are the slowest to make, so it is done once the first, small frames
     * have told whether the device draws them at all. */
    complete() {
      if (whole) return;
      whole = true;
      apply();
    },
    /**
     * Makes the scene's shaders before it is first drawn, all at once and off the page's own thread where the browser
     * can, and resolves when they are ready (or after WARM_FOR: then the first frame waits for the rest itself).
     */
    warm(at = quality) {
      const was = renderer.getRenderTarget();
      renderer.setRenderTarget(at === "low" ? null : composer.readBuffer); // (what is drawn into decides the shader)
      const made = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(was);
      return Promise.race([made, new Promise((done) => setTimeout(done, WARM_FOR))]);
    },
    render() {
      if (quality === "low") {
        for (const o of soft) o.visible = true;
        renderer.render(scene, camera);
      }
      else composer.render();
    },
    get quality() {
      return quality;
    },
    set quality(q: Quality) {
      quality = q;
      apply();
    },
    dispose() {
      composer.dispose();
      target.dispose();
    },
  };
}

/** The most points the map is drawn with (the picture's own pixels). A wide map on a fine screen would otherwise cost
 * several times what it did in its small frame; docs/軽さと品質.md, 地図の描画. */
const MOST_POINTS = 2_000_000;

/**
 * How many points are drawn to one pixel of the page: the screen's own, up to 2, and on the map fewer when it is large
 * (never under one to a pixel, unless the screen itself has fewer). The journey, full screen for a few seconds, keeps its own.
 */
export function pixelRatio(screen: number, w: number, h: number, journey: boolean) {
  const own = Math.min(screen, 2);
  return journey ? own : Math.min(own, Math.max(1, Math.sqrt(MOST_POINTS / Math.max(1, w * h))));
}

const QUALITIES: Quality[] = ["high", "medium", "low"];
/** Where the device keeps the quality it had to step down to, and how long before high is tried again. */
const QUALITY_KEY = "map-quality";
const TRY_AGAIN = 3 * 24 * 60 * 60 * 1000;

/** The quality this device stepped down to on an earlier visit; high if it never did, or it is time to try again. */
export function savedQuality(now = Date.now()): Quality {
  try {
    const [q, at] = (window.localStorage.getItem(QUALITY_KEY) ?? "").split(" ");
    const age = now - Number(at);
    return QUALITIES.includes(q as Quality) && age >= 0 && age < TRY_AGAIN ? (q as Quality) : "high";
  } catch {
    return "high"; // (storage is blocked)
  }
}

function saveQuality(q: Quality) {
  try {
    if (q === "high") window.localStorage.removeItem(QUALITY_KEY);
    else window.localStorage.setItem(QUALITY_KEY, `${q} ${Date.now()}`);
  } catch {
    // (storage is blocked: the next visit measures again)
  }
}

/**
 * Whether the browser says it draws 3D with the processor, having no graphics card to use: it goes straight to low, as
 * even its first, small frames would each hold up a press by a second or more. (Not every browser says.)
 */
export function drawsOnProcessor(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe|softpipe|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}

/** How many frames `startUp` looks at, and what makes each too slow (seconds). */
const LOOK_AT = 4;
const TOO_SLOW = 0.1;

/**
 * Judges the first, small frames: calls back once with whether the device is far too slow for anything but low (every
 * frame took longer than TOO_SLOW, but for the first two times: getting ready, and the first drawing, which also
 * carries the textures over).
 */
export function startUp(onKnown: (slow: boolean) => void) {
  let seen = 0;
  let quick = false;
  return (dt: number) => {
    if (seen >= LOOK_AT) return;
    if (++seen > 2 && dt < TOO_SLOW) quick = true;
    if (quick || seen === LOOK_AT) {
      seen = LOOK_AT;
      onKnown(!quick);
    }
  };
}

/** A slow device is judged by fewer frames: after this many seconds, once there are at least so many. */
const LONG_ENOUGH = 4;
const AT_LEAST = 12;
/** What a frame at low takes at most on a device that was only busy when the map came in (seconds). */
const QUICK = 0.02;

/**
 * Watches the frame time for the first couple of seconds and steps the quality down if the device is slow:
 * medium drops the ambient occlusion and depth of field, low also the glow and the grade.
 * It starts from the quality the last visit ended with, and only steps down from there: a device that is fast enough
 * at medium may not be at high. The slowest tenth of the frames is left out, so one hitch is not remembered for days.
 *
 * `doubted`: the start was only guessed from the first frames (`startUp`), at low. A device quick there was just busy
 * then: it goes to high after all. Any other is remembered as slow.
 */
export function adapt(start: Quality, onChange: (q: Quality) => void, doubted = false) {
  const times: number[] = [];
  let total = 0;
  let done = false;
  return (dt: number) => {
    if (done) return;
    times.push(dt);
    total += dt;
    if (times.length < 90 && (total < LONG_ENOUGH || times.length < AT_LEAST)) return;
    done = true;
    const settled = times.slice(Math.floor((times.length * 2) / 9)).sort((a, b) => a - b);
    const kept = settled.slice(0, Math.ceil(settled.length * 0.9));
    const avg = kept.reduce((a, b) => a + b, 0) / kept.length;
    const measured: Quality = avg > 0.05 ? "low" : avg > 0.026 ? "medium" : "high";
    if (doubted) {
      if (avg > QUICK) saveQuality("low");
      else onChange("high");
    } else if (QUALITIES.indexOf(measured) > QUALITIES.indexOf(start)) {
      saveQuality(measured);
      onChange(measured);
    } else if (start === "high") saveQuality("high");
  };
}
