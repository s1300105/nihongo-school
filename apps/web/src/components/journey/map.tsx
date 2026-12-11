"use client";

import { Check, Lock, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { btn } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { CHARACTERS, type CharacterId } from "@/lib/mascot";

/** A region as tools/world/build.py writes it: the road (x, y, z in metres), its towns and its places. */
type Region = {
  road: [number, number, number][];
  towns: { id: string; name: string; host: CharacterId; at: [number, number] }[];
  places: { town: string; name: string; t: number }[];
  size: [number, number];
};

const SKY = "#e6f0ea"; // a soft spring haze
const WALK_SPEED = 1.7; // metres a second
const KAPPA_HEIGHT = 2.6; // how tall the kappa looks in the world, in metres (larger than life, like a game piece)
// The kappa's Rive artboard is 480 × 390 with its feet at (240, 352); drawn 150 px wide here.
const KAPPA_W = 150;
const KAPPA_FEET_Y = (KAPPA_W * 390) / 480 * (352 / 390);
const KAPPA_BODY = (KAPPA_W * 390) / 480 * 0.8;

type State = "done" | "current" | "locked";

/**
 * The journey map: a region in 3D (made in Blender, tools/world), with the kappa walking along its road to the
 * place you pick. A prototype: progress is made up (`done` places finished, the next one current).
 */
export function JourneyMap({ region: regionId = "n5", done = 4 }: { region?: string; done?: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const kappaEl = useRef<HTMLDivElement>(null);
  const kappaFlip = useRef<HTMLDivElement>(null);
  const markerEls = useRef<(HTMLButtonElement | null)[]>([]);
  const townEls = useRef<(HTMLDivElement | null)[]>([]);
  const goTo = useRef<(i: number) => void>(() => {});
  const [region, setRegion] = useState<Region | null>(null);
  const [selected, setSelected] = useState(done);
  const [walking, setWalking] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`/world/${regionId}-path.json`)
      .then((r) => r.json())
      .then((r: Region) => live && setRegion(r));
    return () => {
      live = false;
    };
  }, [regionId]);

  const stateOf = (i: number): State => (i < done ? "done" : i === done ? "current" : "locked");

  useEffect(() => {
    if (!region || !canvas.current || !wrap.current) return;
    const box = wrap.current;
    const renderer = new THREE.WebGLRenderer({ canvas: canvas.current, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; // soft, slightly muted colours
    renderer.toneMappingExposure = 1.1;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(SKY);
    scene.fog = new THREE.Fog(SKY, 50, 120);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 300);

    scene.add(new THREE.HemisphereLight(0xfff6e8, 0x8fb37c, 1.55));
    const sun = new THREE.DirectionalLight(0xffe9cc, 2.4); // a low, warm sun for long soft shadows
    sun.position.set(-24, 26, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 28, bottom: -28, near: 1, far: 100 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);

    new GLTFLoader().load(`/world/${regionId}.glb`, (gltf) => {
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = [mesh.material].flat() as THREE.MeshStandardMaterial[];
        // Water is flat: it would only shadow itself (a speckle), so it only takes shadows.
        mesh.castShadow = !mats.some((m) => m.name === "water");
        mesh.receiveShadow = true;
        for (const m of mats) {
          if (m.name !== "ground") m.vertexColors = false; // only the ground is painted per vertex
          if (m.name === "water") Object.assign(m, { roughness: 0.08, metalness: 0.1 });
        }
      });
      scene.add(gltf.scene);
      setReady(true);
    });

    // The road, and where each place and town is on it.
    const road = new THREE.CatmullRomCurve3(region.road.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const length = road.getLength();
    const placeAt = region.places.map((p) => road.getPointAt(p.t));
    const townAt = region.towns.map((t) => {
      const near = placeAt
        .filter((_, i) => region.places[i].town === t.id)
        .reduce((a, b) => a.add(b), new THREE.Vector3());
      const n = region.places.filter((p) => p.town === t.id).length || 1;
      return new THREE.Vector3(t.at[0], near.y / n + 3.2, t.at[1]);
    });

    // A soft shadow under the kappa, who is drawn over the scene in HTML.
    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }),
    );
    blob.rotation.x = -Math.PI / 2;
    scene.add(blob);

    let u = region.places[done]?.t ?? 0;
    let target = u;
    const focus = road.getPointAt(u).clone();
    const pan = new THREE.Vector3();
    let distance = 1;
    goTo.current = (i: number) => {
      target = region.places[i].t;
      pan.set(0, 0, 0);
      if (Math.abs(target - u) > 1e-4) setWalking(true);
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
      pan.x = THREE.MathUtils.clamp(pan.x - (e.clientX - drag.x) * k, -region.size[0] / 2, region.size[0] / 2);
      pan.z = THREE.MathUtils.clamp(pan.z - (e.clientY - drag.y) * k, -region.size[1] / 2, region.size[1] / 2);
      drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => (drag = null);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      distance = THREE.MathUtils.clamp(distance * (1 + e.deltaY * 0.001), 0.6, 1.8);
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

    let last = performance.now();
    let facing = 1;
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000); // slow devices walk at the same pace, in bigger steps
      last = now;

      // Walk along the road towards the target place.
      if (u !== target) {
        const step = (WALK_SPEED * dt) / length;
        u = Math.abs(target - u) <= step ? target : u + Math.sign(target - u) * step;
        if (u === target) setWalking(false);
      }
      const at = road.getPointAt(u);
      blob.position.set(at.x, at.y + 0.03, at.z);

      // The camera follows the kappa from above and in front.
      const want = at.clone().add(pan);
      focus.lerp(want, 1 - Math.exp(-dt * 3));
      const eye = focus.clone().add(new THREE.Vector3(0, 19 * distance, 24 * distance));
      camera.position.lerp(eye, 1 - Math.exp(-dt * 3));
      camera.lookAt(focus);
      renderer.render(scene, camera);

      // The HTML on top: the kappa, the places and the towns.
      const feet = screen(at);
      const head = screen(at.clone().add(new THREE.Vector3(0, KAPPA_HEIGHT, 0)));
      const s = Math.max(0.2, Math.abs(feet.y - head.y) / KAPPA_BODY);
      if (u !== target) {
        const ahead = screen(road.getPointAt(THREE.MathUtils.clamp(u + Math.sign(target - u) * 0.01, 0, 1)));
        if (Math.abs(ahead.x - feet.x) > 0.5) facing = ahead.x > feet.x ? 1 : -1;
      }
      if (kappaEl.current) {
        kappaEl.current.style.visibility = "visible";
        kappaEl.current.style.transform = `translate(${feet.x - (KAPPA_W / 2) * s}px, ${feet.y - KAPPA_FEET_Y * s}px) scale(${s})`;
      }
      if (kappaFlip.current) kappaFlip.current.style.transform = `scaleX(${facing})`;
      placeAt.forEach((p, i) => {
        const el = markerEls.current[i];
        if (!el) return;
        const q = screen(p);
        el.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, -50%)`;
        // The place the kappa stands on is under its feet: show its marker again once it walks on.
        const under = Math.abs(region.places[i].t - u) < 0.006;
        el.style.visibility = q.behind || under ? "hidden" : "visible";
      });
      townAt.forEach((p, i) => {
        const el = townEls.current[i];
        if (!el) return;
        const q = screen(p);
        el.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, -100%)`;
        el.style.visibility = q.behind ? "hidden" : "visible";
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      box.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      box.removeEventListener("wheel", wheel);
      renderer.dispose();
    };
  }, [region, regionId, done]);

  const choose = (i: number) => {
    if (stateOf(i) === "locked") return;
    setSelected(i);
    goTo.current(i);
  };

  const place = region?.places[selected];
  const town = region?.towns.find((t) => t.id === place?.town);
  const townIndex = region ? region.towns.findIndex((t) => t.id === place?.town) : 0;

  return (
    <div className="space-y-4">
      <div
        ref={wrap}
        className="relative h-[62vh] min-h-[420px] touch-none overflow-hidden rounded-3xl border-2 border-sky-100 select-none sm:h-[560px]"
        style={{ background: SKY }}
      >
        <canvas ref={canvas} className="absolute inset-0 size-full" aria-label="Journey map" role="img" />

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

        {region?.places.map((p, i) => {
          const state = stateOf(i);
          return (
            <button
              key={i}
              ref={(el) => void (markerEls.current[i] = el)}
              type="button"
              onClick={() => choose(i)}
              aria-label={`${p.name}${state === "locked" ? " (locked)" : ""}`}
              aria-pressed={selected === i}
              className={`absolute top-0 left-0 flex size-9 items-center justify-center rounded-full border-[3px] shadow-md transition-[width,height] ${
                state === "done"
                  ? "border-white bg-kappa text-white"
                  : state === "current"
                    ? "border-white bg-xp text-amber-950 ring-4 ring-xp/40"
                    : "cursor-default border-white bg-stone-300 text-white"
              } ${selected === i ? "size-11" : ""}`}
              style={{ visibility: "hidden" }}
            >
              {state === "done" ? <Check className="size-4" strokeWidth={3.5} aria-hidden /> : state === "current" ? <Play className="size-4" fill="currentColor" aria-hidden /> : <Lock className="size-4" strokeWidth={3} aria-hidden />}
            </button>
          );
        })}

        <div ref={kappaEl} className="pointer-events-none absolute top-0 left-0 origin-top-left" style={{ width: KAPPA_W, visibility: "hidden" }}>
          <div ref={kappaFlip}>
            <Mascot character="kappa-side" action={walking ? "walk" : "idle"} size={KAPPA_W} />
          </div>
        </div>

        {ready ? null : <p className="absolute inset-0 flex items-center justify-center font-black text-sky-700/60">Loading the map…</p>}
      </div>

      {place && town ? (
        <div className="flex flex-col gap-4 rounded-3xl border-2 border-stone-200 bg-white p-5 sm:flex-row sm:items-center">
          <Mascot character={town.host === "kappa-side" ? "kappa" : town.host} action="wave" once size={96} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold tracking-wider text-kappa-strong uppercase">
              Town {townIndex + 1} of {region!.towns.length} · {town.name}
            </p>
            <h2 className="text-2xl font-black">{place.name}</h2>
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
          </div>
          {stateOf(selected) === "current" ? (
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
