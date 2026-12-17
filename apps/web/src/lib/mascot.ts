/**
 * The characters: the kappa (the main character, who learns alongside the student) and four yokai friends.
 * All five are 3D, rendered as clips with a clear background (public/animations/mascot/). The Rive file
 * public/animations/kappa.riv is kept for guest yokai that have no clips (none in the app yet). Both are made
 * outside this repository (see docs/河童アニメーション_受け渡し.md and docs/3D妖怪マスコット_置き換え依頼.md). The app
 * relies only on the names below; a new export with the same names needs no code change.
 */
export const MASCOT_NAME = "Kappa";

export const KAPPA_RIV = "/animations/kappa.riv";
/** The view model property that picks the move (the same for all five). */
export const KAPPA_PROPERTY = "action";
/** Every artboard's (and clip's) size: the characters are drawn at this aspect ratio, standing on the same ground. */
export const KAPPA_WIDTH = 480;
export const KAPPA_HEIGHT = 390;

export const KAPPA_ACTIONS = [
  "idle", "walk",
  "joy", "anger", "sad", "fun",
  "spinpose", "twirl", "bow", "mie",
  "wave", "nod", "shake", "think", "surprise", "sleep",
] as const;
export type KappaAction = (typeof KAPPA_ACTIONS)[number];
/** The yokai have the kappa's moves but walk. */
export type YokaiAction = Exclude<KappaAction, "walk">;
export const YOKAI_ACTIONS = KAPPA_ACTIONS.filter((a): a is YokaiAction => a !== "walk");

export type YokaiId = "chochin" | "tengu" | "tanuki" | "kitsune";
/** "kappa-side" is the kappa seen from the side, the one that walks along the journey map. */
export type CharacterId = "kappa" | "kappa-side" | YokaiId;

/** The characters played from clips: the kappa, front and side, and the four yokai. Any other is drawn from kappa.riv. */
export type ClippedId = "kappa" | "kappa-side" | YokaiId;
const CLIPPED: ReadonlySet<CharacterId> = new Set<ClippedId>(["kappa", "kappa-side", "chochin", "tengu", "tanuki", "kitsune"]);
export const isClipped = (id: CharacterId): id is ClippedId => CLIPPED.has(id);

/**
 * The clips: `${MASCOT_CLIPS}/${id}_${clip}.${width}.mp4`, "stacked alpha" H.264 (the picture on top, its
 * clearness below; lib/stacked-alpha.ts puts them together on a clear canvas), each 240, 480 and 960 wide. Every
 * clip starts and ends standing, so one can follow another; the kappa's walk starts with walk_in and stops with
 * walk_out, which join standing to the stride. The yokai have every move but walking, in the same frame and on the
 * same ground as the kappa.
 */
export const MASCOT_CLIPS = "/animations/mascot";
export type KappaClip = KappaAction | "walk_in" | "walk_out";
/** The side view has the moves the walk along the map needs. */
export const SIDE_ACTIONS: ReadonlySet<KappaAction> = new Set(["idle", "walk", "joy", "anger", "sad", "fun"]);
/** These clips repeat; the rest play once and hold their last frame, standing. */
export const LOOPING_CLIPS: ReadonlySet<KappaClip> = new Set(["idle", "walk", "think", "sleep"]);
export const CLIP_WIDTHS = [240, 480, 960] as const;
export type ClipWidth = (typeof CLIP_WIDTHS)[number];
/** The move the clips can show: the side view stands for a move it does not have. */
export const clipMove = (id: ClippedId, a: KappaAction): KappaAction => (id === "kappa-side" && !SIDE_ACTIONS.has(a) ? "idle" : a);
/** What plays on the way from one move to the next: into and out of the walk, its joins first. */
export const clipsBetween = (from: KappaAction | null, to: KappaAction): KappaClip[] =>
  to === "walk" ? (from === "walk" ? ["walk"] : ["walk_in", "walk"]) : from === "walk" ? ["walk_out", to] : [to];
export const clipUrl = (id: ClippedId, clip: KappaClip, width: ClipWidth) => `${MASCOT_CLIPS}/${id}_${clip}.${width}.mp4`;

type Character = { name: string; artboard: string; machine: string; still: string };
const character = (name: string, artboard: string, id: CharacterId): Character => ({
  name,
  artboard,
  machine: `${artboard} Machine`,
  // The character standing (its idle pose), shown while the animation loads.
  still: isClipped(id) ? `${MASCOT_CLIPS}/${id}-idle.webp` : `/animations/${id}-idle.webp`,
});
export const CHARACTERS: Record<CharacterId, Character> = {
  kappa: character(MASCOT_NAME, "KappaFront", "kappa"),
  "kappa-side": character(MASCOT_NAME, "Kappa", "kappa-side"),
  chochin: character("Chochin", "Chochin", "chochin"),
  tengu: character("Tengu", "Tengu", "tengu"),
  tanuki: character("Tanuki", "Tanuki", "tanuki"),
  kitsune: character("Kitsune", "Kitsune", "kitsune"),
};
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];

/** How long one loop of each move lasts in kappa.riv, to play it once and then go back (clips end on their own). */
export const KAPPA_LOOP_MS: Partial<Record<KappaAction, number>> = {
  joy: 1600, anger: 1600, sad: 4000, fun: 2000,
  spinpose: 2500, twirl: 2000, bow: 2833, mie: 2833,
  wave: 2000, nod: 1500, shake: 1200, think: 3000, surprise: 2000, sleep: 4000,
};

/** For people who ask for less motion: spins and jumps become a nod, the rest stay. */
const BIG: ReadonlySet<KappaAction> = new Set(["joy", "spinpose", "twirl", "bow", "mie", "surprise"]);
export const calmer = (a: KappaAction): KappaAction => (BIG.has(a) ? "nod" : a);

/** What the in-game money is called (kappa love cucumbers). */
export const COIN = { one: "cucumber", many: "cucumbers" } as const;
export const coins = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? COIN.one : COIN.many}`;
