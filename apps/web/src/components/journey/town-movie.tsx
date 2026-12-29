"use client";

import { FastForward, LoaderCircle, Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { clipFor, type Movie } from "@/lib/movies";

/** How long the clip may take to start before the arrival goes on without it (a slow network, a missing file). */
const START_WITHIN_MS = 10_000;
/** The skip button comes after a moment, so the tap that started the trip does not skip the clip. */
const SKIP_AFTER_MS = 700;
const FADE_MS = 450;
/** A clip that stops for more to come in says so after this long, and is given up when nothing comes for START_WITHIN_MS. */
const SAY_WAITING_MS = 600;

/**
 * A trip that started in the town before: its clip began playing there the moment "Go to …" was pressed, while the
 * next town's page loaded behind it. The arriving page carries the clip on from the same moment, or (if it was
 * already over or skipped) does not play it again.
 */
let trip: { map: string; at: number; over: boolean } | null = null;
/** The trip to a town's map begins now (its clip plays on the page you leave from). */
export const beginTrip = (map: string) => {
  trip = { map, at: performance.now(), over: false };
};
/** The clip of the trip ended or was skipped before you got there. */
export const tripOver = () => {
  if (trip) trip.over = true;
};
/** The trip into this map begun in the last minute, if any: how many seconds of its clip have played, or over. */
export const tripInto = (map: string): { seconds: number; over: boolean } | null => {
  if (!trip || trip.map !== map) return null;
  const ms = performance.now() - trip.at;
  return ms < 60_000 ? { seconds: ms / 1000, over: trip.over } : null;
};
/** The arrival is over: a later visit plays its clip from the start. */
export const endTrip = () => {
  trip = null;
};

/**
 * The clip played on the way into a town, over the whole screen (docs/町の移動の動画.md). It plays with sound
 * where the browser allows, else muted with a button to turn the sound on. It ends by itself, on Skip or Escape,
 * and also when it cannot play (then at once) or does not start in time. With reduced motion asked for, it is
 * skipped. onDone is called once, after the clip has faded out. On a screen taller than wide it plays the tall clip,
 * where the town has one (chosen once, when it starts). `from` starts it that many seconds in (a trip carried on from
 * the page before).
 */
export function TownMovie({ movie, label, onDone, from = 0 }: { movie: Movie; label: string; onDone: () => void; from?: number }) {
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [canSkip, setCanSkip] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [waiting, setWaiting] = useState(false); // (stopped on the way: the connection is slower than the clip)
  const stopped = useRef<number[]>([]);
  const done = useRef(false);
  const started = useRef(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const finish = useCallback((fade = true) => {
    if (done.current) return;
    done.current = true;
    video.current?.pause();
    setLeaving(true);
    window.setTimeout(() => doneRef.current(), fade ? FADE_MS : 0);
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish(false);
      return;
    }
    const clip = clipFor(movie, window.innerWidth, window.innerHeight);
    if (clip.poster) v.poster = clip.poster;
    v.src = clip.src;
    if (from > 0) v.currentTime = from;
    v.muted = false;
    v.play().catch(() => {
      // No sound without a tap on this browser: play muted, with a button for the sound.
      v.muted = true;
      setMuted(true);
      v.play().catch(() => finish(false));
    });
    const skip = window.setTimeout(() => setCanSkip(true), SKIP_AFTER_MS);
    const late = window.setTimeout(() => {
      if (!started.current) finish(false);
    }, START_WITHIN_MS);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", key);
    return () => {
      window.clearTimeout(skip);
      window.clearTimeout(late);
      window.removeEventListener("keydown", key);
    };
    // The clip is chosen once: a new movie is not passed while one plays.
  }, [finish]);

  const goOn = () => {
    stopped.current.forEach((t) => window.clearTimeout(t));
    stopped.current = [];
    setWaiting(false);
  };
  const stop = () => {
    // (before it first plays, START_WITHIN_MS from the start of the trip decides)
    if (!started.current || stopped.current.length || done.current) return;
    stopped.current = [window.setTimeout(() => setWaiting(true), SAY_WAITING_MS), window.setTimeout(() => finish(), START_WITHIN_MS)];
  };
  useEffect(() => () => stopped.current.forEach((t) => window.clearTimeout(t)), []);

  const soundOn = () => {
    const v = video.current;
    if (!v) return;
    v.muted = false;
    setMuted(false);
    void v.play().catch(() => {});
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black transition-opacity ease-out"
      style={{ opacity: leaving ? 0 : 1, transitionDuration: `${FADE_MS}ms` }}
    >
      <video
        ref={video}
        playsInline
        preload="auto"
        disablePictureInPicture
        className="size-full object-contain"
        onLoadedMetadata={(e) => {
          // carried on from the page before, the clip may already be over
          if (from > 0 && from >= e.currentTarget.duration - 0.3) finish(false);
        }}
        onPlaying={() => {
          started.current = true;
          goOn();
        }}
        onWaiting={stop}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (v.duration) setProgress(v.currentTime / v.duration);
        }}
        onEnded={() => finish()}
        onError={() => finish(false)}
      />
      <p role="status" className="absolute inset-x-0 bottom-8 flex justify-center">
        {waiting ? (
          <span className="flex items-center gap-2 rounded-full bg-black/50 px-4 py-2 text-sm font-extrabold text-white">
            <LoaderCircle className="size-4 animate-spin" strokeWidth={3} aria-hidden /> Slow connection. You can skip ahead.
          </span>
        ) : null}
      </p>
      <div className="absolute top-4 right-4 flex gap-2" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        {muted ? (
          <button
            type="button"
            onClick={soundOn}
            className="flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-sm font-extrabold text-white ring-1 ring-white/30 backdrop-blur-md transition hover:bg-white/25"
          >
            <Volume2 className="size-4" strokeWidth={3} aria-hidden /> Sound on
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => finish()}
          disabled={!canSkip}
          className="flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-sm font-extrabold text-white ring-1 ring-white/30 backdrop-blur-md transition hover:bg-white/25 disabled:opacity-0"
        >
          Skip <FastForward className="size-4" strokeWidth={3} aria-hidden />
        </button>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10" aria-hidden>
        <div className="h-full bg-white/60" style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  );
}
