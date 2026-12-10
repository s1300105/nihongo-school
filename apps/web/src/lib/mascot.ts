/**
 * The mascot: its name and art. The art lives in public/mascot/{pose}.svg (see the README there); swap the
 * files to change the character. The name appears in lessons, talks and rewards.
 */
export const MASCOT_NAME = "Kappa";
export const MASCOT_EXT = "svg";
export const POSES = ["happy", "cheer", "wave", "think", "sad", "sleep"] as const;
export type Pose = (typeof POSES)[number];
export const mascotSrc = (pose: Pose) => `/mascot/${pose}.${MASCOT_EXT}`;

/** What the in-game money is called (kappa love cucumbers). */
export const COIN = { one: "cucumber", many: "cucumbers" } as const;
export const coins = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? COIN.one : COIN.many}`;
