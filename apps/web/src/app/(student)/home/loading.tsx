import { MapCover } from "@/components/journey/cover";
import { Bone } from "@/components/skeleton";

/** The town's name, the map under its cover (as the map itself starts), and (on wide screens) the cards beside it. */
export default function Loading() {
  return (
    <div role="status" data-loading className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <span className="sr-only">Loading</span>
      <div className="w-full min-w-0 space-y-6 flat:space-y-2">
        <Bone className="h-7 w-56 rounded-xl motion-safe:animate-pulse" />
        <div className="relative h-[62vh] min-h-[420px] overflow-hidden rounded-3xl border-2 border-stone-200 sm:h-[560px] flat:h-[calc(100dvh-9.5rem)]! flat:min-h-[13rem]">
          <MapCover />
        </div>
      </div>
      <div className="hidden space-y-4 motion-safe:animate-pulse lg:block">
        <Bone className="h-28" />
        <Bone className="h-36" />
        <Bone className="h-28" />
      </div>
    </div>
  );
}
