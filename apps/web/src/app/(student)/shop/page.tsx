import { Snowflake, Zap } from "lucide-react";
import { Cucumber, Tile } from "@/components/game/ui";
import { MascotSays } from "@/components/mascot";
import { requireSession } from "@/lib/auth";
import { boostLeft, SHOP } from "@/lib/game";
import { loadGame } from "@/lib/server/game";
import { BuyButton } from "./buy-button";

const ICON = { streak_freeze: Snowflake, xp_boost: Zap } as const;
const COLOR = { streak_freeze: "bg-sky-50 text-sky", xp_boost: "bg-amber-50 text-xp" } as const;

/** The shop: spend cucumbers on a streak freeze or double XP. */
export default async function Shop() {
  const s = await requireSession();
  const { g } = await loadGame(s);
  const boost = boostLeft(g.xp_boost_until);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-black">Shop</h1>
        <p className="flex items-center gap-2 rounded-2xl border-2 border-stone-200 px-4 py-2 text-xl font-black text-kappa-strong">
          <Cucumber className="size-7" /> {g.coins}
        </p>
      </div>
      <MascotSays character="tanuki" size={104}>
        Earn cucumbers from lessons, achievements and leagues.
      </MascotSays>
      <ul className="space-y-4">
        {SHOP.map((item) => {
          const Icon = ICON[item.id];
          const held = item.id === "streak_freeze" ? g.streak_freezes : null;
          const full = item.max !== null && held !== null && held >= item.max;
          return (
            <li key={item.id}>
              <Tile className="flex flex-wrap items-center justify-end gap-4">
                <span className={`flex size-16 shrink-0 items-center justify-center rounded-2xl ${COLOR[item.id]}`}>
                  <Icon className="size-8" aria-hidden />
                </span>
                <div className="min-w-[7rem] flex-1">
                  <p className="text-lg font-black">{item.name}</p>
                  <p className="text-sm font-bold text-stone-500">{item.text}</p>
                  {held !== null ? <p className="mt-1 text-sm font-extrabold text-sky-700">{held} / {item.max} held</p> : null}
                  {item.id === "xp_boost" && boost ? <p className="mt-1 text-sm font-extrabold text-amber-600">On · {boost} min left</p> : null}
                </div>
                <BuyButton item={item.id} name={item.name} price={item.price} disabled={full || g.coins < item.price} />
              </Tile>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
