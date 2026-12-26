/** The game's fixed parts, shared by pages: league tiers, shop items, daily goals and what the database returns. */

/** League tiers, from the first (0) to the top (5): a kappa's waters, from a puddle to the ocean. */
export const TIERS = [
  { name: "Puddle", color: "from-stone-300 to-stone-400", ring: "ring-stone-300", text: "text-stone-600" },
  { name: "Pond", color: "from-lime-300 to-green-500", ring: "ring-green-300", text: "text-green-700" },
  { name: "Stream", color: "from-cyan-300 to-sky-500", ring: "ring-sky-300", text: "text-sky-700" },
  { name: "River", color: "from-blue-400 to-indigo-500", ring: "ring-indigo-300", text: "text-indigo-700" },
  { name: "Lake", color: "from-violet-400 to-fuchsia-500", ring: "ring-fuchsia-300", text: "text-fuchsia-700" },
  { name: "Ocean", color: "from-amber-300 to-orange-500", ring: "ring-amber-300", text: "text-amber-700" },
] as const;
export const tierOf = (n: number) => TIERS[Math.max(0, Math.min(TIERS.length - 1, n))];

/** How many go up and down at the end of a week (the database's league_moves). */
export function leagueMoves(size: number) {
  return { up: size >= 2 ? Math.max(1, Math.floor(size / 5)) : 0, down: size >= 5 ? Math.max(1, Math.floor(size / 6)) : 0 };
}

export const DAILY_GOALS = [
  { xp: 10, label: "Casual" },
  { xp: 20, label: "Regular" },
  { xp: 30, label: "Serious" },
  { xp: 50, label: "Intense" },
] as const;

/** The shop (prices match the database's buy()). */
export const SHOP = [
  { id: "streak_freeze", name: "Streak freeze", price: 50, max: 2, text: "Keeps your streak for a day you miss." },
  { id: "xp_boost", name: "Double XP", price: 40, max: null, text: "Twice the XP for 15 minutes." },
] as const;
export type ShopItem = (typeof SHOP)[number]["id"];

/** my_game() */
export type Game = {
  streak: number;
  today_xp: number;
  daily_goal: number;
  total_xp: number;
  coins: number;
  streak_freezes: number;
  xp_boost_until: string | null;
  league_tier: number;
  week_xp: number;
  practiced_today: boolean;
};
export const NO_GAME: Game = {
  streak: 0,
  today_xp: 0,
  daily_goal: 20,
  total_xp: 0,
  coins: 0,
  streak_freezes: 0,
  xp_boost_until: null,
  league_tier: 0,
  week_xp: 0,
  practiced_today: false,
};

/** What finish_lesson(), claim_review_xp() and finish_chat() return. */
export type Reward = {
  xp: number;
  coins: number;
  streak: number;
  streak_before: number;
  today_xp: number;
  daily_goal: number;
  achievements: { key: string; title: string; level: number; icon: string }[];
  due_left?: number; // after a review: what is still due, when it is enough for another one
};

/** my_achievements() */
export type Achievement = { key: string; title: string; description: string; icon: string; level: number; levels: number[]; value: number };

/** The next level to reach (or the last one when all are done), and how far along it is. */
export function nextLevel(a: Pick<Achievement, "level" | "levels" | "value">) {
  const target = a.levels[Math.min(a.level, a.levels.length - 1)];
  const done = a.level >= a.levels.length;
  return { target, done, ratio: done ? 1 : Math.min(1, a.value / target) };
}

export function describe(a: Pick<Achievement, "description" | "levels" | "level">) {
  const n = a.levels[Math.min(a.level, a.levels.length - 1)];
  const text = a.description.replace("{n}", String(n));
  // "Finish 1 lessons" → "Finish 1 lesson", "top 3 1 times" → "top 3 once".
  return n === 1 ? text.replace(/ 1 times\b/, " once").replace(/\b1 (\w+)s\b/, "1 $1") : text;
}

/** The days of the streak shown in a week strip: which of the last 7 days had XP. */
export function weekStrip(days: { day: string; xp: number }[]) {
  return days.map((d) => ({ ...d, label: new Date(`${d.day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "narrow", timeZone: "UTC" }) }));
}

export const boostLeft = (until: string | null, now = Date.now()) => (until ? Math.max(0, Math.ceil((new Date(until).getTime() - now) / 60_000)) : 0);
