/**
 * The mascot: its name and its animation. The animation is a Rive file, public/animations/kappa.riv, made
 * outside this repository (see docs/河童アニメーション_受け渡し.md). The app relies only on the names below;
 * a new export of the file with the same names needs no code change.
 */
export const MASCOT_NAME = "Kappa";

export const KAPPA_RIV = "/animations/kappa.riv";
/** The mascot standing (the idle pose), shown while the animation loads. */
export const KAPPA_STILL = "/animations/kappa-idle.webp";
export const KAPPA_ARTBOARD = "KappaFront";
export const KAPPA_MACHINE = "KappaFront Machine";
/** The view model property that picks the move. */
export const KAPPA_PROPERTY = "action";
/** The artboard's size: the mascot is drawn at this aspect ratio. */
export const KAPPA_WIDTH = 480;
export const KAPPA_HEIGHT = 390;

export const KAPPA_ACTIONS = [
  "idle", "walk",
  "joy", "anger", "sad", "fun",
  "spinpose", "twirl", "bow", "mie",
  "wave", "nod", "shake", "think", "surprise", "sleep",
] as const;
export type KappaAction = (typeof KAPPA_ACTIONS)[number];

/** How long one loop of each move lasts, to play it once and then go back. */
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
