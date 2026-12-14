import { rankName } from "@/lib/rank";

/** The rank as a tile: "N5" in a rounded square. */
export function RankTile({ rank, size = "md" }: { rank: string; size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "size-16 rounded-3xl text-2xl" : size === "md" ? "size-12 rounded-2xl text-lg" : "size-9 rounded-xl text-sm";
  return <span className={`inline-flex shrink-0 items-center justify-center bg-kappa font-black text-white shadow-[0_4px_0_var(--color-kappa-strong)] ${box}`}>{rankName(rank)}</span>;
}
