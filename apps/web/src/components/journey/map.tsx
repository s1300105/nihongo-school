"use client";

import { ArrowLeft, ArrowRight, Check, Lock, LogOut, Map as MapIcon, MoreHorizontal, Play, Star, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { btn } from "@/components/game/ui";
import { Mascot, prefetchMascot } from "@/components/mascot";
import { RoadTalk } from "@/components/play/call";
import type { ScriptGateData } from "@/components/play/script";
import type { Reward } from "@/lib/game";
import type { GlossEntry } from "@/lib/glossary";
import type { BuiltCall } from "@/lib/syllabus/content";
import type { Introduction as Introduced } from "@/lib/friends";
import { GATES, TOWNS, type BuiltRank, type Stop, stopName, townOfMap } from "@/lib/journey";
import { AIM_NAMES, aimOf } from "@/lib/lesson/order";
import { CHARACTERS, type CharacterId, type YokaiAction, type YokaiId } from "@/lib/mascot";
import { YOKAI_MODELS } from "@/lib/yokai";
import { townMovie } from "@/lib/movies";
import { ARRIVALS } from "@/lib/speech";
import { RegionOverview } from "./overview";
import { beginTrip, endTrip, TownMovie, tripInto, tripOver } from "./town-movie";
import { ArrivalGreeting } from "./arrival";
import { Introduction } from "./introduction";
import type { Quality } from "./look";
import { pageHeld, whenFree } from "./hold";
import { KAPPA_W, loadRegion, placeKey, type Region, rememberedPlace, SKY, YOKAI_W } from "./region";
import { setColor, setSizes, withSquares } from "./squares";

/** The 3D scene with three.js, by far the largest script of the site: it comes after the page, which can be used
 * meanwhile. Asked for as soon as this file runs, so the map does not wait longer for it. */
const loadScene = () => import("./scene");
if (typeof window !== "undefined") loadScene().catch(() => {}); // (asked for again when the map is made)

/** Close up in a talk the yokai is scaled up to about 1.7 times YOKAI_W: its clips are picked for that size (the 480 file). */
const YOKAI_ZOOM = 1.75;
/** The moves a yokai on the road uses: it pops out surprised, waves, then nods or thinks as the talk goes. */
const MEET_MOVES: readonly YokaiAction[] = ["surprise", "wave", "idle", "nod", "think"];
/** How long the graphics card may be away before the town is shown as a list (milliseconds). */
const CARD_WAIT = 3000;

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
  finish: (key: string, said: number, total: number) => Promise<Reward | { error: string }>;
};

type State = Stop["state"];

/**
 * The journey map: a region in 3D (made in Blender, tools/world), with the kappa walking along its road to the
 * place you pick. Picking a place first plays the journey there at eye level, full screen (the road, the far
 * mountains, drifting petals), then back on the map the kappa walks there. A prototype: progress is made up
 * (`done` places finished, the next one current).
 */

/** Set once the town's yokai has been introduced on this device. */
const introKey = (regionId: string) => `yokai-intro:${regionId}`;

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
  const [land, setLand] = useState<Region | null>(null);
  // (a place for every square of the town: ./squares)
  const sizes = stops ? setSizes(stops).join() : "";
  const region = useMemo(() => land && (sizes ? withSquares(land, sizes.split(",").map(Number)) : land), [land, sizes]);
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
          setLand(r); // (the map is built)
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
    if (noMap) {
      goTo.current = (i) => {
        if (stopsRef.current) window.localStorage.setItem(placeKey(regionId, stopsRef.current), String(i));
      };
      setWalking(false);
      setReady(true);
      inTown();
      return;
    }
    const from = { region, regionId, startAt, kappa3d, forced, arrive, box: wrap.current, canvas: canvas.current, inTown };
    let left = false;
    let again = 0;
    let end: (() => void) | undefined;
    const start = () =>
      loadScene().then(
        ({ startScene }) => {
          if (left) return;
          try {
            end = startScene({
              ...from,
              ...{ exitEl, fadeEl, kappaEl, kappaFlip, markerEls, nextArrow, nextHint, themAnchor, townEls, yokaiEl, youAnchor },
              ...{ meetRef, nextIdx, stopsRef, yokaiTalking, goTo, skip, walkOn },
              ...{ setCard, setJourney, setMeeting, setMet, setReady, setSelected, setTitle, setWalking, setYokaiAction, setYokaiIn2D },
            });
          } catch (e) {
            console.warn("journey map: no 3D on this device; the places are listed instead", e);
            setNoMap(true); // (and this runs again)
          }
        },
        (e) => {
          console.error("journey map: its script did not load; trying again", e);
          if (!left) again = window.setTimeout(start, 3000);
        },
      );
    void start();
    return () => {
      left = true;
      clearTimeout(again);
      end?.();
    };
  }, [region, regionId, startAt, kappa3d, forced, arrive, noMap, built]);

  const choose = (i: number) => {
    if (stateOf(i) === "locked") return;
    setSelected(i);
    goTo.current(i);
  };
  // Back from the last lesson of a square: the kappa goes on to the next square of the set by itself.
  const wentOn = useRef(false);
  useEffect(() => {
    if (!ready || wentOn.current) return;
    wentOn.current = true;
    const [here, next] = [stops?.[selected], stops?.[selected + 1]];
    if (arrive || meet || here?.state !== "done" || next?.state !== "current" || !next.part || next.part.n === 1) return;
    setSelected(selected + 1);
    goTo.current(selected + 1);
  }, [ready, stops, selected, arrive, meet]);
  const nameOf = (i: number) => {
    const name = stops?.[i]?.name ?? region?.places[i]?.name ?? "";
    return stops?.[i] ? stopName(stops[i], name) : name;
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
            names={region.places.map((_, i) => nameOf(i))}
            stateOf={stateOf}
            detailOf={progressOf}
            colorOf={(i) => setColor(stops?.[i])}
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
            <span className="truncate">Next: {nameOf(nextPlace)}</span>
            <ArrowRight ref={(el) => void (nextArrow.current.right = el)} className="size-4 shrink-0" strokeWidth={3} aria-hidden />
          </button>
        ) : null}
        {region?.places.map((_, i) => {
          const state = stateOf(i);
          const set = setColor(stops?.[i]);
          return (
            <button
              key={i}
              ref={(el) => void (markerEls.current[i] = el)}
              type="button"
              onClick={() => choose(i)}
              onFocus={(e) => setKeyed(e.currentTarget.matches(":focus-visible") ? i : -1)}
              onBlur={() => setKeyed(-1)}
              aria-label={`${nameOf(i)}${state === "locked" ? " (locked)" : ""}${progressOf(i)}`}
              aria-pressed={selected === i}
              className={`absolute top-0 left-0 flex ${(stops?.[i]?.part?.n ?? 1) > 1 ? "size-8" : "size-9"} items-center justify-center rounded-full border-[3px] border-white shadow-md transition-[width,height] ${PLACE_COLORS[state]} ${
                state === "locked" ? "cursor-default" : ""
              } ${selected === i ? "size-11" : ""}`}
              // (the squares of a set share a colour: around each, and under a lock)
              style={{ visibility: "hidden", ...setStyle(set, state) }}
            >
              <PlaceIcon state={state} />
              {/* How many of its lessons are done: a dot each, green when done, yellow when begun. */}
              {stops?.[i]?.lessons.length ? (
                <span aria-hidden className="absolute top-full left-1/2 mt-1 flex -translate-x-1/2 gap-0.5 rounded-full bg-white/90 px-1 py-0.5 shadow-sm" style={set ? { background: set.soft, boxShadow: `0 0 0 1.5px ${set.main}` } : undefined}>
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
            {nameOf(keyed)}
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
            <h2 className="text-2xl font-black">{nameOf(selected)}</h2>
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

/** A square of a set, in the set's colour. */
const setStyle = (set: ReturnType<typeof setColor>, state: State) =>
  set ? { borderColor: set.main, ...(state === "locked" ? { background: set.soft, color: set.main } : {}) } : {};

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
  colorOf,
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
  /** the colour of the set a square belongs to */
  colorOf: (i: number) => ReturnType<typeof setColor>;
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
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-full border-[3px] border-white ${PLACE_COLORS[state]}`}
                  style={setStyle(colorOf(i), state)}
                >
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
  const set = setColor(stop);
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
        <span className="mt-1.5 flex items-center gap-2">
          {stop.part ? (
            <span className="shrink-0 rounded-full px-1.5 text-xs font-black" style={set ? { background: set.soft, color: set.main } : undefined}>
              {stop.part.n}/{stop.part.of} {AIM_NAMES[aimOf(stop.part.n, stop.part.of)]}
            </span>
          ) : null}
          <span className="flex min-w-0 flex-1 gap-1" aria-hidden>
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
          <li key={i} className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border-2 px-3 py-2 ${x.href ? "border-stone-200 bg-white" : "border-stone-100 bg-stone-50"}`}>
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-black ${x.status === "done" ? "bg-kappa text-white" : x.href ? "bg-xp/30 text-amber-800" : "bg-stone-200 text-stone-400"}`}>
              {x.status === "done" ? <Check className="size-4" strokeWidth={3.5} aria-hidden /> : i + 1}
            </span>
            {/* (with large letters on a phone the title wraps, and a button that leaves it too little goes under it) */}
            <div className="min-w-[6.5rem] flex-1">
              <p className={`text-sm font-extrabold break-words ${x.href ? "" : "text-stone-400"}`}>
                {x.title}
                {x.name ? ` · ${x.name}` : ""}
              </p>
              <p className="text-xs font-bold break-words text-stone-400">{x.unit}</p>
              <span className="mt-1 flex gap-1" aria-label={`${x.parts} of 3 parts`}>
                {[0, 1, 2].map((k) => (
                  <span key={k} className={`size-2.5 rounded-full border-2 ${k < x.parts ? "border-[#d9381e] bg-[#d9381e]" : "border-stone-300 bg-white"}`} />
                ))}
              </span>
            </div>
            {x.href ? (
              <Link href={x.href} className={`${x.status === "done" ? btn.white : btn.green} ml-auto h-auto px-3 py-1.5 text-sm`}>
                {x.replay ? "Practice" : x.parts ? "Continue" : "Start"}
              </Link>
            ) : (
              <Lock className="ml-auto size-4 text-stone-300" strokeWidth={3} aria-label="Locked" />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
