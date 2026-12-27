import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  calmer,
  CHARACTER_IDS,
  CHARACTERS,
  CLIP_WIDTHS,
  clipMove,
  clipsBetween,
  clipUrl,
  GUEST_ACTIONS,
  GUEST_IDS,
  HOMEWORK_REACTIONS,
  HOMEWORK_WAITS,
  type HomeworkReaction,
  isClipped,
  isStandIn,
  KAPPA_ACTIONS,
  KAPPA_LOOP_MS,
  KAPPA_PROPERTY,
  LESSON_MOVES,
  lessonMove,
  lessonMovesAhead,
  LOOPING_CLIPS,
  TALK,
  type KappaClip,
  SHOWS,
  SIDE_ACTIONS,
  YOKAI_ACTIONS,
  type YokaiId,
} from "./mascot";
import { pickWidth } from "./stacked-alpha";

// The animation file is made outside this repository; these are the names the app relies on.
const YOKAI_IDS: YokaiId[] = ["chochin", "tengu", "tanuki", "kitsune"];
const riv = readFileSync(new URL("../../public/animations/kappa.riv", import.meta.url)).toString("latin1");

describe("kappa.riv", () => {
  it("is a Rive file with the property the app uses", () => {
    expect(riv.startsWith("RIVE")).toBe(true);
    expect(riv).toContain(KAPPA_PROPERTY);
  });

  // Kept for guest yokai; the regular four still have their artboards there.
  it.each(YOKAI_IDS)("still has the %s's artboard and state machine", (id) => {
    expect(riv).toContain(CHARACTERS[id].artboard);
    expect(riv).toContain(CHARACTERS[id].machine);
  });

  it("has every move the app can ask for", () => {
    for (const a of KAPPA_ACTIONS) expect(riv).toContain(a);
  });
});

const exists = (path: string) => existsSync(new URL(`../../public${path}`, import.meta.url));

describe("the clips", () => {
  it("plays every character from clips, but a guest whose clips have not come", () => {
    expect(CHARACTER_IDS.filter((id) => !isClipped(id) && !isStandIn(id))).toEqual([]);
  });

  it.each(GUEST_IDS)("has the %s's clips or its stand-in", (id) => {
    if (isStandIn(id)) {
      expect(CHARACTERS[id].still).toBe(`/guests/${id}.svg`);
      expect(exists(CHARACTERS[id].still)).toBe(true);
      return;
    }
    for (const a of GUEST_ACTIONS) for (const w of [240, 480] as const) expect(exists(clipUrl(id, a, w)), `${id} ${a}.${w}`).toBe(true);
    expect(exists(CHARACTERS[id].still)).toBe(true);
    // a move it does not have stands idle, and it is never asked for wider than 480
    expect(clipMove(id, "bow")).toBe("idle");
    expect(clipUrl(id, "idle", 960)).toBe(`/animations/mascot/${id}_idle.480.mp4`);
  });

  it.each(YOKAI_IDS)("has every move of the %s but walking at every width, and a still", (id) => {
    for (const a of YOKAI_ACTIONS) for (const w of CLIP_WIDTHS) expect(exists(clipUrl(id, a, w)), `${id} ${a}.${w}`).toBe(true);
    expect(CHARACTERS[id].still).toBe(`/animations/mascot/${id}-idle.webp`);
    expect(exists(CHARACTERS[id].still)).toBe(true);
  });

  const joins: KappaClip[] = ["walk_in", "walk_out"];
  it.each([
    ["kappa", [...KAPPA_ACTIONS, ...joins]],
    ["kappa-side", [...SIDE_ACTIONS, ...joins]],
  ] as const)("has every clip of the %s at every width, and a still", (id, clips) => {
    for (const c of clips) for (const w of CLIP_WIDTHS) expect(exists(clipUrl(id, c, w)), `${id} ${c}.${w}`).toBe(true);
    expect(CHARACTERS[id].still).toContain("/mascot/");
    expect(exists(CHARACTERS[id].still)).toBe(true);
  });

  it.each(SHOWS)("has the kappa's %s, at most 480 wide, and no other character's", (show) => {
    for (const w of CLIP_WIDTHS) expect(exists(clipUrl("kappa", show, w)), `${show}.${w}`).toBe(true);
    expect(clipUrl("kappa", show, 960)).toBe(`/animations/mascot/kappa_${show}.480.mp4`);
    expect(clipMove("kappa", show)).toBe(show);
    expect(clipMove("kappa-side", show)).toBe("idle");
    expect(calmer(show)).toBe("nod");
    // … and laid on the loading screen's paper (scripts/loading-clips.sh)
    expect(exists(`/animations/loading/kappa_${show}.mp4`)).toBe(true);
  });

  it.each([...HOMEWORK_WAITS, ...(Object.keys(HOMEWORK_REACTIONS) as HomeworkReaction[])])("has the kappa's %s for his homework, at most 480 wide, and no other character's", (move) => {
    for (const w of [240, 480] as const) expect(exists(clipUrl("kappa", move, w)), `${move}.${w}`).toBe(true);
    expect(clipUrl("kappa", move, 960)).toBe(clipUrl("kappa", move, 480));
    expect(clipMove("kappa", move)).toBe(move);
    expect(clipMove("kappa-side", move)).toBe("idle");
    expect(clipMove("tanuki", move)).toBe("idle");
  });

  it.each(LESSON_MOVES)("has the kappa's %s for the lesson, at most 480 wide, and no other character's", (move) => {
    for (const w of [240, 480] as const) expect(exists(clipUrl("kappa", move, w)), `${move}.${w}`).toBe(true);
    expect(clipUrl("kappa", move, 960)).toBe(clipUrl("kappa", move, 480));
    expect(clipMove("kappa", move)).toBe(move);
    expect(clipMove("kappa-side", move)).toBe("idle");
    expect(clipMove("tanuki", move)).toBe("idle");
    expect(calmer(move)).toBe(move === "listen" ? "idle" : "nod");
  });

  it.each(["kappa", ...YOKAI_IDS, ...GUEST_IDS] as const)("has the %s talking, at most 480 wide, repeating", (id) => {
    for (const w of [240, 480] as const) expect(exists(clipUrl(id, TALK, w)), `${id} ${w}`).toBe(true);
    expect(clipUrl(id, TALK, 960)).toBe(clipUrl(id, TALK, 480));
    expect(clipMove(id, TALK)).toBe(TALK);
    expect(LOOPING_CLIPS.has(TALK)).toBe(true);
    expect(calmer(TALK)).toBe(TALK);
  });

  it("varies the kappa's reactions in a lesson, never shaking his head at a wrong answer", () => {
    expect([0, 1, 2].map((t) => lessonMove({ right: true }, 1, t, false))).toEqual(["clap", "fistpump", "joy"]);
    // all right from the start: each of the three still comes round between the splashes
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((t) => lessonMove({ right: true }, t + 1, t, false))).toEqual(["clap", "fistpump", "splash", "fistpump", "joy", "splash", "joy", "clap", "splash"]);
    expect([0, 1].map((t) => lessonMove({ right: false }, 0, t, false))).toEqual(["almost", "cheerup"]);
    expect(lessonMove({ right: true }, 3, 1, false)).toBe("splash");
    expect(lessonMove({ right: true }, 6, 2, false)).toBe("splash");
    expect(lessonMove({ right: true }, 4, 0, false)).toBe("clap");
    expect(lessonMove(null, 0, 0, true)).toBe("listen");
    expect(lessonMove(null, 0, 0, false)).toBe("idle");
    expect(lessonMovesAhead(1, 2)).toEqual(["splash", "cheerup"]);
  });

  it("does not have the side view talk", () => {
    expect(clipMove("kappa-side", TALK)).toBe("idle");
  });

  it("picks the smallest width that is sharp enough on the screen", () => {
    expect(pickWidth(96, 2)).toBe(240);
    expect(pickWidth(96, 3)).toBe(240);
    expect(pickWidth(240, 1)).toBe(240);
    expect(pickWidth(340, 1)).toBe(480);
    expect(pickWidth(340, 3)).toBe(480);
    expect(pickWidth(420, 2)).toBe(960);
  });

  it("joins standing to the walk and back", () => {
    expect(clipsBetween(null, "walk")).toEqual(["walk_in", "walk"]);
    expect(clipsBetween("idle", "walk")).toEqual(["walk_in", "walk"]);
    expect(clipsBetween("walk", "idle")).toEqual(["walk_out", "idle"]);
    expect(clipsBetween("walk", "joy")).toEqual(["walk_out", "joy"]);
    expect(clipsBetween("idle", "wave")).toEqual(["wave"]);
  });

  it("stands the side view still for a move it does not have", () => {
    expect(clipMove("kappa-side", "wave")).toBe("idle");
    expect(clipMove("kappa-side", "joy")).toBe("joy");
    expect(clipMove("kappa", "wave")).toBe("wave");
  });
});

describe("moves", () => {
  it("knows how long each move but idle and walk lasts", () => {
    expect(KAPPA_ACTIONS.filter((a) => !KAPPA_LOOP_MS[a])).toEqual(["idle", "walk"]);
  });

  it("gives the yokai every move but walking", () => {
    expect(YOKAI_ACTIONS).toHaveLength(KAPPA_ACTIONS.length - 1);
    expect(YOKAI_ACTIONS).not.toContain("walk");
  });

  it("turns spins and jumps into a nod for less motion", () => {
    expect(calmer("spinpose")).toBe("nod");
    expect(calmer("joy")).toBe("nod");
    expect(calmer("sad")).toBe("sad");
    expect(calmer("idle")).toBe("idle");
  });
});
