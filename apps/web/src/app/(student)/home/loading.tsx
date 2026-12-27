import { MapCover } from "@/components/journey/cover";
import { Bone } from "@/components/skeleton";

/** The town's name, the map under its cover (as the map itself starts), and (on wide screens) the cards beside it. */
export default function Loading() {
  return (
    <div role="status" data-loading data-wide className="w-full min-w-0 space-y-6 flat:space-y-2">
      <span className="sr-only">Loading</span>
      <Bone className="h-7 w-56 rounded-xl motion-safe:animate-pulse" />
      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_21rem] xl:items-start xl:gap-6">
        <div className="relative h-[62vh] min-h-[420px] overflow-hidden rounded-3xl border-2 border-stone-200 sm:h-[560px] xl:h-[calc(100dvh-10rem)] xl:max-h-[72rem] xl:min-h-[30rem] flat:h-[calc(100dvh-9.5rem)]! flat:min-h-[13rem]">
          <MapCover />
        </div>
        <div className="hidden space-y-4 motion-safe:animate-pulse xl:block">
          <Bone className="h-28" />
          <Bone className="h-80" />
        </div>
      </div>
    </div>
  );
}
