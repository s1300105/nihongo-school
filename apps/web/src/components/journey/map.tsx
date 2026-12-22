"use client";

import { ArrowLeft, ArrowRight, Check, Lock, LogOut, Map as MapIcon, MoreHorizontal, Play, Star, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { btn } from "@/components/game/ui";
import { Mascot, prefetchMascot } from "@/components/mascot";
import { RoadTalk } from "@/components/play/call";
import type { ScriptGateData } from "@/components/play/script";
import type { Reward } from "@/lib/game";
import type { GlossEntry } from "@/lib/glossary";
import type { BuiltCall } from "@/lib/syllabus/content";
import type { Introduction as Introduced } from "@/lib/friends";
import { GATES, TOWNS, type BuiltRank, type Stop, townOfMap } from "@/lib/journey";
import { CHARACTERS, type CharacterId, type YokaiAction, type YokaiId } from "@/lib/mascot";
import { YOKAI_2D_HEIGHT, YOKAI_MODELS } from "@/lib/yokai";
import { townMovie } from "@/lib/movies";
import { ARRIVALS } from "@/lib/speech";
import { RegionOverview } from "./overview";
import { beginTrip, endTrip, TownMovie, tripInto, tripOver } from "./town-movie";
import { ArrivalGreeting } from "./arrival";
import { Introduction } from "./introduction";
import { adapt, createLook, type Quality, savedQuality, skyEnvironment, startUp } from "./look";
import { type Atmos, buildAir, dressForAtmos, sunOffset } from "./atmos";
import { clearing } from "./clearing";
import { buildEffects } from "./effects";
import { easeAir, groundDetail, moodAt, newAir, type Mood, type Zone } from "./mood";
import { createNature } from "./nature";
import { bakeAhead, dressMaterial } from "./surfaces";
import { buildScenery, HORIZON } from "./scenery";
import { pageHeld, whenFree } from "./hold";
import { dropRenderer, freeScene, keepRenderer, loadRegion, takeRenderer } from "./stay";
import { createWorld, type TileInfo } from "./world";

/** A region as tools/world/build.py writes it: the road (x, y, z in metres), its towns and its places, and
 * the files of its model (tiles, loaded by distance, and the kit of trees, grass and rocks). */
type Region = {
  road: [number, number, number][];
  towns: { id: string; name: string; host: CharacterId; at: [number, number] }[];
  places: { town: string; name: string; t: number }[];
  size: [number, number];
  zones?: Zone[];
  tiles: TileInfo[];
  kit: string;
  /** A town on its own (tools/world/<region>-<town>.json): its name and place in the region. Its "towns" are
   * then its areas. */
  title?: { name: string; number: number; of: number } | null;
  /** Where the road leaves a town for the next one. */
  exit?: { name: string; next: string; t: number } | null;
  rim?: { h: number } | null;
  openings?: [number, number][];
  /** The town's own air between its areas (a clear spring day if none). */
  mood?: Mood | null;
  /** Weather over the whole town: "rain" (soft rain with bright spells and a rainbow). */
  weather?: string | null;
  /** The town's own hour and weather: sun, sky, land, hues, wind, wetness, grade, haze, what moves in its air. */
  atmos?: Atmos | null;
};

const SKY = "#e6f0ea"; // a soft spring haze
const WALK_SPEED = 1.5; // metres a second
const ARRIVE_SPEED = 2.6; // the kappa's walk on the map after the journey: a little brisker
const EYE = 1.5; // eye height on the journey, in metres
const FADE = 0.45; // seconds to fade through white between the map and the journey
// How far around where you look the region's tiles are loaded (metres from a tile's edge): on the map, a
// little more than the view; on the journey, far into the haze.
const REACH_MAP = 50;
const REACH_JOURNEY = 80;
/** How big a picture the water mirrors the world in, of the frame's size, at each quality (none at low). */
const MIRROR: Record<Quality, number> = { high: 0.5, medium: 0.35, low: 0 };
// The 3D kappa (public/world/kappa.glb) is 1 m tall; on the map it stands larger, like a game piece.
const KAPPA_MAP_SCALE = 2.3;
const KAPPA_STRIDE = 0.48; // metres its walk covers per second at normal speed (see the handoff)
const KAPPA_HEIGHT = 2.6; // how tall the kappa looks in the world, in metres (larger than life, like a game piece)
// The kappa's Rive artboard is 480 × 390 with its feet at (240, 352); drawn 150 px wide here.
const KAPPA_W = 150;
const KAPPA_FEET_Y = (KAPPA_W * 390) / 480 * (352 / 390);
const KAPPA_BODY = (KAPPA_W * 390) / 480 * 0.8;
// A yokai met on the road, drawn in 2D until it has a 3D model (lib/yokai.ts): the same artboard as the kappa's.
const YOKAI_W = 220;
/** Close up in a talk the yokai is scaled up to about 1.7 times YOKAI_W: its clips are picked for that size (the 480 file). */
const YOKAI_ZOOM = 1.75;
/** The moves a yokai on the road uses: it pops out surprised, waves, then nods or thinks as the talk goes. */
const MEET_MOVES: readonly YokaiAction[] = ["surprise", "wave", "idle", "nod", "think"];
const YOKAI_FEET_Y = (YOKAI_W * 390) / 480 * (352 / 390);
const YOKAI_BODY = (YOKAI_W * 390) / 480 * 0.8;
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
/** How long the graphics card may be away before the town is shown as a list (milliseconds). */
const CARD_WAIT = 3000;
const GLIDE = 2.4;
const PULL_BACK = 1.4;
/** To talk, the two of them stand a little apart across the road (metres), so that from behind the kappa both are
 * seen: the yokai steps towards the camera's side, the kappa away from it. */
const YOKAI_ASIDE = 0.7;
const KAPPA_ASIDE = 0.35;

/** A yokai waiting on the road (docs/ゲームと学び方.md): the next walk stops halfway, it steps out, the camera comes
 * in close behind the kappa and the two of them talk there on the map. */
export type MeetOnRoad = {
  who: YokaiId;
  call: BuiltCall;
  place: string;
  /** The same talk on a page of its own, for a device that cannot draw the map. */
  href: string;
  gate: ScriptGateData | null;
  glossary: GlossEntry[];
  finish: (said: number, total: number) => Promise<Reward | { error: string }>;
};

type State = Stop["state"];

/**
 * The journey map: a region in 3D (made in Blender, tools/world), with the kappa walking along its road to the
 * place you pick. Picking a place first plays the journey there at eye level, full screen (the road, the far
 * mountains, drifting petals), then back on the map the kappa walks there. A prototype: progress is made up
 * (`done` places finished, the next one current).
 */

const placeKey = (regionId: string) => `journey-at:${regionId}`;
/** Set once the town's yokai has been introduced on this device. */
const introKey = (regionId: string) => `yokai-intro:${regionId}`;
/** The place last gone into on this device, if it is one of the town's and open. */
function rememberedPlace(regionId: string, stops: Stop[]): number | null {
  const saved = Number(window.localStorage.getItem(placeKey(regionId)) ?? NaN);
  return Number.isInteger(saved) && stops[saved] && stops[saved].state !== "locked" ? saved : null;
}

type Phase =
  | { kind: "map" }
  | { kind: "to-journey"; t: number }
  | { kind: "journey"; t: number; dur: number; titled: boolean }
  | { kind: "to-map"; t: number }
  | { kind: "back"; t: number };
export function JourneyMap({
  region: regionId,
  done = 4,
  kappa3d = true,
  quality: forced,
  arrive = false,
  stops,
  exitOpen,
  openAll = false,
  linkBase = "/home?town=",
  meet,
  intro = null,
  passed = [],
  showJourney = false,
  walkingRank,
  walkingAt,
  openRanks,
}: {
  /** The region the student walks now (lib/journey.ts walkingRank); left out, this town's. */
  walkingRank?: BuiltRank;
  /** The town reached in that region (for the overview, when this town is not there). */
  walkingAt?: number;
  /** The built regions with lessons in (the journey's overview opens their towns); left out, this town's. */
  openRanks?: readonly string[];
  /** The ranks whose gate the student has passed (the journey's overview). */
  passed?: readonly string[];
  /** Open on the whole journey (the overview's Journey view): after passing a gate. */
  showJourney?: boolean;
  region: string;
  done?: number;
  kappa3d?: boolean;
  /** Just come from the town before: play the clip of the trip (if the town has one, lib/movies.ts; carried on if it
   * began on the page before), then the kappa stands at the town's first place. */
  arrive?: boolean;
  /** What each place holds (the home: its lessons and progress). Left out, a made-up preview
   * where the first `done` places are done. */
  stops?: Stop[];
  /** Whether the town's way out is open (by default: once all its places are done). */
  exitOpen?: boolean;
  /** Every town that is built can be visited from the region's map (an admin). */
  openAll?: boolean;
  /** Where a town's map is: this and its map's name (the home: "/home?town="). */
  linkBase?: string;
  /** Leave out to pick it from how fast the device draws. */
  quality?: Quality;
  /** A yokai waiting on the road: the next walk to a place stops halfway for it. */
  meet?: MeetOnRoad | null;
  /** The yokai to introduce, the first time this town is opened on this device (lib/friends.ts introductionOf). */
  intro?: Introduced | null;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null); // (holds the canvas, which outlives a visit: ./stay)
  const kappaEl = useRef<HTMLDivElement>(null);
  const kappaFlip = useRef<HTMLDivElement>(null);
  const markerEls = useRef<(HTMLButtonElement | null)[]>([]);
  // The place to go on to, when the one picked is done and that next place is off the screen: a button at the map's
  // edge points the way (its name, and an arrow to its side).
  const nextHint = useRef<HTMLButtonElement | null>(null);
  const nextArrow = useRef<{ left: SVGSVGElement | null; right: SVGSVGElement | null }>({ left: null, right: null });
  const nextIdx = useRef(-1);
  const exitEl = useRef<HTMLButtonElement>(null);
  const townEls = useRef<(HTMLDivElement | null)[]>([]);
  const goTo = useRef<(i: number) => void>(() => {});
  const skip = useRef<() => void>(() => {});
  const fadeEl = useRef<HTMLDivElement>(null);
  const yokaiEl = useRef<HTMLDivElement>(null);
  const meetRef = useRef(meet);
  meetRef.current = meet;
  const walkOn = useRef<() => void>(() => {});
  const themAnchor = useRef<HTMLDivElement>(null);
  const youAnchor = useRef<HTMLDivElement>(null);
  const yokaiTalking = useRef(false);
  // A yokai on the road: it has stepped out ("out"), the camera is in and you talk ("talk"), or you walk on ("leaving").
  const [meeting, setMeeting] = useState<"no" | "out" | "talk" | "leaving">("no");
  const [met, setMet] = useState<MeetOnRoad | null>(null); // (kept: the page may drop it once the talk is saved)
  const [yokaiAction, setYokaiAction] = useState<YokaiAction | null>(null);
  const onTalkAction = useCallback((a: YokaiAction, talking: boolean) => {
    setYokaiAction(a);
    yokaiTalking.current = talking;
  }, []);
  const [journey, setJourney] = useState(false);
  const [title, setTitle] = useState<{ place: string; town: string } | null>(null);
  const [region, setRegion] = useState<Region | null>(null);
  // the place you are at: the current one (else the first not done, else the last: by the way out)
  const firstOpen = stops ? stops.findIndex((x) => x.state === "current") : -1;
  const startAt = stops
    ? firstOpen >= 0
      ? firstOpen
      : stops.some((x) => x.state !== "done")
        ? stops.findIndex((x) => x.state !== "done")
        : Math.max(0, stops.length - 1)
    : done;
  const [selected, setSelected] = useState(startAt);
  const [keyed, setKeyed] = useState(-1); // the place whose marker the keyboard is on
  const stopsRef = useRef(stops);
  stopsRef.current = stops;
  // The place last gone into (remembered on this device) is known before the map is in, so the card to start its next
  // lesson, which does not wait for the map, is about the right place from the start.
  useLayoutEffect(() => {
    const at = stopsRef.current && !arrive ? rememberedPlace(regionId, stopsRef.current) : null;
    if (at !== null) setSelected(at);
  }, [regionId, arrive]);
  const [walking, setWalking] = useState(false);
  const [ready, setReady] = useState(false);
  // The device cannot draw in 3D (or stopped being able to): the town is a list of its places instead (PlaceList).
  const [noMap, setNoMap] = useState(false);
  // A phone may take the graphics card back from the page at any time: the map is made anew once it is given back.
  const [card, setCard] = useState<"held" | "taken" | "back">("held");
  const [built, setBuilt] = useState(0); // how many times it was made anew
  useEffect(() => {
    // (on the road the walk, and the talk there, go on to their end without the picture)
    if (card === "held" || journey || noMap) return;
    if (card === "back") {
      setCard("held");
      setReady(false);
      setWalking(false);
      setBuilt((n) => n + 1);
      return;
    }
    // Not given back while the student looks on: the list.
    let t = 0;
    const wait = () => {
      clearTimeout(t);
      if (!document.hidden) t = window.setTimeout(() => setNoMap(true), CARD_WAIT);
    };
    wait();
    document.addEventListener("visibilitychange", wait);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", wait);
    };
  }, [card, journey, noMap]);
  // A yokai waits on the road: once the map is up, fetch the few clips it steps out and talks with (low priority,
  // a few hundred KB), so it moves the moment it appears instead of standing as a still while a clip loads.
  const meetWho = meet?.who;
  // Its 3D model did not load (lib/yokai.ts): it is drawn in 2D instead, so it never goes missing from the road.
  const [yokaiIn2D, setYokaiIn2D] = useState(false);
  const yokaiIs3D = (who: YokaiId) => !!YOKAI_MODELS[who] && !yokaiIn2D;
  useEffect(() => {
    if (!ready || !meetWho || (YOKAI_MODELS[meetWho] && !yokaiIn2D)) return;
    const t = setTimeout(() => prefetchMascot(meetWho, MEET_MOVES, YOKAI_W * YOKAI_ZOOM), 1500);
    return () => clearTimeout(t);
  }, [ready, meetWho, yokaiIn2D]);
  const [overview, setOverview] = useState(showJourney); // the region's 2D map
  const [overviewOn, setOverviewOn] = useState<"region" | "journey">(showJourney ? "journey" : "region");
  // Arriving from the town before: the clip of the trip plays over everything while the map loads behind it (carried
  // on from where it was, if it began on the page before), and once both are done (whichever comes last) the kappa
  // is at the town's first place.
  // This town's region (N5 if the map is not one of the journey's, as in a preview).
  const rank: BuiltRank = townOfMap(regionId)?.rank ?? "n5";
  const arrivalTown = arrive ? townOfMap(regionId) : undefined;
  // The host's welcome and the clip of the trip are chosen by the town's rank and number (lib/speech.ts ARRIVALS,
  // lib/movies.ts).
  const welcome = arrivalTown && ARRIVALS[arrivalTown.rank][arrivalTown.number] ? arrivalTown : undefined;
  const movie = arrivalTown ? townMovie(arrivalTown.rank, arrivalTown.number) : undefined;
  const [carried] = useState(() => (arrive ? tripInto(regionId) : null));
  const [playingMovie, setPlayingMovie] = useState(!!movie && !carried?.over);
  const movieOver = useRef(!movie || !!carried?.over);
  const arrived = useRef<(() => void) | null>(null);
  // Once arrived, the town's host says welcome (towns with lines; lib/speech.ts ARRIVALS).
  const [greeting, setGreeting] = useState(false);
  const greet = useRef(() => {});
  greet.current = () => {
    if (welcome) setGreeting(true);
    else introduce();
  };
  // Then the town's yokai is introduced, once (a town opened without the trip there: at once, before the map is in).
  const [introducing, setIntroducing] = useState(false);
  const introduce = () => {
    if (intro && !window.localStorage.getItem(introKey(regionId))) setIntroducing(true);
  };
  const introduceRef = useRef(introduce);
  introduceRef.current = introduce;
  useLayoutEffect(() => {
    if (!arrive) introduceRef.current();
  }, [regionId, arrive]);
  const introDone = () => {
    window.localStorage.setItem(introKey(regionId), "1");
    setIntroducing(false);
  };
  // Where the keyboard goes when an introduction or a walk is over (what it was on is gone): the lesson to start here.
  const adrift = useRef(false);
  useEffect(() => {
    if (journey || introducing || greeting) {
      adrift.current = true;
      return;
    }
    if (walking || !adrift.current) return;
    adrift.current = false;
    if (document.activeElement !== document.body) return;
    (canvas.current?.parentElement?.querySelector<HTMLElement>("[data-start]") ?? markerEls.current[selected])?.focus({ preventScroll: true });
  }, [journey, introducing, greeting, walking, selected]);
  const closeOverview = () => {
    setOverview(false);
    const url = new URL(window.location.href);
    if (!url.searchParams.has("journey")) return;
    url.searchParams.delete("journey");
    window.history.replaceState(window.history.state, "", url);
  };
  const endMovie = () => {
    movieOver.current = true;
    setPlayingMovie(false);
    endTrip();
    // A reload does not play the trip again.
    const url = new URL(window.location.href);
    url.searchParams.delete("arrive");
    window.history.replaceState(window.history.state, "", url);
    arrived.current?.();
  };

  useEffect(() => {
    let live = true;
    let again = 0;
    const get = () =>
      loadRegion<Region>(regionId).then(
        async (r) => {
          await whenFree(pageHeld, () => !live);
          setRegion(r); // (the map is built)
        },
        (e) => {
          console.error("journey map: the region's description did not load; trying again", e);
          if (live) again = window.setTimeout(get, 3000);
        },
      );
    void get();
    return () => {
      live = false;
      clearTimeout(again);
    };
  }, [regionId]);

  const stateOf = (i: number): State => (stops ? (stops[i]?.state ?? "soon") : i < done ? "done" : i === done ? "current" : "locked");
  // The place to go on to once the one picked is done: the current one, else the first open one not yet done.
  const nextPlace = (() => {
    if (!region || stateOf(selected) !== "done") return -1;
    const all = region.places.map((_, i) => i).filter((i) => i !== selected);
    return all.find((i) => stateOf(i) === "current") ?? all.find((i) => stateOf(i) === "open") ?? -1;
  })();
  nextIdx.current = nextPlace;

  useEffect(() => {
    if (!region || !canvas.current || !wrap.current) return;
    const box = wrap.current;
    /** The town can be seen: after the trip here (if there was one, and once its clip is over), the host's welcome. */
    const inTown = () => {
      if (!arrive) return;
      arrived.current = () => {
        arrived.current = null;
        endTrip();
        greet.current();
      };
      if (movieOver.current) arrived.current();
    };
    let taken: ReturnType<typeof takeRenderer> | null = null;
    try {
      if (!noMap) taken = takeRenderer(canvas.current);
    } catch (e) {
      console.warn("journey map: no 3D on this device; the places are listed instead", e);
      setNoMap(true); // (and this runs again)
      return;
    }
    if (!taken) {
      goTo.current = (i) => {
        if (stopsRef.current) window.localStorage.setItem(placeKey(regionId), String(i));
      };
      setWalking(false);
      setReady(true);
      inTown();
      return;
    }
    const { renderer, shown } = taken;
    let whole = true; // (once the card was taken back, what it held is gone: this renderer is not kept)
    const cardTaken = () => {
      whole = false;
      setCard("taken");
    };
    const cardBack = () => setCard("back");
    renderer.domElement.addEventListener("webglcontextlost", cardTaken);
    renderer.domElement.addEventListener("webglcontextrestored", cardBack);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
    const finish = createLook(renderer, scene, camera, airy);
    finish.look(atmos?.contrast ?? 1, atmos?.vignette ?? 0.28);
    const first = forced ?? savedQuality();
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
      base: `/world/${regionId}`,
      tiles: region.tiles,
      kit: region.kit,
      scene,
      dress: (mesh) => {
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
      },
      release: (mesh) => {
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
    const townAt = region.towns.map((t) => {
      const near = placeAt
        .filter((_, i) => region.places[i].town === t.id)
        .reduce((a, b) => a.add(b), new THREE.Vector3());
      const n = region.places.filter((p) => p.town === t.id).length || 1;
      return new THREE.Vector3(t.at[0], near.y / n + 3.2, t.at[1]);
    });

    // The 3D kappa, with its idle and walk.
    let kappa: THREE.Object3D | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    let gait: { idle?: THREE.AnimationAction; walk?: THREE.AnimationAction; on: "idle" | "walk" } = { on: "idle" };
    let yaw = 0;
    if (kappa3d) {
      // Packed with meshopt like the map's tiles (tools/world/pack-kappa.sh).
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load("/world/kappa.glb", (gltf) => {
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
        scene.add(kappa);
      });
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
      if (gait.on === on) return;
      const from = on === "walk" ? gait.idle : gait.walk;
      const to = on === "walk" ? gait.walk : gait.idle;
      to?.reset().fadeIn(0.2).play();
      from?.fadeOut(0.2);
      gait.on = on;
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
    const atKey = placeKey(regionId);
    const saved = stopsRef.current ? rememberedPlace(regionId, stopsRef.current) : null;
    const at = saved ?? startAt;
    if (arrive) {
      // just arrived: at the town's first place (no walk in from the entrance)
      setSelected(0);
      if (stopsRef.current) window.localStorage.setItem(atKey, "0");
    } else if (saved !== null) setSelected(saved);
    let u = region.places[arrive ? 0 : Math.min(at, region.places.length - 1)]?.t ?? 0;
    let target = u;
    let speed = WALK_SPEED;
    let phase: Phase = { kind: "map" };
    let trip = { from: u, to: u, place: 0 };
    // With reduced motion the camera does not travel: a meeting on the road opens with the two of you standing
    // there, and after it you are at the place.
    let still = false;
    const look = new THREE.Vector3();
    const focus = road.getPointAt(u).clone();
    // The map shows once the tiles around the kappa are in and their shaders are made; the rest come as you look
    // around. Nothing is drawn before that (a frame of bare fields costs as much as a whole one, and holds up the
    // tiles behind it).
    camera.position.copy(focus).add(new THREE.Vector3(0, 19, 24));
    const firstLoad = () =>
      world.want([focus], REACH_MAP, baking).then(free).then(() => finish.warm()).then(free).then(
        () => {
          ready3d = true; // the next frame is drawn
          requestAnimationFrame(() => {
            setReady(true); // ... and shown
            shown();
          });
          inTown();
        },
        (e) => {
          console.error("journey map: the region did not load; trying again", e);
          retry = window.setTimeout(firstLoad, 3000);
        },
      );
    let retry = 0;
    const baking = bakeAhead(held);
    void firstLoad();
    const pan = new THREE.Vector3();
    let distance = 1;
    goTo.current = (i: number) => {
      const to = region.places[i].t;
      if (stopsRef.current) window.localStorage.setItem(atKey, String(i));
      pan.set(0, 0, 0);
      if (Math.abs(to - u) < 1e-4 || phase.kind !== "map") return;
      still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (still && meetState !== "waiting") {
        // no walk along the road and none on the map: a fade, and the kappa is there
        u = target = to;
        focus.copy(road.getPointAt(u));
        camera.position.copy(focus).add(new THREE.Vector3(0, 19 * distance, 24 * distance));
        phase = { kind: "back", t: 0 };
        return;
      }
      trip = { from: u, to, place: i };
      phase = { kind: "to-journey", t: 0 };
      // the tiles along the way, loaded while the screen fades (it stays white until they are in)
      routeReady = false;
      const along: THREE.Vector3[] = [];
      const steps = Math.max(2, Math.ceil((Math.abs(to - u) * length) / 8));
      for (let k = 0; k <= steps; k++) along.push(road.getPointAt(u + ((to - u) * k) / steps));
      const go = () => (routeReady = true); // (if some fail to load, the journey goes on without them)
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
      scene.background = null;
      scene.fog = journeyFog;
      camera.fov = 58;
      camera.updateProjectionMatrix();
      finish.journey(true, 4.9);
      const metres = Math.abs(trip.to - trip.from) * length;
      phase = { kind: "journey", t: 0, dur: THREE.MathUtils.clamp(metres / 4.5, 4.5, 10), titled: false };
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
      u = still ? trip.to : trip.from;
      target = trip.to;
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
    const draw = () => {
      if (!ready3d || held()) return;
      const scale = MIRROR[finish.quality];
      nature.mirror(renderer, scene, camera, scale > 0 && world.inView("water", camera) ? scale : 0);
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
      if (ready3d && !held()) {
        if (starting) starting(dt);
        else if (finish.settle(dt)) watch?.(dt); // (timed once everything is drawn)
      }

      // Fading through white, between the map and the journey.
      if (phase.kind === "to-journey" || phase.kind === "to-map" || phase.kind === "back") {
        phase.t += dt;
        const f = Math.min(1, phase.t / FADE);
        if (fadeEl.current) fadeEl.current.style.opacity = String(phase.kind === "back" ? 1 - f : f);
        if (f >= 1) {
          if (phase.kind === "to-journey") {
            if (routeReady || phase.t > 6) enterJourney(); // (a slow network: go anyway after a while)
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
          if (phase.t > phase.dur - 1.9 && !phase.titled) {
            phase.titled = true;
            const p = region.places[trip.place];
            const town = region.towns.find((t) => t.id === p.town);
            setTitle({ place: stopsRef.current?.[trip.place]?.name ?? p.name, town: town?.name ?? "" });
          }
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
      if (u !== target) {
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
      if (kappa) {
        kappa.position.copy(at);
        kappa.scale.setScalar(KAPPA_MAP_SCALE);
        if (u !== target) {
          const tan = road.getTangentAt(u).multiplyScalar(Math.sign(target - u));
          turnTo(Math.atan2(tan.x, tan.z), dt);
          setGait("walk", speed / (KAPPA_STRIDE * KAPPA_MAP_SCALE));
        } else {
          turnTo(0, dt * 0.5); // at rest it turns to face you
          setGait("idle");
        }
        kappa.rotation.y = yaw;
        mixer?.update(dt);
      }

      // The camera follows the kappa from above and in front.
      const want = at.clone().add(pan);
      if (pan.x !== 0 || pan.z !== 0) want.y = groundY(want.x, want.z);
      focus.lerp(want, 1 - Math.exp(-dt * 3));
      const eye = focus.clone().add(new THREE.Vector3(0, 19 * distance, 24 * distance));
      camera.position.lerp(eye, 1 - Math.exp(-dt * 3));
      camera.lookAt(focus);
      aimSun(focus);
      breathe(focus, dt, false);
      if (!held()) world.update(dt, focus, REACH_MAP);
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
      placeAt.forEach((p, i) => {
        const el = markerEls.current[i];
        if (!el) return;
        // The place the kappa stands on is under its feet: its marker floats over the kappa's head instead.
        const under = Math.abs(region.places[i].t - u) < 0.006;
        const q = screen(under ? p.clone().add(new THREE.Vector3(0, KAPPA_HEIGHT + 0.9, 0)) : p);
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
      townAt.forEach((p, i) => {
        const el = townEls.current[i];
        if (!el) return;
        const q = screen(p);
        el.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, -100%)`;
        el.style.visibility = q.behind ? "hidden" : "visible";
      });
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
      const leave = whole ? keepRenderer : dropRenderer;
      leave(renderer, () => {
        shown(); // (left before it was drawn: the visit before this one is still held)
        freeScene(scene);
        world.dispose();
        finish.dispose();
        nature.dispose();
        sky.dispose();
        sun.dispose();
      });
    };
  }, [region, regionId, startAt, kappa3d, forced, arrive, noMap, built]);

  const choose = (i: number) => {
    if (stateOf(i) === "locked") return;
    setSelected(i);
    goTo.current(i);
  };
  const progressOf = (i: number) => {
    const ls = stops?.[i]?.lessons;
    return ls?.length ? `, ${ls.filter((x) => x.status === "done").length} of ${ls.length} lessons done` : "";
  };
  const allDone = exitOpen ?? (region ? (stops ? stops.every((x) => x.state === "done") : done >= region.places.length) : false);
  const nextTown = region?.title ? TOWNS[rank].find((t) => t.number === region.title!.number + 1) : undefined;
  // The last town's way out is the region's gate (N5: the Spring Gate), where the tengu gives the test to leave it
  // (docs/ゲームと学び方.md, 関所). A gate not built yet is shown as coming.
  const atGate = !!region?.title && region.title.number === region.title.of && !nextTown;
  const gate = GATES[rank];
  // Every place done: a card to the next town (the gate, in the last town). Going there starts the clip of the trip at
  // once, here, while the next town's page loads behind it; that page carries it on and puts the kappa at its first
  // place (no walk to the way out, nor in from the entrance).
  const townDone = region ? (stops ? stops.length > 0 && stops.every((x) => x.state === "done") : done >= region.places.length) : false;
  const nextHref = nextTown?.map ? `${linkBase}${nextTown.map}${stops ? "" : "&done=0"}&arrive=1` : null;
  const router = useRouter();
  const [departing, setDeparting] = useState<"movie" | "cover" | null>(null);
  const departMovie = nextTown?.map ? townMovie(rank, nextTown.number) : undefined;
  useEffect(() => {
    if (townDone && nextHref) router.prefetch(nextHref);
  }, [townDone, nextHref, router]);
  const leave = () => {
    if (!allDone || departing) return;
    if (atGate) return gate.built ? router.push(`/gate/${rank}`) : undefined;
    if (!nextHref || !nextTown?.map) return;
    if (departMovie && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      beginTrip(nextTown.map);
      setDeparting("movie");
    }
    router.push(nextHref);
  };

  // A lesson can be started while the map is still loading (on a phone that is several seconds). Not on arriving (the
  // clip and the host's welcome come first), nor with the whole town done (the way out's card is coming).
  const canStart = ready || (!arrive && !!stops?.some((x) => x.state !== "done"));

  const place = region?.places[selected];
  const town = region?.towns.find((t) => t.id === place?.town);
  const townIndex = region ? region.towns.findIndex((t) => t.id === place?.town) : 0;

  return (
    <div className="space-y-4">
      <div
        ref={wrap}
        className={`${noMap ? "" : "touch-none"} overflow-hidden select-none ${
          journey ? "fixed inset-0 z-50 m-0! bg-black" : "relative h-[62vh] min-h-[420px] rounded-3xl border-2 border-sky-100 sm:h-[560px] flat:h-[calc(100dvh-9.5rem)]! flat:min-h-[13rem]"
        }`}
        style={journey ? undefined : { background: SKY }}
      >
        <div ref={canvas} className={`absolute inset-0 transition-opacity duration-300 ${ready ? "" : "opacity-0"} ${noMap ? "hidden" : ""}`} aria-label="Journey map" role="img" />

        {noMap && region ? (
          <PlaceList
            names={region.places.map((p, i) => stops?.[i]?.name ?? p.name)}
            stateOf={stateOf}
            detailOf={progressOf}
            selected={selected}
            onChoose={choose}
            meet={meet}
            exit={region.exit && !townDone ? { name: region.exit.name, open: allDone, onGo: leave } : null}
            inert={introducing || greeting || playingMovie}
          />
        ) : null}
        <div className={journey || noMap ? "hidden" : ""} inert={introducing || greeting || playingMovie}>
        {region?.towns.map((t, i) => {
          const first = region.places.findIndex((p) => p.town === t.id);
          const state = stateOf(first);
          return (
            <div key={t.id} ref={(el) => void (townEls.current[i] = el)} className="pointer-events-none absolute top-0 left-0" style={{ visibility: "hidden" }}>
              <span
                className={`flex items-center gap-1.5 rounded-2xl border-2 py-1 pr-3 pl-1 text-sm font-black whitespace-nowrap shadow-sm ${
                  state === "locked" ? "border-stone-200 bg-white/85 text-stone-400" : "border-white bg-white text-stone-800"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- a small still of the town's host */}
                <img src={CHARACTERS[t.host].still} alt="" className={`h-7 w-9 object-contain ${state === "locked" ? "grayscale" : ""}`} />
                {t.name}
              </span>
            </div>
          );
        })}

        {region && nextPlace >= 0 && !journey ? (
          <button
            ref={nextHint}
            type="button"
            onClick={() => choose(nextPlace)}
            style={{ visibility: "hidden" }}
            className="absolute top-0 left-0 z-10 flex max-w-[60%] items-center gap-1.5 rounded-full border-2 border-white bg-xp px-3 py-2 text-sm font-black text-amber-950 shadow-lg"
          >
            <ArrowLeft ref={(el) => void (nextArrow.current.left = el)} className="size-4 shrink-0" strokeWidth={3} aria-hidden />
            <span className="truncate">Next: {stops?.[nextPlace]?.name ?? region.places[nextPlace].name}</span>
            <ArrowRight ref={(el) => void (nextArrow.current.right = el)} className="size-4 shrink-0" strokeWidth={3} aria-hidden />
          </button>
        ) : null}
        {region?.places.map((p, i) => {
          const state = stateOf(i);
          return (
            <button
              key={i}
              ref={(el) => void (markerEls.current[i] = el)}
              type="button"
              onClick={() => choose(i)}
              onFocus={(e) => setKeyed(e.currentTarget.matches(":focus-visible") ? i : -1)}
              onBlur={() => setKeyed(-1)}
              aria-label={`${stops?.[i]?.name ?? p.name}${state === "locked" ? " (locked)" : ""}${progressOf(i)}`}
              aria-pressed={selected === i}
              className={`absolute top-0 left-0 flex size-9 items-center justify-center rounded-full border-[3px] border-white shadow-md transition-[width,height] ${PLACE_COLORS[state]} ${
                state === "locked" ? "cursor-default" : ""
              } ${selected === i ? "size-11" : ""}`}
              style={{ visibility: "hidden" }}
            >
              <PlaceIcon state={state} />
              {/* How many of its lessons are done: a dot each, green when done, yellow when begun. */}
              {stops?.[i]?.lessons.length ? (
                <span aria-hidden className="absolute top-full left-1/2 mt-1 flex -translate-x-1/2 gap-0.5 rounded-full bg-white/90 px-1 py-0.5 shadow-sm">
                  {stops[i].lessons.map((x, k) => (
                    <span key={k} className={`${stops[i].lessons.length > 5 ? "size-1.5" : "size-2"} rounded-full ${x.status === "done" ? "bg-kappa" : x.parts ? "bg-xp" : "bg-stone-300"}`} />
                  ))}
                </span>
              ) : null}
            </button>
          );
        })}

        {/* The place reached with Tab, by name: its marker may be only an icon at the frame's edge (a screen reader has the marker's own name). */}
        {region && keyed >= 0 ? (
          <span aria-hidden className="pointer-events-none absolute inset-x-3 top-16 z-20 mx-auto w-fit max-w-[calc(100%-1.5rem)] rounded-2xl bg-stone-900/85 px-4 py-2 text-center text-sm font-extrabold text-white shadow-lg">
            {stops?.[keyed]?.name ?? region.places[keyed].name}
            {stateOf(keyed) === "locked" ? " (locked)" : ""}
          </span>
        ) : null}

        {region?.exit ? (
          <button
            ref={exitEl}
            type="button"
            onClick={leave}
            aria-label={`${region.exit.name}${allDone ? "" : " (locked)"}`}
            className={`absolute top-0 left-0 flex items-center gap-1.5 rounded-2xl border-[3px] px-3 py-1.5 text-sm font-black whitespace-nowrap shadow-md ${
              allDone ? "border-white bg-[#e85d8a] text-white" : "cursor-default border-white bg-stone-300 text-white"
            }`}
            style={{ visibility: "hidden" }}
          >
            {allDone ? <LogOut className="size-4" strokeWidth={3} aria-hidden /> : <Lock className="size-4" strokeWidth={3} aria-hidden />}
            {region.exit.name}
          </button>
        ) : null}

        <div ref={kappaEl} className="pointer-events-none absolute top-0 left-0 origin-top-left" style={{ width: KAPPA_W, visibility: "hidden" }}>
          <div ref={kappaFlip}>
            {kappa3d ? null : <Mascot character="kappa-side" action={walking ? "walk" : "idle"} size={KAPPA_W} />}
          </div>
        </div>
        </div>

        {journey ? (
          <>
            {/* Letterbox bars and a soft vignette: the journey plays like a film. */}
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[9vh] bg-black flat:hidden" />
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[9vh] bg-black flat:hidden" />
            <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.35) 100%)" }} />
            {met && meeting !== "no" && !yokaiIs3D(met.who) ? (
              <div ref={yokaiEl} className="pointer-events-none absolute top-0 left-0 origin-top-left" style={{ width: YOKAI_W, visibility: "hidden" }}>
                <div className="relative animate-meet-pop">
                  {meeting === "out" ? (
                    <span className="absolute top-0 right-6 flex size-10 items-center justify-center rounded-full bg-white text-2xl font-black text-rose-500 shadow-lg" aria-hidden>
                      !
                    </span>
                  ) : null}
                  {yokaiAction ? (
                    <Mascot character={met.who} action={yokaiAction} size={YOKAI_W} zoom={YOKAI_ZOOM} />
                  ) : (
                    <Mascot character={met.who} action="surprise" once then="wave" size={YOKAI_W} zoom={YOKAI_ZOOM} />
                  )}
                </div>
              </div>
            ) : null}
            {met && (meeting === "out" || meeting === "talk") ? (
              <RoadTalk
                call={met.call}
                place={met.place}
                gate={met.gate}
                glossary={met.glossary}
                finish={met.finish}
                start={meeting === "talk"}
                anchors={{ them: themAnchor, you: youAnchor }}
                onAction={onTalkAction}
                onLeave={() => walkOn.current()}
                onDone={() => walkOn.current()}
              />
            ) : null}
            {met && meeting === "out" ? (
              <button type="button" onClick={() => walkOn.current()} className="absolute right-5 bottom-[calc(9vh+16px)] rounded-xl bg-white/20 px-4 py-2 text-sm font-extrabold text-white backdrop-blur hover:bg-white/30">
                Walk on
              </button>
            ) : null}
            {title ? (
              <div className="pointer-events-none absolute inset-x-0 top-[15vh] flex flex-col items-center text-center text-white animate-rise" style={{ textShadow: "0 2px 12px rgba(0,0,0,0.45)" }}>
                <p className="text-sm font-extrabold tracking-[0.3em] uppercase opacity-90">{title.town}</p>
                <p className="mt-1 text-4xl font-black sm:text-5xl">{title.place}</p>
              </div>
            ) : null}
            {meeting !== "no" ? null : (
              <button type="button" onClick={() => skip.current()} className="absolute right-5 bottom-[calc(9vh+16px)] rounded-xl bg-white/20 px-4 py-2 text-sm font-extrabold text-white backdrop-blur hover:bg-white/30">
                Skip
              </button>
            )}
          </>
        ) : null}
        <div ref={fadeEl} aria-hidden className="pointer-events-none absolute inset-0 bg-[#fffaf2]" style={{ opacity: 0 }} />

        {ready ? null : <p className="absolute inset-0 flex items-center justify-center font-black text-sky-700/60">Loading the map…</p>}
        {movie && playingMovie ? (
          <TownMovie movie={movie} label={`On the way to ${arrivalTown?.name ?? "the next town"}`} from={carried?.seconds} onDone={endMovie} />
        ) : null}

        {/* At a place, its next lesson is a press away: a glass card with the place, its lessons and a play button. */}
        {greeting && welcome && !journey ? (
          <ArrivalGreeting
            rank={welcome.rank}
            town={welcome.number}
            onDone={() => {
              setGreeting(false);
              introduce();
            }}
          />
        ) : null}
        {introducing && intro && !journey ? <Introduction who={intro} onDone={introDone} /> : null}
        {stops && ready && !journey && !walking && !greeting && !introducing && !playingMovie && townDone && region?.exit ? (
          <NextTownCard
            gate={atGate}
            gateHref={`/gate/${rank}`}
            passed={atGate && passed.includes(rank)}
            name={atGate ? `The ${gate.name}` : (nextTown?.name ?? region.exit.next)}
            open={atGate ? gate.built : !!nextHref}
            soon={atGate ? "Coming soon: this gate is still being built." : undefined}
            busy={!!departing}
            onGo={leave}
            onJourney={() => {
              setOverviewOn("journey");
              setOverview(true);
            }}
          />
        ) : stops && canStart && !journey && !walking && !greeting && !introducing && !playingMovie && stops[selected]?.next ? (
          <StartCard stop={stops[selected]} />
        ) : null}
        {departing === "movie" && departMovie ? (
          <TownMovie
            movie={departMovie}
            label={`On the way to ${nextTown?.name ?? "the next town"}`}
            onDone={() => {
              // over before the next town is in: it does not play again there
              tripOver();
              setDeparting("cover");
            }}
          />
        ) : departing === "cover" ? (
          <div aria-hidden className="fixed inset-0 z-[100] bg-black" />
        ) : null}

        {region?.title && !journey ? (
          <button
            type="button"
            onClick={() => {
              setOverviewOn("region");
              setOverview(true);
            }}
            className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-white/75 px-3.5 py-2 text-sm font-extrabold text-stone-700 shadow-[0_8px_20px_-10px_rgba(15,23,42,0.45)] ring-1 ring-white/70 backdrop-blur-xl transition hover:bg-white/90"
          >
            <MapIcon className="size-4" strokeWidth={3} aria-hidden />
            {rank.toUpperCase()} map
          </button>
        ) : null}
        {/* The friends' book, where the student is every day. */}
        {stops && !journey ? (
          <Link
            href="/profile/friends?from=home"
            className="absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-white/75 px-3.5 py-2 text-sm font-extrabold text-stone-700 shadow-[0_8px_20px_-10px_rgba(15,23,42,0.45)] ring-1 ring-white/70 backdrop-blur-xl transition hover:bg-white/90"
          >
            <Users className="size-4" strokeWidth={3} aria-hidden />
            Friends
          </Link>
        ) : null}
        {overview && region?.title && !journey ? (
          <RegionOverview
            rank={rank}
            walking={walkingRank ?? rank}
            walkingAt={walkingAt}
            openRanks={openRanks ?? [rank]}
            current={region.title.number}
            nextOpen={allDone}
            openAll={openAll}
            linkBase={linkBase}
            passed={passed}
            startOn={overviewOn}
            onClose={closeOverview}
          />
        ) : null}

      </div>

      {place && town ? (
        <div className="flex flex-col gap-4 rounded-3xl border-2 border-stone-200 bg-white p-5 sm:flex-row sm:items-center">
          {greeting || introducing ? (
            // the host is over the map already: one of it on the screen
            <div className="size-24 shrink-0" aria-hidden />
          ) : (
            <Mascot character={town.host === "kappa-side" ? "kappa" : town.host} action="wave" once size={96} />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold tracking-wider text-kappa-strong uppercase">
              {region!.title
                ? `Town ${region!.title.number} of ${region!.title.of} · ${region!.title.name}${town.name === region!.title.name ? "" : ` · ${town.name}`}`
                : `Town ${townIndex + 1} of ${region!.towns.length} · ${town.name}`}
            </p>
            <h2 className="text-2xl font-black">{stops?.[selected]?.name ?? place.name}</h2>
            {stops ? (
              <StopDetail stop={stops[selected]} />
            ) : (
            <ul className="mt-2 flex flex-wrap gap-2">
              {[1, 2, 3].map((n) => {
                const state = stateOf(selected);
                const stamps = state === "done" ? 3 : state === "current" ? (n === 1 ? 3 : n === 2 ? 1 : 0) : 0;
                return (
                  <li key={n} className="flex items-center gap-2 rounded-2xl bg-stone-50 px-3 py-1.5 text-sm font-bold text-stone-600">
                    Lesson {n}
                    <span className="flex gap-1" aria-label={`${stamps} of 3 parts`}>
                      {[0, 1, 2].map((k) => (
                        <span key={k} className={`size-3.5 rounded-full border-2 ${k < stamps ? "border-[#d9381e] bg-[#d9381e]" : "border-stone-300 bg-white"}`} />
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
            )}
          </div>
          {stops ? null : stateOf(selected) === "current" ? (
            <Link href="/home" className={`${btn.green} sm:w-40`}>
              Continue
            </Link>
          ) : (
            <Link href="/home" className={`${btn.white} sm:w-40`}>
              Review
            </Link>
          )}
        </div>
      ) : null}
    </div>
  );
}

const PLACE_COLORS: Record<State, string> = {
  done: "bg-kappa text-white",
  current: "bg-xp text-amber-950 ring-4 ring-xp/40",
  open: "bg-sky text-white",
  soon: "bg-stone-200 text-stone-500",
  locked: "bg-stone-300 text-white",
};

function PlaceIcon({ state }: { state: State }) {
  if (state === "done") return <Check className="size-4" strokeWidth={3.5} aria-hidden />;
  if (state === "current") return <Play className="size-4" fill="currentColor" aria-hidden />;
  if (state === "open") return <Star className="size-4" strokeWidth={3} aria-hidden />;
  if (state === "soon") return <MoreHorizontal className="size-4" strokeWidth={3} aria-hidden />;
  return <Lock className="size-4" strokeWidth={3} aria-hidden />;
}

/** The town without its 3D map, on a device that cannot draw it: its places down the road, picked as on the map. */
function PlaceList({
  names,
  stateOf,
  detailOf,
  selected,
  onChoose,
  meet,
  exit,
  inert,
}: {
  names: string[];
  stateOf: (i: number) => State;
  /** how many of a place's lessons are done, to say after its name (", 1 of 3 lessons done") */
  detailOf: (i: number) => string;
  selected: number;
  onChoose: (i: number) => void;
  /** a yokai on the road: with no road to walk, the talk is on a page of its own */
  meet?: MeetOnRoad | null;
  exit: { name: string; open: boolean; onGo: () => void } | null;
  inert: boolean;
}) {
  // The place picked in the middle of the list (only the list scrolls, not the page).
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (box.current && el) box.current.scrollTop += el.getBoundingClientRect().top - box.current.getBoundingClientRect().top - box.current.clientHeight / 2 + el.clientHeight / 2;
  }, [selected]);
  const row = "relative flex w-full items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left font-extrabold";
  return (
    // (room for the buttons above and the lesson's card below)
    <div ref={box} className="absolute inset-0 overflow-y-auto px-3 pt-16 pb-28" inert={inert}>
      <ul className="relative mx-auto max-w-md space-y-2">
        <li aria-hidden className="absolute inset-y-5 left-[1.95rem] w-1 rounded-full bg-[#d8c7a3]" />
        {names.map((name, i) => {
          const state = stateOf(i);
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => onChoose(i)}
                disabled={state === "locked"}
                aria-pressed={selected === i}
                aria-label={`${name}${state === "locked" ? " (locked)" : ""}${detailOf(i)}`}
                className={`${row} ${selected === i ? "border-kappa bg-white" : "border-transparent bg-white/60"} ${state === "locked" ? "text-stone-500" : ""}`}
              >
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-full border-[3px] border-white ${PLACE_COLORS[state]}`}>
                  <PlaceIcon state={state} />
                </span>
                {name}
              </button>
            </li>
          );
        })}
        {meet ? (
          <li>
            <Link href={meet.href} className={`${row} border-transparent bg-white/60`}>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-xl font-black text-rose-500" aria-hidden>
                !
              </span>
              {CHARACTERS[meet.who].name} is on the road
            </Link>
          </li>
        ) : null}
        {exit ? (
          <li>
            <button type="button" onClick={exit.onGo} disabled={!exit.open} aria-label={`${exit.name}${exit.open ? "" : " (locked)"}`} className={`${row} border-transparent bg-white/60 ${exit.open ? "" : "text-stone-500"}`}>
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-full border-[3px] border-white text-white ${exit.open ? "bg-[#e85d8a]" : "bg-stone-300"}`}>
                {exit.open ? <LogOut className="size-4" strokeWidth={3} aria-hidden /> : <Lock className="size-4" strokeWidth={3} aria-hidden />}
              </span>
              {exit.name}
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** The card over the map once every place in the town is done: the next town (or the gate), and a button to go. */
function NextTownCard({
  gate,
  gateHref,
  passed = false,
  name,
  open,
  soon = "Coming soon: this town is still being built.",
  busy,
  onGo,
  onJourney,
}: {
  gate: boolean;
  /** where the gate's test is */
  gateHref: string;
  /** what the card says while the way on is not built yet */
  soon?: string;
  /** the gate's test is passed: the card says so, leads to the journey, and the test can be taken again */
  passed?: boolean;
  name: string;
  open: boolean;
  busy: boolean;
  onGo: () => void;
  onJourney?: () => void;
}) {
  if (gate && passed) {
    return (
      <div className="absolute inset-x-3 bottom-3 mx-auto flex max-w-md items-center gap-3 rounded-[1.75rem] bg-white/80 p-2.5 pl-4 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.45)] ring-1 ring-white/70 backdrop-blur-xl sm:bottom-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-[11px] font-extrabold tracking-[0.12em] text-emerald-700 uppercase">
            <Check className="size-3.5" strokeWidth={4} aria-hidden />
            Passed
          </p>
          <p className="truncate text-[17px] leading-tight font-black text-stone-800">{name}</p>
          <Link href={gateHref} className="mt-0.5 inline-block text-xs font-extrabold text-stone-500 underline-offset-2 hover:underline">
            Retake test
          </Link>
        </div>
        <button
          type="button"
          onClick={onJourney}
          aria-label="See the journey"
          className="flex h-14 shrink-0 items-center gap-2 rounded-[1.25rem] bg-gradient-to-b from-[#2bbf76] to-[#1b9a5b] pr-5 pl-4 text-[17px] font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_22px_-8px_rgba(27,154,91,0.8)] transition hover:-translate-y-0.5"
        >
          Journey
          <ArrowRight className="size-5" strokeWidth={3} aria-hidden />
        </button>
      </div>
    );
  }
  return (
    <div className="absolute inset-x-3 bottom-3 mx-auto flex max-w-md items-center gap-3 rounded-[1.75rem] bg-white/80 p-2.5 pl-4 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.45)] ring-1 ring-white/70 backdrop-blur-xl sm:bottom-4">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-[#b83b66] uppercase">{gate ? "The tengu's test" : "Next town"}</p>
        <p className="truncate text-[17px] leading-tight font-black text-stone-800">{name}</p>
        {open ? null : <p className="mt-0.5 text-xs font-bold text-stone-500">{soon}</p>}
      </div>
      {open ? (
        <button
          type="button"
          onClick={onGo}
          disabled={busy}
          className="flex h-14 shrink-0 items-center gap-2 rounded-[1.25rem] bg-gradient-to-b from-[#2bbf76] to-[#1b9a5b] pr-5 pl-4 text-[17px] font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_22px_-8px_rgba(27,154,91,0.8)] transition hover:-translate-y-0.5"
        >
          Go
          <ArrowRight className="size-5" strokeWidth={3} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

/** The card over the map at a place: its name, how far its lessons are, and a button into the next one. */
function StartCard({ stop }: { stop: Stop }) {
  const i = stop.lessons.findIndex((x) => x.href === stop.next);
  const x = stop.lessons[i];
  const verb = !x ? "Start" : x.replay ? "Practice" : x.parts ? "Continue" : "Start";
  return (
    <Link
      href={stop.next!}
      data-start
      className="group absolute inset-x-3 bottom-3 mx-auto flex max-w-md items-center gap-3 rounded-[1.75rem] bg-white/80 p-2.5 pl-4 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.45)] ring-1 ring-white/70 backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-white/90 sm:bottom-4"
    >
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-emerald-700 uppercase">{x ? `Lesson ${i + 1} of ${stop.lessons.length}${x.name ? ` · ${x.name}` : ""}` : "Next lesson"}</p>
        <p className="truncate text-[17px] leading-tight font-black text-stone-800">{stop.name ?? "Next place"}</p>
        <span className="mt-1.5 flex gap-1" aria-hidden>
          {stop.lessons.map((l, k) => (
            <span
              key={k}
              // (a place with practice has up to ten: they share the width)
              className={`h-1.5 rounded-full transition-all ${stop.lessons.length > 5 ? "max-w-6 min-w-0 flex-1" : l.status === "done" || k === i ? "w-6" : "w-3"} ${
                l.status === "done" ? "bg-emerald-500" : k === i ? "bg-gradient-to-r from-emerald-400 to-emerald-200" : "bg-stone-300/80"
              }`}
            />
          ))}
        </span>
      </div>
      <span className="flex h-14 shrink-0 items-center gap-2 rounded-[1.25rem] bg-gradient-to-b from-[#2bbf76] to-[#1b9a5b] pr-5 pl-4 text-[17px] font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_22px_-8px_rgba(27,154,91,0.8)] transition group-hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_14px_26px_-8px_rgba(27,154,91,0.85)]">
        <span className="flex size-8 items-center justify-center rounded-full bg-white/25">
          <Play className="ml-0.5 size-4" fill="currentColor" aria-hidden />
        </span>
        {verb}
      </span>
    </Link>
  );
}

/** A place's lessons, each with its parts and a way to play it. */
function StopDetail({ stop }: { stop?: Stop }) {
  if (!stop || stop.state === "soon") return <p className="mt-1 font-bold text-stone-500">Lessons for this place are coming soon.</p>;
  return (
    <div className="mt-2 space-y-3">
      <ul className="grid grid-cols-1 gap-2">
        {stop.lessons.map((x, i) => (
          <li key={i} className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-2 ${x.href ? "border-stone-200 bg-white" : "border-stone-100 bg-stone-50"}`}>
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-black ${x.status === "done" ? "bg-kappa text-white" : x.href ? "bg-xp/30 text-amber-800" : "bg-stone-200 text-stone-400"}`}>
              {x.status === "done" ? <Check className="size-4" strokeWidth={3.5} aria-hidden /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`truncate text-sm font-extrabold ${x.href ? "" : "text-stone-400"}`}>
                {x.title}
                {x.name ? ` · ${x.name}` : ""}
              </p>
              <p className="truncate text-xs font-bold text-stone-400">{x.unit}</p>
              <span className="mt-1 flex gap-1" aria-label={`${x.parts} of 3 parts`}>
                {[0, 1, 2].map((k) => (
                  <span key={k} className={`size-2.5 rounded-full border-2 ${k < x.parts ? "border-[#d9381e] bg-[#d9381e]" : "border-stone-300 bg-white"}`} />
                ))}
              </span>
            </div>
            {x.href ? (
              <Link href={x.href} className={`${x.status === "done" ? btn.white : btn.green} h-auto px-3 py-1.5 text-sm`}>
                {x.replay ? "Practice" : x.parts ? "Continue" : "Start"}
              </Link>
            ) : (
              <Lock className="size-4 text-stone-300" strokeWidth={3} aria-label="Locked" />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
