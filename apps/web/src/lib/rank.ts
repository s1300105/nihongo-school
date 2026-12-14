/** Ranks follow the JLPT, N5 (first) to N1 (last). */
export const RANKS = ["n5", "n4", "n3", "n2", "n1"] as const;
export type Rank = (typeof RANKS)[number];
export const rankName = (r: string | null | undefined) => (r ? r.toUpperCase() : "—");
