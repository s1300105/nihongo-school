import type { RefObject } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Stop } from "@/lib/journey";
import { CHARACTERS, type YokaiAction } from "@/lib/mascot";
import { YOKAI_2D_HEIGHT, YOKAI_MODELS } from "@/lib/yokai";
import { buildAir, dressForAtmos, sunOffset } from "./atmos";
import { clearing, opening, openOver } from "./clearing";
import { buildEffects } from "./effects";
import { leaving, pageHeld, whenFree } from "./hold";
import { createLand } from "./land";
import { adapt, createLook, drawsOnProcessor, pixelRatio, type Quality, savedQuality, skyEnvironment, startUp } from "./look";
import type { MeetOnRoad } from "./map";
import { clearKappa, glide, overHead } from "./marker";
import { easeAir, groundDetail, moodAt, newAir } from "./mood";
import { createNature } from "./nature";
import { KAPPA_W, type Region, rememberedPlace, rememberPlace, SKY, YOKAI_W } from "./region";
import { buildScenery, HORIZON } from "./scenery";
import { dropRenderer, freeScene, keepRenderer, takeRenderer } from "./stay";
import { placeStart } from "./squares";
import { bakeAhead, bakeFor, dressMaterial, paintBy, paintFor } from "./surfaces";
import { createWorld } from "./world";

const WALK_SPEED = 1.5; // metres a second
const ARRIVE_SPEED = 2.6; // the kappa's walk on the map after the journey: a little brisker
const EYE = 1.5; // eye height on the journey, in metres
const FADE = 0.45; // seconds to fade through white between the map and the journey
/** A journey starts without what has not come of its way after this long (seconds), and how much of that is kept for
 * putting it together (and painting what the worker has not). */
const LEAVE_BY = 6;
const TO_BUILD = 1.5;
// How far around where you look the region's tiles are loaded (metres from a tile's edge): on the map, a
// little more than the view; on the journey, far into the haze.
const REACH_MAP = 50;
const REACH_JOURNEY = 80;
/**
 * How far the tiles are loaded before a town's cover comes off when the map opens with the kappa at one of its places
 * (by the place's number), where the rest up to REACH_MAP is known to be off the screen
 * (tools/world/町の初回読み込み.md and 再開地点の読み込み.md: measured on frames up to FIRST_ASPECT wide for their height,
 * with the camera as it opens). The rest come once the map shows, or as soon as you move, and the view moves when they
 * are in (`around`). Only the places where it leaves 500 KB or more for later and the map was seen to open sooner.
 */
const FIRST_REACH: Record<string, Record<number, number>> = {
  "n5-market": { 1: 30 },
  "n5-shrine": { 7: 30 },
  "n5-tea": { 5: 25, 6: 25 },
  "n5-festival": { 1: 40, 3: 25, 4: 30 },
  "n5-ferry": { 1: 30 },
  "n5-onsen": { 1: 40 },
  "n5-pass": { 2: 25, 4: 25, 6: 25 },
  "n4-harbor": { 8: 25 },
  "n4-cape": { 1: 30 },
  "n4-island": { 1: 30 },
};
const FIRST_ASPECT = 960 / 560;
/** How long the map has shown before the rest of the tiles are asked for (seconds). */
const REST_AFTER = 0.3;
/** How big a picture the water mirrors the world in, of the frame's size, at each quality (none at low). */
const MIRROR: Record<Quality, number> = { high: 0.5, medium: 0.35, low: 0 };
// The 3D kappa (public/world/kappa.glb) is 1 m tall; on the map it stands larger, like a game piece.
const KAPPA_MAP_SCALE = 2.3;
const KAPPA_STRIDE = 0.48; // metres its walk covers per second at normal speed (see the handoff)
/** Seconds the kappa stands on the map before it looks around (and again after as long). */
const LOOK_AFTER = 14;
const KAPPA_HEIGHT = 2.6; // how tall the kappa looks in the world, in metres (larger than life, like a game piece)
const KAPPA_FEET_Y = (KAPPA_W * 390) / 480 * (352 / 390);
const KAPPA_BODY = (KAPPA_W * 390) / 480 * 0.8;
const YOKAI_FEET_Y = (YOKAI_W * 390) / 480 * (352 / 390);
const YOKAI_BODY = (YOKAI_W * 390) / 480 * 0.8;
/** The longest the map's cover waits, once the town can be drawn, for the picture to be as it stays (ms). */
const OPEN_BY = 3000;
/** A frame that took longer than this is followed by a rest, on the map (seconds). */
const REST_OVER = 0.2;
/** How far into the walk the yokai steps out (of its length), and how far ahead of you it stands (metres). */
const MEET_AT = 0.42;
const MEET_AHEAD = 9.5;
/** The kappa's lead on the journey (metres ahead of the eye), and how close it walks up to the yokai to talk. */
const KAPPA_LEAD = 4.6;
const MEET_GAP = 2.3;
/** The talk's shot: behind the kappa and to its right (metres), after a beat, over a glide (seconds). */
const SHOT_UP = 1.7;
/** Where the talk's camera may stand (to the side, back), best first: the first one with a clear view of the two of
 * them is taken (a narrow street with stalls leaves only the ones near the middle of the road). */
const SHOTS: [number, number][] = [
  [2.1, 2.6],
  [-2.1, 2.6],
  [1.5, 2.8],
  [-1.5, 2.8],
  [1, 3],
  [-1, 3],
  [0.5, 3.2],
  [-0.5, 3.2],
];
const MEET_BEAT = 1.1;
const GLIDE = 2.4;
const PULL_BACK = 1.4;
/** To talk, the two of them stand a little apart across the road (metres), so that from behind the kappa both are
 * seen: the yokai steps towards the camera's side, the kappa away from it. */
const YOKAI_ASIDE = 0.7;
const KAPPA_ASIDE = 0.35;

type Phase =
  | { kind: "map" }
  | { kind: "to-journey"; t: number }
  | { kind: "journey"; t: number; dur: number }
  | { kind: "to-map"; t: number }
  | { kind: "back"; t: number };

export type SceneOptions = {
  region: Region;
  /** the map's name (its files are in /world/<name>/) */
  regionId: string;
  /** the place the kappa stands at first */
  startAt: number;
  kappa3d: boolean;
  /** the quality to keep to; left out, it follows how fast the device draws */
  forced?: Quality;
  /** just come from the town before: the kappa stands at the first place */
  arrive: boolean;
  box: HTMLElement;
  canvas: HTMLElement;
  /** called once the town can be seen */
  inTown: () => void;

  // The page's HTML over the canvas, which each frame puts in its place.
  exitEl: RefObject<HTMLButtonElement | null>;
  fadeEl: RefObject<HTMLDivElement | null>;
  kappaEl: RefObject<HTMLDivElement | null>;
  kappaFlip: RefObject<HTMLDivElement | null>;
  markerEls: RefObject<(HTMLButtonElement | null)[]>;
  nextArrow: RefObject<{ left: SVGSVGElement | null; right: SVGSVGElement | null }>;
  nextHint: RefObject<HTMLButtonElement | null>;
  themAnchor: RefObject<HTMLDivElement | null>;
  yokaiEl: RefObject<HTMLDivElement | null>;
  youAnchor: RefObject<HTMLDivElement | null>;

  // What the page knows, read as it is now.
  meetRef: RefObject<MeetOnRoad | null | undefined>;
  nextIdx: RefObject<number>;
  stopsRef: RefObject<Stop[] | undefined>;
  yokaiTalking: RefObject<boolean>;

  // What the page can ask for (set here).
  goTo: RefObject<(i: number) => void>;
  /** The 3D kappa, standing on the map, plays a move once: joy back from a lesson, wave on arriving in a town. */
  kappaMove: RefObject<(m: "joy" | "wave") => void>;
  skip: RefObject<() => void>;
  walkOn: RefObject<() => void>;

  // What happens, told to the page.
  setCard: (card: "taken" | "back") => void;
  setJourney: (on: boolean) => void;
  setMeeting: (m: "no" | "out" | "talk" | "leaving") => void;
  setMet: (m: MeetOnRoad | null) => void;
  /** The town is drawn as it stays: the map's cover is lifted. */
  setReady: (ready: boolean) => void;
  setSelected: (i: number) => void;
  setTitle: (t: { place: string; town: string } | null) => void;
  setWalking: (on: boolean) => void;
  setYokaiAction: (a: YokaiAction | null) => void;
  setYokaiIn2D: (on: boolean) => void;
};

/**
 * The map's 3D: the town, the kappa walking in it, the journey at eye level and the yokai met there. It draws into
 * `canvas`, places the page's HTML over it (the refs), and tells the page what happens (the setters). Loaded on its
 * own, after the page (map.tsx): with three.js it is by far the largest script of the site. Throws when the device
 * cannot draw in 3D. Returns what ends it.
 */
export function startScene({
  region,
  regionId,
  startAt,
  kappa3d,
  forced,
  arrive,
  box,
  canvas,
  inTown,
  exitEl,
  fadeEl,
  goTo,
  kappaMove,
  kappaEl,
  kappaFlip,
  markerEls,
  meetRef,
  nextArrow,
  nextHint,
  nextIdx,
  skip,
  stopsRef,
  themAnchor,
  walkOn,
  yokaiEl,
  yokaiTalking,
  youAnchor,
  setCard,
  setJourney,
  setMeeting,
  setMet,
  setReady,
  setSelected,
  setTitle,
  setWalking,
  setYokaiAction,
  setYokaiIn2D,
}: SceneOptions): () => void {
  const { renderer, shown } = takeRenderer(canvas);
  let whole = true; // (once the card was taken back, what it held is gone: this renderer is not kept)
  const cardTaken = () => {
    whole = false;
    setCard("taken");
  };
  const cardBack = () => setCard("back");
  renderer.domElement.addEventListener("webglcontextlost", cardTaken);
  renderer.domElement.addEventListener("webglcontextrestored", cardBack);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; // soft, slightly muted colours
  renderer.toneMappingExposure = 1.02;
  // (asking each shader for its log waits for its compiling, one after another; when developing we want the log)
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.info.autoReset = false; // counted over a whole frame (all its passes), for the figures below

  const scene = new THREE.Scene();
  const airy: THREE.Object3D[] = []; // things in the air, kept out of the ambient occlusion
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 50, 120);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.3, 1400);
  const atmos = region.atmos ?? null;
  const scenery = buildScenery(region.size, region.rim, region.openings, atmos);
  scene.add(scenery.group);
  scenery.group.visible = true; // the land goes on beyond the region, on the map too
  airy.push(scenery.petals);
  const mapFog = scene.fog;
  const journeyFog = new THREE.Fog(HORIZON, 35, 420);
  let ready3d = false;
  const sides: THREE.Object3D[] = []; // the diorama's earth walls, hidden on the journey

  const sky = skyEnvironment(renderer, atmos?.env);
  scene.environment = sky.texture; // the sky in water, roofs and leaves
  scene.environmentIntensity = 0.4;
  const hemi = new THREE.HemisphereLight(0xfff6e8, 0x8fb37c, 1.0);
  scene.add(hemi);
  const baseMood = region.mood ?? undefined;
  const air = newAir(baseMood);
  const airTarget = newAir(baseMood);
  const zones = region.zones ?? [];
  const effects = buildEffects(zones, region.weather);
  if (region.weather === "rain") scenery.petals.visible = false; // no cherry petals in the rainy season
  scene.add(effects.group);
  airy.push(effects.group);
  const townAir = buildAir(atmos, region.size);
  scene.add(townAir.group);
  airy.push(townAir.group);
  const finish = createLook(renderer, scene, camera, airy, [townAir.soft]);
  // Where clouds drift through the town: how high the land lies under them, for them to fade into it.
  const land = townAir.soft.children.length ? createLand(renderer, scene, region.size) : null;
  finish.look(atmos?.contrast ?? 1, atmos?.vignette ?? 0.28);
  const first = forced ?? (drawsOnProcessor(renderer) ? "low" : savedQuality());
  finish.quality = first;
  const watchFrom = (q: Quality) => adapt(q, (to) => (finish.quality = to));
  let watch: ((dt: number) => void) | null = forced ? null : watchFrom(first);
  // The first frames are small ones; what they take tells whether to go on at full size or at low (for this visit:
  // `watch` then measures low itself, and only a device that is slow there too is remembered as slow).
  let starting: ((dt: number) => void) | null = null;
  if (!forced && first !== "low") {
    finish.sketch(true);
    starting = startUp((slow) => {
      starting = null;
      if (!slow) return finish.sketch(false);
      // (low has shaders of its own: the small frames go on until they are made, or the page would wait for them)
      watch = null;
      void finish.warm("low").then(free).then(() => {
        finish.quality = "low";
        finish.sketch(false);
        watch = adapt("low", () => (watch = watchFrom((finish.quality = first))), true);
      });
    });
  }
  const sun = new THREE.DirectionalLight(0xffe9cc, 2.4); // a low, warm sun for long soft shadows
  sun.position.set(-24, 26, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // The shadow covers the area around where you look, and moves with it (the region is too big for one).
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
  const SUN_OFFSET = sunOffset(atmos);
  scene.add(sun.target);
  const aimSun = (at: THREE.Vector3) => {
    sun.target.position.copy(at);
    sun.position.copy(at).add(SUN_OFFSET);
  };
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = atmos?.shadowSoft ?? 3; // soft edges
  scene.add(sun);

  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const nature = createNature(anisotropy, atmos?.wind ?? 1); // wind in the leaves and grass, ripples and foam on the water
  const detail = groundDetail(); // fine grit and speckle over the painted ground, shared by every tile
  const dressed = new WeakSet<THREE.Material>();
  const drop = (list: THREE.Object3D[], o: THREE.Object3D) => {
    const i = list.indexOf(o);
    if (i >= 0) list.splice(i, 1);
  };
  let left = false; // the page has gone on
  const held = () => left || (phase.kind === "map" && pageHeld());
  const free = () => whenFree(held, () => left);
  const world = createWorld({
    free,
    showing: () => open,
    awaited: () => !around && moved(),
    paint: paintFor,
    prepare: (m) => (dressed.has(m as THREE.MeshStandardMaterial) ? [] : bakeFor(m.name)),
    base: `/world/${regionId}`,
    tiles: region.tiles,
    kit: region.kit,
    scene,
    dress: (mesh) => {
      land?.changed(last);
      const mats = [mesh.material].flat() as THREE.MeshStandardMaterial[];
      mesh.receiveShadow = true; // (water and grass cast none: see nature)
      if (mats.some((m) => m.name === "soil")) {
        sides.push(mesh);
        mesh.visible = false; // the fields beyond meet the region's edge, so its earth walls stay hidden
      }
      for (const m of mats) {
        if (dressed.has(m)) continue; // the kit's materials are shared by every copy
        dressed.add(m);
        // only the ground, the plain-coloured "paint" and foliage (below) are coloured per vertex
        if (m.name !== "ground" && m.name !== "paint") m.vertexColors = false;
        if (m.name === "ground") {
          m.map = detail;
          m.needsUpdate = true;
        }
        dressMaterial(m, anisotropy); // roof tiles, wood grain, plaster, thatch, stone, paper and cloth
        dressForAtmos(m, atmos); // the town's hues, and wet in the rain
      }
      if (nature.dress(mesh)) airy.push(mesh);
      for (const m of [mesh.material].flat()) openOver(m);
    },
    release: (mesh) => {
      land?.changed(last);
      drop(airy, mesh);
      drop(sides, mesh);
    },
    retire: (m) => nature.retire(m),
  });
  // The road, and where each place and town is on it.
  const road = new THREE.CatmullRomCurve3(region.road.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const length = road.getLength();
  // The road's height every metre or so, for how high the ground is where the map is dragged to: in a tall
  // town (Tengu's Pass climbs some 24 m) the view keeps to the ground it looks at, not the kappa's height.
  const ground = road.getSpacedPoints(Math.max(64, Math.round(length)));
  const groundY = (x: number, z: number) => {
    let best = Infinity;
    let y = 0;
    for (const p of ground) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) {
        best = d;
        y = p.y;
      }
    }
    return y;
  };
  const placeAt = region.places.map((p) => road.getPointAt(p.t));
  const exitAt = region.exit ? road.getPointAt(region.exit.t) : null;
  // The 3D kappa, with its idle and walk, and the moves it plays once standing on the map (tools/world/地図の河童の動き.md).
  let kappa: THREE.Object3D | null = null;
  let mixer: THREE.AnimationMixer | null = null;
  let gait: { idle?: THREE.AnimationAction; walk?: THREE.AnimationAction; on: "idle" | "walk" } = { on: "idle" };
  const moves: Partial<Record<"joy" | "wave" | "look", THREE.AnimationAction>> = {};
  let moving: THREE.AnimationAction | null = null; // the move playing, over idle
  let wanted: { m: "joy" | "wave"; until: number } | null = null; // asked for, to play once the kappa stands (soon)
  let restFor = 0; // seconds standing still with nothing played: after a while it looks around
  let yaw = 0;
  let kappaIn: Promise<void> = Promise.resolve(); // (the map does not show without it; should it not load, it does)
  if (kappa3d) {
    // Packed with meshopt like the map's tiles (tools/world/pack-kappa.sh).
    kappaIn = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/world/kappa.glb").then((gltf) => {
      if (left) return;
      kappa = gltf.scene;
      kappa.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
      });
      mixer = new THREE.AnimationMixer(kappa);
      const clip = (name: string) => gltf.animations.find((a) => a.name === name);
      const idle = clip("idle");
      const walk = clip("walk");
      gait = { idle: idle && mixer.clipAction(idle), walk: walk && mixer.clipAction(walk), on: "idle" };
      gait.idle?.play();
      // (an older kappa.glb in the cache has none of them: it just stands)
      for (const name of ["joy", "wave", "look"] as const) {
        const c = clip(name);
        if (!c) continue;
        const a = mixer.clipAction(c);
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        moves[name] = a;
      }
      mixer.addEventListener("finished", (e) => {
        if (e.action !== moving) return;
        moving.fadeOut(0.25);
        moving = null;
        if (gait.on === "idle") gait.idle?.reset().fadeIn(0.25).play();
      });
      scene.add(kappa);
    }).catch((e) => console.error("journey map: the kappa did not load", e));
  }
  // A yokai waiting on the road: on the next walk to a place it steps out halfway and the walk stops. The kappa walks
  // up to it, the camera glides in behind the kappa, and you talk there (RoadTalk), or walk on. In 3D once it has a
  // model (lib/yokai.ts); else drawn in 2D over the scene.
  const waiting = meetRef.current;
  let meetState: "waiting" | "met" | "leaving" | "gone" = waiting ? "waiting" : "gone";
  const meetBase = new THREE.Vector3(); // where it steps out (the middle of the road)
  const meetAt = new THREE.Vector3(); // where it stands now
  const lane = new THREE.Vector3(); // across the road there, to the right going forward
  let meetFor = 0; // seconds since it stepped out
  let leaveFor = 0; // seconds since you walked on
  let shot = 0; // how far the camera has come in for the talk (0 to 1)
  let approach = 0; // how far the kappa has walked up to the yokai (metres added to its lead)
  let approachFrom = 0; // …and when you walk on, from how much, and from where on the walk, it eases back
  let resumeAt = 0;
  let talkOn = false;
  let yokaiClip = "";
  let shotSide = SHOTS[0][0];
  let shotBack = SHOTS[0][1];
  let aside = 0; // how far the two of them have stepped apart (0 to 1)
  // the shot being chosen: where the kappa will stand, the place in SHOTS being checked, its rays and the next one
  let plan: { kp: THREE.Vector3; next: number; rays: [THREE.Vector3, THREE.Vector3][] | null; ray: number; t: number } | null = null;
  const ray = new THREE.Raycaster();
  /** Whether anything solid stands between two points: the meshes of `solid` (the scene's, without the kappa, the
   * yokai, sprites or the air's particles), gathered once for each meeting. */
  let solid: THREE.Object3D[] = [];
  const blocked = (a: THREE.Vector3, b: THREE.Vector3) => {
    const d = b.clone().sub(a);
    const far = d.length();
    ray.set(a, d.normalize());
    ray.far = far;
    return solid.some((o) => {
      try {
        return ray.intersectObject(o, false).length > 0;
      } catch {
        return false; // (an object that cannot be hit by a ray does not block)
      }
    });
  };
  /** The rays that must be clear for a camera at `at` looking at `aim`: to `aim` and to both heads, up over it (no
   * roof within 3 m), and across its view (no post or stall's edge within 2 m). Each is [from, to]. */
  const shotRays = (at: THREE.Vector3, aim: THREE.Vector3, heads: THREE.Vector3[]) => {
    const fwd = aim.clone().sub(at).normalize();
    const side = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(side, fwd);
    const rays: [THREE.Vector3, THREE.Vector3][] = [aim, ...heads].map((p) => [p, at]);
    rays.push([at, at.clone().add(new THREE.Vector3(0, 3, 0))]);
    for (const x of [-0.75, -0.35, 0, 0.35, 0.75])
      for (const y of [-0.25, 0.1, 0.45]) rays.push([at, at.clone().addScaledVector(fwd.clone().addScaledVector(side, x).addScaledVector(up, y).normalize(), 2)]);
    return rays;
  };
  /** The talk's shot, chosen over the first frames of the meeting (a place or two a frame, so the walk does not
   * stutter): the first place in SHOTS behind the kappa (`kp`: where it will stand, in the middle of the road) with a
   * clear view of both heads and of the point between them, and nothing right in front of it. */
  const planShot = (kp: THREE.Vector3) => {
    solid = [];
    const skip = new Set<THREE.Object3D>([kappa, yokai, blob].filter((o): o is THREE.Object3D => !!o));
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (o as THREE.Sprite).isSprite || !m.visible || !m.geometry) return;
      for (let q: THREE.Object3D | null = o; q; q = q.parent) if (skip.has(q) || !q.visible) return;
      solid.push(o);
    });
    plan = { kp, next: 0, ray: 0, rays: null, t: 0 };
  };
  /** Where the two of them and the camera would be with the shot (side, back): the kappa, the yokai, the camera. */
  const shotAt = (kpMid: THREE.Vector3, side: number, back: number) => {
    const sign = Math.sign(side) || 1;
    const kp = kpMid.clone().addScaledVector(lane, -sign * KAPPA_ASIDE);
    const yp = meetBase.clone().addScaledVector(lane, sign * YOKAI_ASIDE);
    const f = yp.clone().sub(kp).setY(0).normalize();
    const at = kp.clone().addScaledVector(f, -back).addScaledVector(new THREE.Vector3(-f.z, 0, f.x), side);
    at.y = Math.max(kp.y + SHOT_UP, groundY(at.x, at.z) + 0.8);
    return { kp, yp, at, aim: kp.clone().lerp(yp, 0.5).add(new THREE.Vector3(0, 0.85, 0)) };
  };
  /** Checks rays for the shot until `budget` milliseconds have gone (a few each frame): a blocked ray moves on to the
   * next place in SHOTS; all clear, that place is taken. */
  const tryShot = (budget: number) => {
    const t0 = performance.now();
    while (plan && performance.now() - t0 < budget) {
      if (!plan.rays) {
        const { kp, yp, at, aim } = shotAt(plan.kp, ...SHOTS[plan.next]);
        plan.rays = shotRays(at, aim, [kp.clone().add(new THREE.Vector3(0, 1, 0)), yp.clone().add(new THREE.Vector3(0, 1.2, 0))]);
        plan.ray = 0;
      }
      let hit = false;
      try {
        hit = blocked(...plan.rays[plan.ray]);
      } catch {
        hit = false;
      }
      plan.ray++;
      const done = !hit && plan.ray >= plan.rays.length;
      if (hit) {
        plan.next++;
        plan.rays = null;
      }
      if (done || plan.next >= SHOTS.length) {
        [shotSide, shotBack] = done ? SHOTS[plan.next] : [0.5, 3.2];
        plan.t += performance.now() - t0;
        box.dataset.shot = `${done ? SHOTS[plan.next].join(",") : "none clear"} in ${Math.round(plan.t)} ms`; // (for checking)
        plan = null;
        return;
      }
    }
    if (plan) plan.t += performance.now() - t0;
  };
  let yokai: THREE.Object3D | null = null;
  let yokaiMixer: THREE.AnimationMixer | null = null;
  let yokaiClips: THREE.AnimationClip[] = [];
  const yokaiModel = waiting ? YOKAI_MODELS[waiting.who] : undefined;
  if (yokaiModel) {
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(
      yokaiModel.url,
      (gltf) => {
        yokai = gltf.scene;
        yokai.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
        });
        yokai.scale.setScalar(yokaiModel.height);
        yokai.visible = false;
        yokaiMixer = new THREE.AnimationMixer(yokai);
        yokaiClips = gltf.animations;
        scene.add(yokai);
      },
      undefined,
      (e) => {
        console.error("journey map: the yokai's model did not load; it is drawn in 2D", e);
        setYokaiIn2D(true);
      },
    );
  }
  /** The yokai steps out: it plays "appear" (if it has one), then "idle". */
  const stepOut = () => {
    if (!yokai || !yokaiMixer) return;
    yokai.visible = true;
    const clip = (name: string) => yokaiClips.find((a) => a.name === name);
    const idle = clip("idle");
    const appear = clip("appear");
    if (appear) {
      const a = yokaiMixer.clipAction(appear);
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
      a.play();
      yokaiClip = "appear";
      yokaiMixer.addEventListener("finished", () => {
        if (yokaiClip === "appear") yokaiClip = ""; // (the frame then picks "idle" or "talk", fading from it)
      });
    } else if (idle) {
      yokaiMixer.clipAction(idle).play();
      yokaiClip = "idle";
    }
  };
  /** The 3D yokai's clip: "talk" while it speaks (if it has one), else "idle". */
  const yokaiPlay = (name: string) => {
    if (!yokaiMixer || name === yokaiClip) return;
    const clip = yokaiClips.find((a) => a.name === name);
    if (!clip) return;
    const before = yokaiClips.find((a) => a.name === (yokaiClip || "appear"));
    if (before) yokaiMixer.clipAction(before).fadeOut(0.2);
    yokaiMixer.clipAction(clip).reset().fadeIn(0.2).play();
    yokaiClip = name;
  };
  /** The kappa's extra lead after a meeting, easing away by the end of the walk (if the walk left is long enough
   * that it never walks backwards; else it keeps it). */
  const easeBack = (eased: number) => {
    const left = Math.abs(trip.to - trip.from) * length * (1 - resumeAt);
    return left > approachFrom * 1.5 ? approachFrom * Math.max(0, 1 - (eased - resumeAt) / Math.max(1e-3, 1 - resumeAt)) : approachFrom;
  };
  walkOn.current = () => {
    if (meetState !== "met") return;
    meetState = "leaving";
    leaveFor = still ? PULL_BACK : 0;
    talkOn = false;
    approachFrom = approach;
    setTitle(null);
    setMeeting("leaving");
  };

  /** Idle or walk, blending over a fifth of a second; `pace` is the walk's speed (1 = its own). */
  const setGait = (on: "idle" | "walk", pace = 1) => {
    if (gait.walk) gait.walk.timeScale = pace;
    if (on === "walk") {
      // walking comes first: a move playing gives way, and one asked for is let go
      wanted = null;
      restFor = 0;
      if (moving) {
        moving.fadeOut(0.2);
        moving = null;
      }
    }
    if (gait.on === on) return;
    const from = on === "walk" ? gait.idle : gait.walk;
    const to = on === "walk" ? gait.walk : gait.idle;
    to?.reset().fadeIn(0.2).play();
    from?.fadeOut(0.2);
    gait.on = on;
  };
  /** A move, once, over idle (none with reduced motion, nor one the file does not have). */
  const playMove = (m: "joy" | "wave" | "look") => {
    const a = moves[m];
    if (!a || moving || gait.on !== "idle" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    a.reset().fadeIn(0.25).play();
    gait.idle?.fadeOut(0.25);
    moving = a;
    return true;
  };
  kappaMove.current = (m) => {
    wanted = { m, until: performance.now() + 4000 };
  };
  /** Standing on the map: a move asked for, else after a while a look around. */
  const kappaRests = (dt: number) => {
    if (moving) return;
    if (wanted) {
      if (performance.now() > wanted.until) wanted = null;
      else if (playMove(wanted.m)) {
        wanted = null;
        restFor = 0;
        return;
      }
    }
    restFor += dt;
    if (restFor > LOOK_AFTER) {
      restFor = 0;
      playMove("look");
    }
  };
  const turnTo = (want: number, dt: number) => {
    let d = want - yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    yaw += d * (1 - Math.exp(-dt * 8));
  };

  // A soft shadow under the 2D kappa, who is drawn over the scene in HTML.
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  if (!kappa3d) scene.add(blob);

  // where the kappa stands: at the current place (at the last one, once all are done)
  // Where the kappa stands: the place last gone into (remembered on this device, so coming back from a lesson
  // it is where you left it), else the current place (the last one, once all are done).
  const saved = stopsRef.current ? rememberedPlace(regionId, stopsRef.current) : null;
  const at = saved ?? startAt;
  if (arrive) {
    // just arrived: at the town's first place (no walk in from the entrance)
    setSelected(0);
    if (stopsRef.current) rememberPlace(regionId, stopsRef.current, 0);
  } else if (saved !== null) setSelected(saved);
  let u = region.places[arrive ? 0 : Math.min(at, region.places.length - 1)]?.t ?? 0;
  let target = u;
  let speed = WALK_SPEED;
  let phase: Phase = { kind: "map" };
  // Which square that is; and the journey: the stretch of road it shows (`from`, `to`), and the square it ends at (`end`).
  let standing = arrive ? 0 : Math.min(at, region.places.length - 1);
  let trip = { from: u, to: u, place: 0, end: u };
  // With reduced motion the camera does not travel: a meeting on the road opens with the two of you standing
  // there, and after it you are at the place.
  let still = false;
  const look = new THREE.Vector3();
  const focus = road.getPointAt(u).clone();
  // The map is drawn once the kappa and the tiles around it are in and their shaders are made (the rest come as you
  // look around), and shows once a frame of it is as it stays: until then its cover lies over it. Nothing is drawn before that (a frame of bare fields costs as much as a whole one, and holds up the
  // tiles behind it).
  camera.position.copy(focus).add(new THREE.Vector3(0, 19, 24));
  const narrow = box.clientWidth <= box.clientHeight * FIRST_ASPECT;
  let reach = (narrow && FIRST_REACH[regionId]?.[region.places.findIndex((p) => p.t === u) + 1]) || REACH_MAP;
  let shownFor = 0; // how long the map has shown (seconds), until all of `REACH_MAP` is asked for
  let around = reach === REACH_MAP; // all of it is in: until then the view and the kappa stay where the map opened
  /** Whether somewhere else than where the map opened is asked for: a walk, a drag, a step back. */
  const moved = () => u !== target || pan.x !== 0 || pan.z !== 0 || distance !== 1;
  const widen = (dt: number) => {
    if (reach === REACH_MAP) return;
    if (open) shownFor += dt;
    if (shownFor > REST_AFTER || moved()) {
      reach = REACH_MAP;
      const go = () => (around = true); // (a tile that fails to load does not hold the map: it is tried again)
      world.want([focus], reach).then(go, go);
    }
  };
  const firstLoad = () =>
    Promise.all([world.want([focus], reach, baking), kappaIn]).then(free).then(() => finish.warm()).then(free).then(
      () => {
        ready3d = true; // the next frame is drawn
        drawnFrom = performance.now();
      },
      (e) => {
        console.error("journey map: the region did not load; trying again", e);
        retry = window.setTimeout(firstLoad, 3000);
      },
    );
  let retry = 0;
  let drawnFrom = 0; // since when the town is drawn (ms)
  let settled = false; // a frame was drawn as it stays
  let open = false; // the cover is off
  /** Each frame under the cover, once the small ones are over: the whole picture, and when that was drawn, the cover off. */
  const uncover = () => {
    if (settled || performance.now() - drawnFrom > OPEN_BY) {
      open = true;
      setReady(true);
      shown();
      inTown();
    } else if (!finish.sketching) finish.complete();
  };
  const baking = bakeAhead(held);
  void firstLoad();
  const pan = new THREE.Vector3();
  let distance = 1;
  goTo.current = (i: number) => {
    const to = region.places[i].t;
    if (stopsRef.current) rememberPlace(regionId, stopsRef.current, i);
    pan.set(0, 0, 0);
    if (Math.abs(to - u) < 1e-4 || phase.kind !== "map") return;
    const [left, next] = [placeStart(stopsRef.current, standing), placeStart(stopsRef.current, i)];
    standing = i;
    still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still && meetState !== "waiting") {
      // no walk along the road and none on the map: a fade, and the kappa is there
      u = target = to;
      focus.copy(road.getPointAt(u));
      camera.position.copy(focus).add(new THREE.Vector3(0, 19 * distance, 24 * distance));
      phase = { kind: "back", t: 0 };
      return;
    }
    // Within a place the kappa walks there on the map (unless a yokai waits on the road). To another place it is a journey,
    // however near (the user, 2026-12-23).
    if (left === next && meetState !== "waiting") {
      target = to;
      speed = ARRIVE_SPEED;
      setWalking(true);
      return;
    }
    // (it shows the road from the one place to the other: from a place's last square the next place is only a few steps on)
    trip = left === next ? { from: u, to, place: i, end: to } : { from: region.places[left].t, to: region.places[next].t, place: i, end: to };
    phase = { kind: "to-journey", t: 0 };
    // the tiles along the way, loaded while the screen fades (it stays white until they are in)
    routeReady = false;
    const along: THREE.Vector3[] = [];
    const steps = Math.max(2, Math.ceil((Math.abs(trip.to - trip.from) * length) / 8));
    for (let k = 0; k <= steps; k++) along.push(road.getPointAt(trip.from + ((trip.to - trip.from) * k) / steps));
    const inTime = paintBy((LEAVE_BY - TO_BUILD) * 1000);
    const go = () => {
      routeReady = true; // (if some fail to load, the journey goes on without them)
      inTime();
    };
    world.want(along, 40).then(go, go);
  };
  skip.current = () => {
    if (phase.kind === "journey") phase = { kind: "to-map", t: 0 };
  };

  let onJourney = false;
  let routeReady = true;
  const enterJourney = () => {
    onJourney = true;
    clearing.on.value = 0;
    opening.value = 0;
    scene.background = null;
    scene.fog = journeyFog;
    camera.fov = 58;
    camera.updateProjectionMatrix();
    finish.journey(true, 4.9);
    const metres = Math.abs(trip.to - trip.from) * length;
    phase = { kind: "journey", t: 0, dur: THREE.MathUtils.clamp(metres / 4.5, 4.5, 10) };
    if (still) phase.t = phase.dur * MEET_AT;
    setTitle(null);
    setJourney(true);
    look.copy(road.getPointAt(trip.from)).add(new THREE.Vector3(0, EYE - 0.25, 0));
  };
  const leaveJourney = () => {
    onJourney = false;
    approach = approachFrom = 0; // (a kappa that walked up to a yokai leads by the usual distance again)
    scene.background = new THREE.Color(SKY);
    scene.fog = mapFog;
    camera.fov = 32;
    camera.updateProjectionMatrix();
    finish.journey(false);
    setJourney(false);
    setTitle(null);
    // Back on the map, the kappa walks from where it was to the place.
    if (still) u = trip.end;
    target = trip.end;
    speed = ARRIVE_SPEED;
    if (!still) setWalking(true);
    focus.copy(road.getPointAt(u));
    camera.position.copy(focus).add(new THREE.Vector3(0, 19 * distance, 24 * distance));
    camera.lookAt(focus);
    phase = { kind: "back", t: 0 };
  };

  // Drag to look around; the wheel zooms.
  let drag: { x: number; y: number } | null = null;
  const down = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    drag = { x: e.clientX, y: e.clientY };
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    const k = 0.035 * distance;
    // a town is all there is: looking around stays well inside its woods
    const mx = region.rim ? region.size[0] / 2 - 16 : region.size[0] / 2;
    const mz = region.rim ? region.size[1] / 2 - 12 : region.size[1] / 2;
    const want = new THREE.Vector3(pan.x - (e.clientX - drag.x) * k, 0, pan.z - (e.clientY - drag.y) * k);
    const base = road.getPointAt(u);
    pan.x = THREE.MathUtils.clamp(base.x + want.x, -mx, mx) - base.x;
    pan.z = THREE.MathUtils.clamp(base.z + want.z, -mz, mz) - base.z;
    drag = { x: e.clientX, y: e.clientY };
  };
  const up = () => (drag = null);
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    distance = THREE.MathUtils.clamp(distance * (1 + e.deltaY * 0.001), 0.6, region.rim ? 1.3 : 1.8);
  };
  box.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  box.addEventListener("wheel", wheel, { passive: false });

  const size = { w: 1, h: 1 };
  const resize = () => {
    size.w = box.clientWidth;
    size.h = box.clientHeight;
    renderer.setPixelRatio(pixelRatio(window.devicePixelRatio, size.w, size.h, onJourney));
    renderer.setSize(size.w, size.h, false);
    finish.setSize(size.w, size.h);
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(box);
  resize();

  const screen = (p: THREE.Vector3) => {
    const v = p.clone().project(camera);
    return { x: ((v.x + 1) / 2) * size.w, y: ((1 - v.y) / 2) * size.h, behind: v.z > 1 };
  };
  /**
   * Puts a marker at its point on the map. One outside the frame waits unseen at the edge nearest to it, and shows
   * there when the keyboard reaches it: Tab goes through every place, and never to one that cannot be seen (nor
   * does the browser scroll the frame sideways to a button far outside).
   */
  const pin = (el: HTMLElement, q: { x: number; y: number; behind: boolean }) => {
    const out = q.behind || q.x < -24 || q.x > size.w + 24 || q.y < -24 || q.y > size.h + 24;
    const focused = document.activeElement === el;
    let { x, y } = q;
    if (out || focused) {
      const mx = el.offsetWidth / 2 + 12;
      const my = el.offsetHeight / 2 + 12;
      // (behind the camera the projection is mirrored: its side is the other one)
      x = THREE.MathUtils.clamp(q.behind ? (q.x < size.w / 2 ? size.w : 0) : q.x, mx, Math.max(mx, size.w - mx));
      y = THREE.MathUtils.clamp(q.behind ? size.h / 2 : q.y, my, Math.max(my, size.h - my));
    }
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    el.style.opacity = out && !focused ? "0" : "";
    el.style.pointerEvents = out && !focused ? "none" : "";
  };

  let markSide = 0; // which side of another marker the one over the kappa went to (overHead)
  const asides: number[] = []; // and which side of the kappa each of those that would cover it went to (clearKappa)
  const makeWay: (number | undefined)[] = []; // how far each of those markers is drawn beside its place now
  const lookDir = new THREE.Vector3();
  /** Takes on the air of the area at `at`, gradually. */
  const breathe = (at: THREE.Vector3, dt: number, onJourney: boolean) => {
    moodAt(zones, at.x, at.z, airTarget, baseMood);
    easeAir(air, airTarget, 1 - Math.exp(-dt * 1.6));
    const clear = effects.clear(); // a bright spell between showers: the sun comes through
    sun.color.copy(air.sun);
    sun.intensity = air.sunIntensity * (1 + 0.6 * clear);
    hemi.color.copy(air.hemiSky);
    hemi.groundColor.copy(air.hemiGround);
    hemi.intensity = air.hemiIntensity;
    renderer.toneMappingExposure = air.exposure + 0.04 * clear;
    finish.air(air.tint, air.saturation, air.bloom);
    effects.update(dt, at, performance.now() / 1000, camera.getWorldDirection(lookDir));
    townAir.update(dt, at, performance.now() / 1000);
    nature.update(dt);
    if (onJourney) {
      journeyFog.color.copy(air.fog);
      journeyFog.near = air.fogNear;
      journeyFog.far = air.fogFar * 3.2;
      scenery.tintSky(air.fog, air.sky, air.night);
    } else {
      scenery.tintSky(air.sky, air.sky, air.night);
      scenery.update(dt, at, performance.now() / 1000);
      (scene.background as THREE.Color | null)?.copy?.(air.sky);
      if (mapFog instanceof THREE.Fog) {
        mapFog.color.copy(air.sky);
        const haze = atmos?.haze ?? 0; // thicker in the rain and steam, clearer on the mountain
        mapFog.near = THREE.MathUtils.lerp(Math.max(45, air.fogNear + 25), haze > 0 ? 18 : 90, Math.abs(haze));
        mapFog.far = THREE.MathUtils.lerp(Math.max(150, air.fogFar + 70), haze > 0 ? 105 : 260, Math.abs(haze));
      }
    }
  };

  let last = performance.now();
  let counted = 0;
  let facing = 1;
  let raf = 0;
  /**
   * Draws the frame: the water's mirror first (skipped while no water is in view: it would show nowhere), then
   * the frame, its passes sharing one update of the sun's shadow (each pass would otherwise draw it again).
   */
  // A device that draws with its processor takes a good part of a second for a frame, and a press waits for it to end:
  // there, at least as long passes after each frame before the next one (review-36: two seconds for a press on "Start").
  let drew = false; // a frame was drawn since the last one was timed
  let rest = 0; // until when nothing is drawn (ms)
  const resting = () => last < rest;
  const draw = () => {
    if (!ready3d || held() || resting()) return;
    drew = true;
    if (finish.whole) settled = true;
    if (!finish.fades) land?.update(last, [...airy, kappa, yokai].filter((o) => o !== null));
    const scale = MIRROR[finish.quality];
    const open = opening.value;
    opening.value = 0; // (the water shows things whole)
    const water = scale > 0 ? world.inView("water", camera) : [];
    nature.mirror(renderer, scene, camera, !water || water.length ? scale : 0, water);
    opening.value = open;
    const shadows = renderer.shadowMap;
    if (!shadows.enabled || !shadows.autoUpdate) return finish.render();
    shadows.autoUpdate = false;
    shadows.needsUpdate = true;
    try {
      finish.render();
    } finally {
      shadows.autoUpdate = true;
      shadows.needsUpdate = false;
    }
  };
  const frame = (now: number) => {
    const dt = Math.min(0.25, (now - last) / 1000); // slow devices walk at the same pace, in bigger steps
    last = now;
    // What a frame costs, on the element for checking (data-tiles, data-calls, data-triangles, data-bytes).
    if ((counted += dt) > 1) {
      counted = 0;
      const s = world.stats();
      Object.assign(box.dataset, {
        tiles: `${s.tiles}/${s.of}`,
        batches: String(s.batches),
        calls: String(renderer.info.render.calls),
        triangles: String(renderer.info.render.triangles),
        bytes: String(s.bytes),
      });
    }
    renderer.info.reset();
    if (drew && dt > REST_OVER && phase.kind === "map") rest = now + Math.min(1, dt) * 1000;
    if (ready3d && !held() && (drew || !resting())) {
      if (starting) starting(dt);
      else if (open) watch?.(dt); // (timed once everything is drawn)
      else uncover();
    }

    drew = false;

    // Fading through white, between the map and the journey.
    if (phase.kind === "to-journey" || phase.kind === "to-map" || phase.kind === "back") {
      if (phase.kind !== "back" || around) phase.t += dt; // (it stays white until the tiles around are in)
      const f = Math.min(1, phase.t / FADE);
      if (fadeEl.current) fadeEl.current.style.opacity = String(phase.kind === "back" ? 1 - f : f);
      if (f >= 1) {
        if (phase.kind === "to-journey") {
          if (routeReady || phase.t > LEAVE_BY) enterJourney(); // (a slow network: go anyway after a while)
        } else if (phase.kind === "to-map") leaveJourney();
        else phase = { kind: "map" };
      }
    }

    // The journey: at eye level along the road, looking ahead, with petals drifting by.
    if (phase.kind === "journey" || (phase.kind === "to-map" && onJourney)) {
      // A yokai is in the way: the walk waits (and, once you walk on, starts again as the yokai goes).
      const stopped = meetState === "met" || (meetState === "leaving" && leaveFor < 0.5);
      if (phase.kind === "journey") {
        if (!stopped) phase.t += dt;
        // (standing still, it stays white until the talk's shot is found)
        if (fadeEl.current) fadeEl.current.style.opacity = String(still ? (meetState === "waiting" || plan ? 1 : 0) : Math.max(0, 1 - phase.t / FADE));
        if (phase.t >= phase.dur) phase = { kind: "to-map", t: 0 };
      }
      const k = phase.kind === "journey" ? Math.min(1, phase.t / phase.dur) : 1;
      const eased = k * k * (3 - 2 * k);
      const dir = Math.sign(trip.to - trip.from) || 1;
      const uc = trip.from + (trip.to - trip.from) * eased;
      // Halfway to a place, the yokai waiting on the road steps out in front of the kappa.
      if (meetState === "waiting" && phase.kind === "journey" && k >= MEET_AT && waiting) {
        meetState = "met";
        meetFor = still ? MEET_BEAT : 0;
        const um = THREE.MathUtils.clamp(uc + (dir * MEET_AHEAD) / length, 0, 1);
        meetBase.copy(road.getPointAt(um));
        meetAt.copy(meetBase);
        const t = road.getTangentAt(um).multiplyScalar(dir);
        lane.set(-t.z, 0, t.x).normalize();
        aside = 0;
        stepOut();
        planShot(road.getPointAt(THREE.MathUtils.clamp(uc + (dir * (MEET_AHEAD - MEET_GAP)) / length, 0, 1)));
        setMet(waiting);
        setYokaiAction(null);
        setTitle({ place: `${CHARACTERS[waiting.who].name} steps out!`, town: "On the road" });
        setMeeting("out");
      }
      // The meeting: after a beat the kappa walks up to the yokai and the camera glides in behind it; once you walk
      // on it pulls back, and the kappa's extra lead eases away over the rest of the walk.
      let walkingUp = 0;
      if (meetState === "met") {
        if (plan) tryShot(6);
        meetFor = plan ? Math.min(MEET_BEAT, meetFor + dt) : meetFor + dt; // (the beat waits for the shot)
        if (still && !plan) meetFor = MEET_BEAT + GLIDE;
        const g = THREE.MathUtils.clamp((meetFor - MEET_BEAT) / GLIDE, 0, 1);
        shot = g * g * (3 - 2 * g);
        const a = THREE.MathUtils.clamp((meetFor - MEET_BEAT) / (GLIDE * 0.75), 0, 1);
        const was = approach;
        approach = Math.max(0, MEET_AHEAD - KAPPA_LEAD - MEET_GAP) * a * a * (3 - 2 * a);
        aside = a * a * (3 - 2 * a);
        walkingUp = (approach - was) / Math.max(dt, 1e-3);
        if (g >= 1 && !talkOn) {
          talkOn = true;
          setTitle(null);
          setMeeting("talk");
        }
      } else if (meetState === "leaving") {
        leaveFor += dt;
        const g = Math.min(1, leaveFor / PULL_BACK);
        shot = 1 - g * g * (3 - 2 * g);
        if (leaveFor < 0.5) resumeAt = eased;
        approach = easeBack(eased);
        if (g >= 1 && leaveFor > 0.5) {
          meetState = "gone";
          if (yokai) yokai.visible = false;
          setMeeting("no");
          setMet(null);
          if (still) phase = { kind: "to-map", t: 0 };
        }
      } else if (meetState === "gone" && approachFrom > 0) approach = easeBack(eased);
      const ka = THREE.MathUtils.clamp(uc + (dir * (KAPPA_LEAD + approach)) / length, 0, 1);
      // (the kappa's step aside goes with its walk up to the yokai, and back with it)
      const sign = Math.sign(shotSide) || 1;
      const walkedUp = approachFrom || Math.max(1e-3, MEET_AHEAD - KAPPA_LEAD - MEET_GAP);
      const kp = road.getPointAt(ka).addScaledVector(lane, meetState === "waiting" ? 0 : -sign * KAPPA_ASIDE * Math.min(1, approach / walkedUp));
      if (meetState === "met") meetAt.copy(meetBase).addScaledVector(lane, sign * YOKAI_ASIDE * aside);
      const ahead = THREE.MathUtils.clamp(uc + (dir * 9) / length, 0, 1);
      const stride = phase.kind === "journey" && !stopped ? phase.t : 0;
      const eye = road.getPointAt(uc).add(new THREE.Vector3(0, EYE + Math.sin(stride * 8) * 0.03, 0));
      look.lerp(road.getPointAt(ahead).add(new THREE.Vector3(0, EYE - 0.75, 0)), 1 - Math.exp(-dt * 2.5));
      if (shot > 0) {
        // The talk's shot: a little behind the kappa and to its right, looking past it at the yokai.
        const f = meetAt.clone().sub(kp).setY(0);
        const gap = f.length();
        f.normalize();
        const right = new THREE.Vector3(-f.z, 0, f.x);
        const at = kp.clone().addScaledVector(f, -shotBack).addScaledVector(right, shotSide);
        at.y = Math.max(kp.y + SHOT_UP, groundY(at.x, at.z) + 0.8);
        const aim = kp.clone().addScaledVector(f, gap * 0.5).add(new THREE.Vector3(0, 0.85, 0));
        camera.position.copy(eye).lerp(at, shot);
        camera.lookAt(look.clone().lerp(aim, shot));
      } else {
        camera.position.copy(eye);
        camera.lookAt(look);
      }
      aimSun(look);
      breathe(eye, dt, true);
      world.update(dt, eye, REACH_JOURNEY);
      scenery.update(dt, eye, now / 1000);
      if (kappa) {
        // The kappa leads: it walks down the middle of the road just ahead, in the centre of the view.
        const tan = road.getTangentAt(ka).multiplyScalar(dir);
        kappa.position.copy(kp);
        kappa.scale.setScalar(1.15);
        yaw = Math.atan2(tan.x, tan.z);
        if (meetState === "met" && aside > 0) {
          // walking up to the yokai, it turns to face it
          const to = Math.atan2(meetAt.x - kp.x, meetAt.z - kp.z);
          yaw += Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)) * aside;
        }
        kappa.rotation.y = yaw;
        const v = phase.kind === "journey" && !stopped ? (Math.abs(trip.to - trip.from) * length * 6 * k * (1 - k)) / phase.dur : walkingUp;
        setGait(v > 0.15 ? "walk" : "idle", THREE.MathUtils.clamp(v / KAPPA_STRIDE, 0.8, 4));
        mixer?.update(dt);
      }
      if (meetState === "met" || meetState === "leaving") {
        // It hops up onto the road over half a second, facing between you and the kappa; when you walk on it
        // shrinks away in half a second.
        const hop = Math.min(1, meetFor / 0.5);
        const rise = (1 - hop) * (1 - hop) * -0.8;
        const gone = meetState === "leaving" ? Math.min(1, leaveFor / 0.5) : 0;
        const face = kp.clone().lerp(camera.position, 0.4);
        if (yokai && yokaiModel) {
          yokai.position.copy(meetAt).add(new THREE.Vector3(0, rise, 0));
          yokai.rotation.y = Math.atan2(face.x - meetAt.x, face.z - meetAt.z);
          yokai.scale.setScalar(yokaiModel.height * (1 - gone));
          yokai.visible = gone < 1;
          if (yokaiClip !== "appear") yokaiPlay(yokaiTalking.current && yokaiClips.some((c) => c.name === "talk") ? "talk" : "idle");
          yokaiMixer?.update(dt);
        } else if (yokaiEl.current) {
          const feet = screen(meetAt);
          const head = screen(meetAt.clone().add(new THREE.Vector3(0, YOKAI_2D_HEIGHT, 0)));
          const s = THREE.MathUtils.clamp(Math.abs(feet.y - head.y) / YOKAI_BODY, 0.2, 4) * (1 - gone);
          yokaiEl.current.style.visibility = feet.behind || gone >= 1 ? "hidden" : "visible";
          yokaiEl.current.style.transform = `translate(${feet.x - (YOKAI_W / 2) * s}px, ${feet.y - YOKAI_FEET_Y * s}px) scale(${s})`;
        }
        // The talk's bubbles: over the yokai's head and over the kappa's, kept on the screen.
        const bubbleAt = (el: HTMLDivElement | null, p: THREE.Vector3) => {
          if (!el) return;
          const q = screen(p);
          const w = box.clientWidth;
          const h = box.clientHeight;
          // (on a phone held sideways there is no height to spare: the bubble goes beside the buttons, not under them)
          const flat = h <= 480 && w > h;
          const half = ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) / 2;
          const x = flat
            ? THREE.MathUtils.clamp(q.x, half + 12, Math.max(half + 12, w - half - 140))
            : THREE.MathUtils.clamp(q.x, Math.min(w / 2, 170), Math.max(w / 2, w - 170));
          // (a bubble's bottom: low enough that the whole bubble is under the talk's buttons, top right at 9vh + 12px,
          // 40px tall, however many lines it has; review of N4's town 7)
          const tall = (el.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
          const below = flat ? 12 + tall : h * 0.09 + 12 + 40 + 8 + tall;
          const y = flat ? below : THREE.MathUtils.clamp(q.y, Math.max(h * 0.09 + 120, below), Math.max(h * 0.62, below));
          el.style.visibility = talkOn && !q.behind ? "visible" : "hidden";
          el.style.transform = `translate(${x}px, ${y}px)`;
        };
        bubbleAt(themAnchor.current, meetAt.clone().add(new THREE.Vector3(0, (yokai && yokaiModel ? yokaiModel.height : YOKAI_2D_HEIGHT * 0.85) + 0.2, 0)));
        bubbleAt(youAnchor.current, kp.clone().add(new THREE.Vector3(0, 1.15 + 0.25, 0)));
      }
      draw();
      raf = requestAnimationFrame(safeFrame);
      return;
    }

    // Walk along the road towards the target place.
    if (u !== target && around) {
      const step = (speed * dt) / length;
      u = Math.abs(target - u) <= step ? target : u + Math.sign(target - u) * step;
      if (u === target) {
        setWalking(false);
        speed = WALK_SPEED;
      }
    }
    const at = road.getPointAt(u);
    blob.position.set(at.x, at.y + 0.03, at.z);
    clearing.at.value.set(at.x, at.y + KAPPA_HEIGHT / 2, at.z);
    clearing.on.value = 1;
    opening.value = KAPPA_HEIGHT / 2;
    if (kappa) {
      kappa.position.copy(at);
      kappa.scale.setScalar(KAPPA_MAP_SCALE);
      if (u !== target && around) {
        const tan = road.getTangentAt(u).multiplyScalar(Math.sign(target - u));
        turnTo(Math.atan2(tan.x, tan.z), dt);
        setGait("walk", speed / (KAPPA_STRIDE * KAPPA_MAP_SCALE));
      } else {
        turnTo(0, dt * 0.5); // at rest it turns to face you
        setGait("idle");
        kappaRests(dt);
      }
      kappa.rotation.y = yaw;
      mixer?.update(dt);
    }

    // The camera follows the kappa from above and in front.
    // (a drag or a step back made before the tiles around are in is kept, and the view goes there when they are)
    const want = around ? at.clone().add(pan) : at.clone();
    const back = around ? distance : Math.min(distance, 1);
    if (around && (pan.x !== 0 || pan.z !== 0)) want.y = groundY(want.x, want.z);
    focus.lerp(want, 1 - Math.exp(-dt * 3));
    const eye = focus.clone().add(new THREE.Vector3(0, 19 * back, 24 * back));
    camera.position.lerp(eye, 1 - Math.exp(-dt * 3));
    camera.lookAt(focus);
    aimSun(focus);
    breathe(focus, dt, false);
    widen(dt);
    if (!held()) world.update(dt, focus, reach);
    draw();

    // The HTML on top: the kappa, the places and the towns.
    const feet = screen(at);
    const head = screen(at.clone().add(new THREE.Vector3(0, KAPPA_HEIGHT, 0)));
    const s = Math.max(0.2, Math.abs(feet.y - head.y) / KAPPA_BODY);
    if (u !== target) {
      const ahead = screen(road.getPointAt(THREE.MathUtils.clamp(u + Math.sign(target - u) * 0.01, 0, 1)));
      if (Math.abs(ahead.x - feet.x) > 0.5) facing = ahead.x > feet.x ? 1 : -1;
    }
    if (kappaEl.current && !kappa3d) {
      kappaEl.current.style.visibility = "visible";
      kappaEl.current.style.transform = `translate(${feet.x - (KAPPA_W / 2) * s}px, ${feet.y - KAPPA_FEET_Y * s}px) scale(${s})`;
    }
    if (kappaFlip.current) kappaFlip.current.style.transform = `scaleX(${facing})`;
    const marks = placeAt.map((p, i) => {
      // The place the kappa stands on is under its feet: its marker floats over the kappa's head instead.
      const under = Math.abs(region.places[i].t - u) < 0.006;
      const q = screen(under ? p.clone().add(new THREE.Vector3(0, KAPPA_HEIGHT + 1.3, 0)) : p);
      return { ...q, under, r: (markerEls.current[i]?.offsetWidth ?? 0) / 2 };
    });
    // The other squares' markers stay off it (its own goes over its head, below; one behind the camera is not drawn).
    const others = marks.filter((q) => !q.under && !q.behind);
    const wasAside = others.map((q) => asides[marks.indexOf(q)]);
    const cleared = clearKappa(others, { x: head.x, head: head.y, feet: feet.y }, size.w, wasAside);
    // (each glides there: which one goes past which can change from one frame to the next as the kappa walks)
    marks.forEach((q, i) => {
      const k = others.indexOf(q);
      asides[i] = cleared.sides[k] ?? 0;
      if (k < 0) return delete makeWay[i];
      const { x } = q;
      makeWay[i] = glide(makeWay[i], cleared.markers[k].x - x, dt, (aside) => {
        // (only one already on its side of the kappa: one that changes sides goes past it as it glides)
        const out = asides[i] * (x + aside - head.x);
        return out > 0 && out < cleared.rooms[k] ? asides[i] * (cleared.rooms[k] - out) : 0;
      });
      q.x += makeWay[i]!;
    });
    marks.forEach((q, i) => {
      const el = markerEls.current[i];
      if (!el) return;
      if (q.under) {
        const over = overHead(q, { head: head.y, feet: feet.y }, others, size.w, markSide);
        markSide = over.side;
        q.x = over.x;
        q.y = over.y;
      }
      pin(el, q);
      el.style.visibility = "visible";
    });
    const hint = nextHint.current;
    if (hint) {
      const ni = nextIdx.current;
      const p = ni >= 0 && u === target && phase.kind === "map" ? placeAt[ni] : undefined;
      const q = p ? screen(p) : undefined;
      const w = box.clientWidth;
      const h = box.clientHeight;
      const off = !!q && (q.behind || q.x < 24 || q.x > w - 24 || q.y < 24 || q.y > h - 24);
      hint.style.visibility = off ? "visible" : "hidden";
      if (q && off) {
        // Behind the camera, the projection is mirrored: its side is the other one.
        const right = q.behind ? q.x < w / 2 : q.x > w / 2;
        const y = THREE.MathUtils.clamp(q.behind ? h / 2 : q.y, h * 0.22, h * 0.6);
        hint.style.transform = right ? `translate(${w - 12}px, ${y}px) translate(-100%, -50%)` : `translate(12px, ${y}px) translate(0, -50%)`;
        if (nextArrow.current.left) nextArrow.current.left.style.display = right ? "none" : "";
        if (nextArrow.current.right) nextArrow.current.right.style.display = right ? "" : "none";
      }
    }
    if (exitEl.current && exitAt) {
      pin(exitEl.current, screen(exitAt));
      exitEl.current.style.visibility = Math.abs(region.exit!.t - u) < 0.006 ? "hidden" : "visible";
    }
    raf = requestAnimationFrame(safeFrame);
  };
  // A failing frame is reported, and the next one still comes.
  const safeFrame = (now: number) => {
    try {
      frame(now);
    } catch (e) {
      console.error("journey map frame failed", e);
      raf = requestAnimationFrame(safeFrame);
    }
  };
  raf = requestAnimationFrame(safeFrame);

  return () => {
    left = true;
    baking();
    cancelAnimationFrame(raf);
    ro.disconnect();
    box.removeEventListener("pointerdown", down);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    box.removeEventListener("wheel", wheel);
    clearTimeout(retry);
    renderer.domElement.removeEventListener("webglcontextlost", cardTaken);
    renderer.domElement.removeEventListener("webglcontextrestored", cardBack);
    if (whole && open) leaving(regionId);
    const leave = whole ? keepRenderer : dropRenderer;
    leave(renderer, () => {
      shown(); // (left before it was drawn: the visit before this one is still held)
      freeScene(scene);
      world.dispose();
      finish.dispose();
      land?.dispose();
      nature.dispose();
      sky.dispose();
      sun.dispose();
    });
  };
}
