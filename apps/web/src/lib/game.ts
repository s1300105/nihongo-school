/** The game's shared types: what the database returns about the streak and the cucumbers. */

/** my_game() */
export type Game = {
  streak: number;
  coins: number;
  streak_freezes: number;
  practiced_today: boolean;
};
export const NO_GAME: Game = { streak: 0, coins: 0, streak_freezes: 0, practiced_today: false };

/** What saving a finished activity returns (the database's reward_summary). */
export type Reward = {
  coins: number;
  streak: number;
  streak_before: number;
  due_left?: number; // after a review: what is still due, when it is enough for another one
};

/** my_week(): the last seven days, oldest first, and which of them were studied. */
export type Day = { day: string; studied: boolean };
export type WeekDay = Day & { label: string };

/** The week as a strip of days, each under its letter. */
export const weekStrip = (days: Day[]): WeekDay[] =>
  days.map((d) => ({ ...d, label: new Date(`${d.day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "narrow", timeZone: "UTC" }) }));
