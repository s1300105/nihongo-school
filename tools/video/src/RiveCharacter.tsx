import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import RiveWebGL2, { type Artboard, type File as RiveFile, type RiveCanvas, type StateMachineInstance, type ViewModelInstance, type WrappedRenderer } from "@rive-app/webgl2-advanced";
import { staticFile, useCurrentFrame, useDelayRender, useVideoConfig } from "remotion";

/** From frame `at`, the character does `action` (a name from apps/web/src/lib/mascot.ts). */
export type Cue = { at: number; action: string };

type Loaded = { rive: RiveCanvas; file: RiveFile };
let loading: Promise<Loaded> | null = null;
// The engine and the file are loaded once for every character on the page.
const load = () =>
  (loading ??= (async () => {
    const rive = await RiveWebGL2({ locateFile: () => staticFile("rive.wasm") });
    const bytes = new Uint8Array(await (await fetch(staticFile("characters.riv"))).arrayBuffer());
    return { rive, file: await rive.load(bytes) };
  })());

type Sim = { artboard: Artboard; machine: StateMachineInstance; vmi: ViewModelInstance; renderer: WrappedRenderer; at: number };
// All characters are drawn in a box of this shape, standing on the same ground.
const RATIO = 390 / 480;
// Drawn larger than shown, so the character stays sharp when the camera moves in.
const DENSITY = 1.25;

/**
 * One character from the app's Rive file, drawn for exactly the current frame. Remotion's own <RemotionRiveCanvas>
 * plays plain animations only; these characters are moved by a state machine and its `action` value, so this
 * steps the state machine itself, from frame 0, one frame at a time. Going back in time starts it over.
 */
export const RiveCharacter: React.FC<{ artboard: string; width: number; cues: Cue[] }> = ({ artboard: name, width, cues }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { delayRender, continueRender } = useDelayRender();
  const canvas = useRef<HTMLCanvasElement>(null);
  const sim = useRef<Sim | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const height = Math.round(width * RATIO);

  useEffect(() => {
    const handle = delayRender(`Loading ${name}`);
    load().then((l) => {
      setLoaded(l);
      continueRender(handle);
    });
  }, [name, delayRender, continueRender]);

  useLayoutEffect(() => {
    const el = canvas.current;
    if (!loaded || !el) return;
    const { rive, file } = loaded;
    if (!sim.current || frame < sim.current.at) {
      const artboard = file.artboardByName(name);
      const machine = new rive.StateMachineInstance(artboard.stateMachineByName(`${name} Machine`), artboard);
      const vmi = file.defaultArtboardViewModel(artboard).defaultInstance();
      machine.bindViewModelInstance(vmi);
      artboard.bindViewModelInstance(vmi);
      sim.current = { artboard, machine, vmi, at: -1, renderer: sim.current?.renderer ?? rive.makeRenderer(el, true) };
    }
    const s = sim.current;
    while (s.at < frame) {
      s.at++;
      const cue = cues.find((c) => c.at === s.at);
      if (cue) s.vmi.enum("action").value = cue.action;
      s.machine.advanceAndApply(s.at === 0 ? 0 : 1 / fps);
    }
    s.renderer.clear();
    s.renderer.save();
    s.renderer.align(rive.Fit.contain, rive.Alignment.bottomCenter, { minX: 0, minY: 0, maxX: el.width, maxY: el.height }, s.artboard.bounds);
    s.artboard.draw(s.renderer);
    s.renderer.restore();
    s.renderer.flush();
    rive.resolveAnimationFrame();
  }, [loaded, frame, fps, name, cues]);

  return <canvas ref={canvas} width={Math.round(width * DENSITY)} height={Math.round(height * DENSITY)} style={{ width, height, display: "block" }} />;
};
