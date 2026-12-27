/**
 * The characters: the kappa (the main character, who learns alongside the student) and four yokai friends.
 * All five are 3D, rendered as clips with a clear background (public/animations/mascot/). The Rive file
 * public/animations/kappa.riv is kept for yokai that have no clips (none in the app). The town guests of N4 come
 * as clips too, one by one; until then each stands in as a still picture (public/guests/). The clips are made
 * outside this repository (see docs/キャラクター素材の受け渡し.md). The app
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
/** The kappa's little shows while the map loads (journey/cover.tsx): clips only, 240 and 480 wide, of the front view. */
export const SHOWS = ["dance", "cucumber", "dish", "sing"] as const;
export type Show = (typeof SHOWS)[number];
const isShow = (a: string): a is Show => (SHOWS as readonly string[]).includes(a);
/**
 * How the kappa takes the corrections of his homework (lib/lesson/kappa-mood.ts): clips only, 240 and 480 wide, of the
 * front view. The waits repeat and keep their face throughout; each reaction plays once, from standing into the wait
 * named beside it (docs/キャラクター素材の受け渡し.md, 3 節), or back to standing.
 */
export const HOMEWORK_WAITS = ["proud", "showoff", "nervous", "peekaboo", "careful", "inspect", "hopeful"] as const;
export type HomeworkWait = (typeof HOMEWORK_WAITS)[number];
export const HOMEWORK_REACTIONS = {
  doubletake: "nervous",
  paperpanic: "peekaboo",
  puzzled: "inspect",
  aha: "hopeful",
  rewrite: "careful",
  hanamaru: "idle",
  medal: "idle",
} as const satisfies Record<string, HomeworkWait | "idle">;
export type HomeworkReaction = keyof typeof HOMEWORK_REACTIONS;
const isHomework = (a: string): a is HomeworkWait | HomeworkReaction => (HOMEWORK_WAITS as readonly string[]).includes(a) || a in HOMEWORK_REACTIONS;
/**
 * How the kappa beside the lesson's button takes each answer (components/play/player.tsx): clips only, 240 and 480 wide,
 * of the front view. Right: clap, fistpump (and joy); several right in a row: splash; wrong: almost, cheerup, never a
 * shake of the head; waiting for an answer to something heard or said: listen, which repeats.
 */
export const LESSON_MOVES = ["clap", "fistpump", "splash", "almost", "cheerup", "listen"] as const;
export type LessonMove = (typeof LESSON_MOVES)[number];
const isLesson = (a: string): a is LessonMove => (LESSON_MOVES as readonly string[]).includes(a);
/**
 * The move of the kappa beside the lesson's button (the tengu at his gate keeps joy and shake): on an answer, a reaction
 * that changes from one question to the next (`turn`, its place in the lesson), the splash on every third right answer in a row (`combo`, this
 * one counted); while waiting, listening when the question is heard or said (`heard`), else standing.
 */
export function lessonMove(result: { right: boolean } | null, combo: number, turn: number, heard: boolean): KappaAction {
  if (!result) return heard ? "listen" : "idle";
  if (!result.right) return turn % 2 ? "cheerup" : "almost";
  if (combo >= 3 && combo % 3 === 0) return "splash";
  // (shifted every three questions, so that the splash on every third takes the place of each in turn)
  return (["clap", "fistpump", "joy"] as const)[(turn + Math.floor(turn / 3)) % 3];
}
/** What the kappa may do after the question at `turn`, fetched ahead while it is asked. */
export const lessonMovesAhead = (turn: number, combo: number): KappaAction[] => [
  lessonMove({ right: true }, combo + 1, turn, false),
  lessonMove({ right: false }, 0, turn, false),
];
/** Set (in sessionStorage) when a lesson is finished, so that the 3D kappa on the map is glad when it is next shown. */
export const KAPPA_JOY_KEY = "kappa-joy";
/** Talking while a voice plays on a call (components/play/call.tsx), repeating: the kappa and the yokai of the front view and the guests, 240 and 480 wide. */
export const TALK = "talk";
export type KappaAction = (typeof KAPPA_ACTIONS)[number] | Show | HomeworkWait | HomeworkReaction | LessonMove | typeof TALK;
/** The yokai have the kappa's moves but walk, the shows, the homework's and the lesson's. */
export type YokaiAction = Exclude<KappaAction, "walk" | Show | HomeworkWait | HomeworkReaction | LessonMove>;
export const YOKAI_ACTIONS = KAPPA_ACTIONS.filter((a): a is Exclude<(typeof KAPPA_ACTIONS)[number], "walk"> => a !== "walk");

export type YokaiId = "chochin" | "tengu" | "tanuki" | "kitsune";
/** The town guests of N4 (docs/世界観.md, 4.5 節): one in each town, who calls the student from there. */
export const GUEST_IDS = ["ittan", "karakasa", "zashiki", "amabie", "ningyo", "oni", "nekomata", "baku"] as const;
export type GuestId = (typeof GUEST_IDS)[number];
export const isGuest = (id: string): id is GuestId => (GUEST_IDS as readonly string[]).includes(id);
/** "kappa-side" is the kappa seen from the side, the one that walks along the journey map. */
export type CharacterId = "kappa" | "kappa-side" | YokaiId | GuestId;

/**
 * The guests whose clips have come from the animation team (public/animations/mascot/, like the yokai): only the
 * moves in GUEST_ACTIONS (the rest stand idle), 240 and 480 wide. A guest not here yet stands in as a still picture
 * of its own (public/guests/<id>.svg, a soft shape in its town's colour), with no animation and nothing else fetched.
 */
const GUEST_CLIPS: ReadonlySet<GuestId> = new Set<GuestId>(GUEST_IDS);
export const GUEST_ACTIONS: ReadonlySet<KappaAction> = new Set(["idle", "joy", "sad", "think", "wave", "nod", TALK]);
/** The widest clips of the guests, and of the kappa's shows and homework. */
export const GUEST_CLIP_WIDTH = 480;

/** The characters played from clips: the kappa, front and side, the four yokai, and the guests whose clips have come.
 * A guest without clips is a still picture (isStandIn); any other character is drawn from kappa.riv. */
export type ClippedId = "kappa" | "kappa-side" | YokaiId | GuestId;
const CLIPPED: ReadonlySet<CharacterId> = new Set<ClippedId>(["kappa", "kappa-side", "chochin", "tengu", "tanuki", "kitsune", ...GUEST_CLIPS]);
export const isClipped = (id: CharacterId): id is ClippedId => CLIPPED.has(id);
export const isStandIn = (id: CharacterId): boolean => isGuest(id) && !CLIPPED.has(id);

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
export const LOOPING_CLIPS: ReadonlySet<KappaClip> = new Set(["idle", "walk", "think", "sleep", ...HOMEWORK_WAITS, "listen", TALK]);
export const CLIP_WIDTHS = [240, 480, 960] as const;
export type ClipWidth = (typeof CLIP_WIDTHS)[number];
/** The move the clips can show: a character stands for a move it does not have. */
export const clipMove = (id: ClippedId, a: KappaAction): KappaAction =>
  (id !== "kappa" && (isShow(a) || isHomework(a) || isLesson(a))) || (id === "kappa-side" && !SIDE_ACTIONS.has(a)) || (isGuest(id) && !GUEST_ACTIONS.has(a)) ? "idle" : a;
/** What plays on the way from one move to the next: into and out of the walk, its joins first. */
export const clipsBetween = (from: KappaAction | null, to: KappaAction): KappaClip[] =>
  to === "walk" ? (from === "walk" ? ["walk"] : ["walk_in", "walk"]) : from === "walk" ? ["walk_out", to] : [to];
export const clipUrl = (id: ClippedId, clip: KappaClip, width: ClipWidth) =>
  `${MASCOT_CLIPS}/${id}_${clip}.${isGuest(id) || isShow(clip) || isHomework(clip) || isLesson(clip) || clip === TALK ? Math.min(width, GUEST_CLIP_WIDTH) : width}.mp4`;

type Character = { name: string; artboard: string; machine: string; still: string };
const character = (name: string, artboard: string, id: CharacterId): Character => ({
  name,
  artboard,
  machine: `${artboard} Machine`,
  // The character standing (its idle pose), shown while the animation loads.
  still: isStandIn(id) ? `/guests/${id}.svg` : isClipped(id) ? `${MASCOT_CLIPS}/${id}-idle.webp` : `/animations/${id}-idle.webp`,
});
export const CHARACTERS: Record<CharacterId, Character> = {
  kappa: character(MASCOT_NAME, "KappaFront", "kappa"),
  "kappa-side": character(MASCOT_NAME, "Kappa", "kappa-side"),
  chochin: character("Chochin", "Chochin", "chochin"),
  tengu: character("Tengu", "Tengu", "tengu"),
  tanuki: character("Tanuki", "Tanuki", "tanuki"),
  kitsune: character("Kitsune", "Kitsune", "kitsune"),
  // The guests, by the names they go by in a talk (the friends' book has their full names: lib/friends.ts).
  ittan: character("Ittan", "Ittan", "ittan"),
  karakasa: character("Kasa", "Karakasa", "karakasa"),
  zashiki: character("Warashi", "Zashiki", "zashiki"),
  amabie: character("Amabie", "Amabie", "amabie"),
  ningyo: character("Ningyo", "Ningyo", "ningyo"),
  oni: character("Oni", "Oni", "oni"),
  nekomata: character("Nekomata", "Nekomata", "nekomata"),
  baku: character("Baku", "Baku", "baku"),
};
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];

/** How long one loop of each move lasts in kappa.riv, to play it once and then go back (clips end on their own). */
export const KAPPA_LOOP_MS: Partial<Record<KappaAction, number>> = {
  joy: 1600, anger: 1600, sad: 4000, fun: 2000,
  spinpose: 2500, twirl: 2000, bow: 2833, mie: 2833,
  wave: 2000, nod: 1500, shake: 1200, think: 3000, surprise: 2000, sleep: 4000,
  clap: 1500, fistpump: 1500, splash: 2000, almost: 1500, cheerup: 1800,
};

/** For people who ask for less motion: spins and jumps become a nod (the lesson's reactions too), waiting with a hand to the ear stands still, the rest stay. */
const BIG: ReadonlySet<KappaAction> = new Set([
  "joy", "spinpose", "twirl", "bow", "mie", "surprise", ...SHOWS, "doubletake", "paperpanic", "rewrite", "aha", "hanamaru", "medal",
  "clap", "fistpump", "splash", "almost", "cheerup",
]);
export const calmer = (a: KappaAction): KappaAction => (a === "listen" ? "idle" : BIG.has(a) ? "nod" : a);

/** What the in-game money is called (kappa love cucumbers). */
export const COIN = { one: "cucumber", many: "cucumbers" } as const;
export const coins = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? COIN.one : COIN.many}`;
