import { JourneyMap } from "@/components/journey/map";
import { townOfMap } from "@/lib/journey";

export const metadata = { title: "Journey (preview)" };

/**
 * A preview of the journey map in 3D (docs/旅の構成.md). Progress here is made up.
 * ?map= picks the map: a town ("n5-pond", the default, "n5-market") or "n5" (the older whole region).
 * ?done= how many of its places are done; ?arrive=1 plays the walk in from the town before.
 */
export default async function JourneyPage({
  searchParams,
}: {
  searchParams: Promise<{ kappa?: string; quality?: string; done?: string; map?: string; arrive?: string }>;
}) {
  const { kappa, quality, done, map, arrive } = await searchParams;
  const town = map ? townOfMap(map) : townOfMap("n5-pond");
  const region = map === "n5" ? "n5" : (town?.map ?? "n5-pond");
  const finished = Math.max(0, Math.min(20, Number(done ?? (region === "n5" ? 4 : 2)) || 0)); // a preview: how far you are
  const forced = quality === "high" || quality === "medium" || quality === "low" ? quality : undefined;
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center gap-3 rounded-2xl border-2 border-pink-200 bg-pink-50 px-4 py-3">
        <span className="rounded-xl bg-[#e85d8a] px-3 py-1.5 text-lg font-black text-white shadow-[0_4px_0_#b83b66]">N5</span>
        <div>
          <p className="text-xs font-extrabold tracking-wider text-[#b83b66] uppercase">
            {region === "n5" || !town ? "Spring" : `Spring · Town ${town.number} of 8`}
          </p>
          <h1 className="text-xl font-black">{region === "n5" || !town ? "By the River" : town.name}</h1>
        </div>
      </div>
      <JourneyMap key={region} region={region} kappa3d={kappa !== "2d"} quality={forced} done={finished} arrive={arrive === "1"} />
    </div>
  );
}
