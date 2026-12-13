import React, { useEffect, useMemo } from "react";
import { loadFont } from "@remotion/fonts";
import { Audio } from "@remotion/media";
import { AbsoluteFill, interpolate, Sequence, spring, staticFile, useCurrentFrame, useDelayRender, useVideoConfig } from "remotion";
import { type Cue, RiveCharacter } from "./RiveCharacter";
import type { Block, EpisodeProps, Scene } from "./types";

// Started once; the first frame waits for it (below).
const fonts = Promise.all(
  [
    ["Nunito", "nunito-latin-800-normal.woff2", "800"],
    ["Nunito", "nunito-latin-900-normal.woff2", "900"],
    ["Zen Maru Gothic", "zen-maru-gothic-japanese-700-normal.woff2", "700"],
    ["Zen Maru Gothic", "zen-maru-gothic-japanese-900-normal.woff2", "900"],
  ].map(([family, file, weight]) => loadFont({ family, url: staticFile(`fonts/${file}`), weight })),
);

// The app's colours (apps/web/src/app/globals.css).
const INK = "#1c1917";
const BRAND = "#d9480f";
const KAPPA = "#22a565";
const KAPPA_STRONG = "#168049";
const LATIN = '"Nunito", "Zen Maru Gothic", "Noto Color Emoji", sans-serif';
const JP = '"Zen Maru Gothic", sans-serif';

const ARTBOARDS: Record<string, string> = {
  kappa: "KappaFront", chochin: "Chochin", tengu: "Tengu", tanuki: "Tanuki", kitsune: "Kitsune", oni: "Oni", nekomata: "Nekomata",
  karakasa: "Karakasa", zashiki: "Zashiki", baku: "Baku", kamaitachi: "Kamaitachi", yukinko: "Yukinko", ningyo: "Ningyo",
};
// One loop of each move, in seconds (apps/web/src/lib/mascot.ts); after it the character stands again.
const LOOP: Record<string, number> = { joy: 1.6, anger: 1.6, sad: 4, fun: 2, spinpose: 2.5, twirl: 2, bow: 2.833, mie: 2.833, wave: 2, nod: 1.5, shake: 1.2, think: 3, surprise: 2, sleep: 4 };

const GROUND = 1580; // where the characters' feet are
const WHO_WIDTH = 560;
const WHO_HEIGHT = 455;
const ZOOM = 1.08; // how far the camera moves in on whoever speaks

/** 0 → 1 with a little bounce past 1, starting at frame `from`. */
const usePop = (from: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - from, fps, config: { damping: 11, stiffness: 170, mass: 0.7 } });
};
/** 0 → 1 without a bounce. */
const glide = (frame: number, from: number, fps: number) => spring({ frame: frame - from, fps, config: { damping: 200 }, durationInFrames: Math.round(fps * 0.6) });

const Words: React.FC<{ block: Block; size: "card" | "bubble"; lit?: number }> = ({ block, size, lit = 0 }) => {
  const card = size === "card";
  const ja = block.ja ?? "";
  const long = ja.length > 6;
  let seen = 0;
  return (
    <>
      {block.emoji && card ? <div style={{ fontFamily: '"Noto Color Emoji"', fontSize: 120, lineHeight: 1.1 }}>{block.emoji}</div> : null}
      <div style={{ fontFamily: JP, fontWeight: 900, fontSize: card ? (long ? 92 : 136) : 62, lineHeight: 1.3, whiteSpace: "nowrap" }}>
        {[...ja].map((ch, i) => {
          // Each character turns green as it is spoken; spaces do not count.
          const on = ch.trim() !== "" && seen++ < lit;
          return <span key={i} style={{ color: on ? KAPPA_STRONG : INK }}>{ch}</span>;
        })}
      </div>
      {block.romaji ? <div style={{ fontSize: card ? 54 : 36, color: "#78716c" }}>{block.romaji}</div> : null}
      {block.en ? <div style={{ marginTop: card ? 10 : 0, fontSize: card ? 70 : 44, fontWeight: 900, color: BRAND }}>{block.en}</div> : null}
    </>
  );
};

const Cloud: React.FC<{ x: number; y: number; w: number; speed: number }> = ({ x, y, w, speed }) => {
  const frame = useCurrentFrame();
  const left = ((x + frame * speed + 300) % 1500) - 300;
  return <div style={{ position: "absolute", left, top: y, width: w, height: w * 0.3, borderRadius: w, background: "#fff", opacity: 0.8 }} />;
};

const Background: React.FC = () => (
  <>
    <AbsoluteFill style={{ background: "linear-gradient(#aee3ff 0%, #d8f3ff 40%, #e8f8ef 70%)" }} />
    <div style={{ position: "absolute", left: 790, top: 250, width: 190, height: 190, borderRadius: "50%", background: "#ffe38a", boxShadow: "0 0 90px 50px rgba(255, 227, 138, .55)" }} />
    <Cloud x={60} y={560} w={240} speed={0.5} />
    <Cloud x={700} y={300} w={280} speed={0.3} />
    <Cloud x={520} y={940} w={190} speed={0.7} />
    <div style={{ position: "absolute", left: -420, top: 1330, width: 1100, height: 700, borderRadius: "50%", background: "#b9e6c4" }} />
    <div style={{ position: "absolute", left: 420, top: 1390, width: 1200, height: 700, borderRadius: "50%", background: "#9fdcae" }} />
    <div style={{ position: "absolute", left: -100, top: GROUND - 40, width: 1280, height: 500, background: `linear-gradient(#5cc487, ${KAPPA} 55%)` }} />
    <div style={{ position: "absolute", left: -100, top: GROUND - 40, width: 1280, height: 14, background: "#7fd6a0" }} />
  </>
);

export const Episode: React.FC<EpisodeProps> = ({ series, durationInFrames, scenes }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { delayRender, continueRender } = useDelayRender();
  useEffect(() => {
    const handle = delayRender("Loading fonts");
    fonts.then(() => continueRender(handle));
  }, [delayRender, continueRender]);

  // Everyone in the episode, in the order they come on, with what they do and when.
  const cast = useMemo(() => {
    const names = [...new Set(scenes.flatMap((s) => Object.keys(s.cast ?? {})))];
    return names.map((who, i) => {
      const cues: Cue[] = [];
      for (const s of scenes) {
        const action = s.cast?.[who] ?? "idle";
        cues.push({ at: s.from, action });
        const loop = Math.round((LOOP[action] ?? 0) * fps);
        if (loop && loop < s.frames) cues.push({ at: s.from + loop, action: "idle" });
      }
      const home = names.length === 1 ? 540 : [300, 780][i % 2];
      return { who, cues, home, enterAt: scenes.find((s) => s.cast && who in s.cast)?.from ?? 0 };
    });
  }, [scenes, fps]);

  if (scenes.length === 0) return <AbsoluteFill style={{ background: "#e8f8ef" }} />;
  const index = Math.max(0, scenes.findLastIndex((s) => frame >= s.from));
  const scene = scenes[index];
  const before: Scene | undefined = scenes[index - 1];
  const second = cast[1]?.enterAt ?? Infinity;

  // The camera moves in on whoever has the speech bubble, and back out when nobody has.
  const aim = (s?: Scene) => {
    const speaker = cast.find((c) => c.who === s?.bubble?.who);
    if (speaker) return { zoom: ZOOM, x: speaker.home, y: GROUND };
    // Before a second character is on, the first stands in the middle.
    const x = s && s.from >= second ? cast[0].home : 540;
    if (s?.focus === "head") return { zoom: 1.35, x, y: GROUND - 300 };
    if (s?.focus === "close") return { zoom: 1.15, x, y: GROUND };
    return { zoom: 1, x: 540, y: GROUND };
  };
  const moved = glide(frame, scene.from, fps);
  const [a, b] = [aim(before), aim(scene)];
  const camera = { zoom: interpolate(moved, [0, 1], [a.zoom, b.zoom]), x: interpolate(moved, [0, 1], [a.x, b.x]), y: interpolate(moved, [0, 1], [a.y, b.y]) };

  // A card that stays from the scene before does not pop again.
  let cardSince = scene.from;
  for (let i = index; i > 0 && scenes[i - 1].card && JSON.stringify(scenes[i - 1].card) === JSON.stringify(scene.card); i--) cardSince = scenes[i - 1].from;

  return (
    <AbsoluteFill style={{ fontFamily: LATIN, fontWeight: 800, color: INK, overflow: "hidden" }}>
      <AbsoluteFill style={{ scale: camera.zoom, transformOrigin: `${camera.x}px ${camera.y}px` }}>
        <Background />
        {scene.rain ? <Rain key={index} emoji={scene.rain} from={scene.from} /> : null}
        {cast.map((c, i) => {
          const x = i === 0 ? interpolate(glide(frame, second, fps), [0, 1], [540, c.home]) : interpolate(glide(frame, c.enterAt, fps), [0, 1], [c.home + 700, c.home]);
          const say = scene.says.find((s) => s.voice === c.who);
          const speaking = say && frame >= say.from && frame < say.from + say.frames;
          // No mouth to move yet, so whoever speaks bobs a little and leans towards the other.
          const bob = speaking ? Math.sin(((frame - say.from) * Math.PI * 2) / 8) * 0.03 : 0;
          const bubble = scene.bubble?.who === c.who ? scene.bubble : null;
          const letters = bubble ? [...bubble.ja].filter((ch) => ch.trim() !== "").length : 0;
          const lit = say ? Math.ceil(interpolate(frame, [say.from, say.from + say.frames], [0, letters], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })) : 0;
          return (
            <React.Fragment key={c.who}>
              <div
                style={{
                  position: "absolute", left: x - WHO_WIDTH / 2, top: GROUND - WHO_HEIGHT * 0.903, width: WHO_WIDTH, height: WHO_HEIGHT,
                  transformOrigin: "50% 90%", scale: `${1 - bob} ${1 + bob}`, rotate: `${speaking ? (c.home < 540 ? 2 : -2) : 0}deg`,
                  visibility: frame >= c.enterAt ? "visible" : "hidden",
                }}
              >
                <RiveCharacter artboard={ARTBOARDS[c.who]} width={WHO_WIDTH} cues={c.cues} />
              </div>
              {bubble ? <Bubble block={bubble} x={x} from={scene.from} lit={lit} /> : null}
            </React.Fragment>
          );
        })}
      </AbsoluteFill>

      <div style={{ position: "absolute", left: 0, top: 150, width: 1080, textAlign: "center" }}>
        <span style={{ display: "inline-block", padding: "14px 38px", borderRadius: 60, background: "#fff", color: KAPPA_STRONG, fontSize: 40, fontWeight: 900, boxShadow: "0 8px 0 rgba(22, 128, 73, .18)" }}>{series}</span>
      </div>
      {scene.title ? <Title key={index} scene={scene} still={index === 0} /> : null}
      {scene.card ? <Card key={cardSince} block={scene.card} from={cardSince} /> : null}
      {scene.caption ? <Caption key={index} scene={scene} /> : null}
      <div style={{ position: "absolute", left: 0, top: 0, height: 14, width: (1080 * frame) / durationInFrames, background: BRAND, borderRadius: "0 14px 14px 0" }} />

      {scenes.map((s, i) => (
        <React.Fragment key={i}>
          {s.sfx ? <Sequence from={s.from} layout="none"><Audio src={staticFile(`sounds/${s.sfx}.mp3`)} volume={0.5} /></Sequence> : null}
          {s.says.map((say, j) => <Sequence key={j} from={say.from} layout="none"><Audio src={staticFile(say.src)} /></Sequence>)}
        </React.Fragment>
      ))}
    </AbsoluteFill>
  );
};

const Title: React.FC<{ scene: Scene; still: boolean }> = ({ scene, still }) => {
  const frame = useCurrentFrame();
  const pop = usePop(scene.from);
  // The opening frame is the thumbnail, so the first title is there from the start.
  return (
    <div style={{ position: "absolute", left: 80, top: 380, width: 920, textAlign: "center", scale: still ? 1 : pop }}>
      <div style={{ fontSize: 124, lineHeight: 1.08, fontWeight: 900 }}>{scene.title}</div>
      {scene.sub ? <div style={{ marginTop: 28, fontSize: 58, color: KAPPA_STRONG }}>{scene.sub}</div> : null}
      {scene.timer ? (
        // Time left to say it: the bar runs down over the scene.
        <div style={{ margin: "44px auto 0", width: 560, height: 26, borderRadius: 26, background: "rgba(255,255,255,.8)", overflow: "hidden" }}>
          <div style={{ height: 26, borderRadius: 26, background: KAPPA, width: interpolate(frame, [scene.from, scene.from + scene.frames], [560, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }} />
        </div>
      ) : null}
    </div>
  );
};

const Card: React.FC<{ block: Block; from: number }> = ({ block, from }) => (
  <div style={{ position: "absolute", left: 90, top: 270, width: 900, padding: "36px 40px 44px", borderRadius: 64, background: "#fff", textAlign: "center", boxShadow: "0 14px 0 rgba(28, 25, 23, .10)", scale: usePop(from) }}>
    <Words block={block} size="card" />
  </div>
);

const Bubble: React.FC<{ block: Block; x: number; from: number; lit: number }> = ({ block, x, from, lit }) => {
  const centre = Math.min(680, Math.max(400, x));
  return (
    <div style={{ position: "absolute", left: centre - 360, bottom: 1920 - (GROUND - WHO_HEIGHT * 0.903) + 10, width: 720, padding: "28px 30px 30px", borderRadius: 48, background: "#fff", textAlign: "center", boxShadow: "0 10px 0 rgba(28, 25, 23, .10)", transformOrigin: "50% 100%", scale: usePop(from) }}>
      <div style={{ position: "absolute", left: 360 + (x - centre) - 24, bottom: -22, width: 48, height: 48, background: "#fff", rotate: "45deg", borderRadius: 8 }} />
      <div style={{ position: "relative" }}><Words block={block} size="bubble" lit={lit} /></div>
    </div>
  );
};

/** What the storyteller says, between the card and the characters; each word turns orange as it is spoken. */
const Caption: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const words = (scene.caption ?? "").split(" ");
  const first = scene.says[0];
  const last = scene.says.at(-1);
  const lit = first && last ? Math.ceil(interpolate(frame, [first.from, last.from + last.frames], [0, words.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })) : words.length;
  return (
    <div style={{ position: "absolute", left: 80, top: 880, width: 920, textAlign: "center", fontSize: 62, lineHeight: 1.22, fontWeight: 900, WebkitTextStroke: "14px #fff", paintOrder: "stroke fill", scale: usePop(scene.from) }}>
      {words.map((w, i) => <span key={i} style={{ color: i < lit ? BRAND : INK }}>{w} </span>)}
    </div>
  );
};

/** Emoji falling behind the characters, the same way every time. */
const Rain: React.FC<{ emoji: string; from: number }> = ({ emoji, from }) => {
  const frame = useCurrentFrame();
  return (
    <>
      {Array.from({ length: 14 }, (_, i) => {
        const t = frame - from - i * 4;
        const x = 60 + ((i * 397) % 960);
        return t < 0 ? null : (
          <div key={i} style={{ position: "absolute", left: x, top: -160 + t * (16 + (i % 4) * 3), fontFamily: '"Noto Color Emoji"', fontSize: 96 + (i % 3) * 24, rotate: `${(i * 47) % 360 + t * 3}deg` }}>{emoji}</div>
        );
      })}
    </>
  );
};
