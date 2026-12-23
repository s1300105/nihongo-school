import { Bone, Outline } from "@/components/skeleton";

/** The town's name, the map, and (on wide screens) the cards beside it. */
export default function Loading() {
  return (
    <Outline className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="w-full min-w-0 space-y-6">
        <Bone className="h-7 w-56 rounded-xl" />
        <div className="h-[62vh] min-h-[420px] rounded-3xl border-2 border-stone-200 bg-[#e6f0ea] sm:h-[560px]" />
      </div>
      <div className="hidden space-y-4 lg:block">
        <Bone className="h-28" />
        <Bone className="h-36" />
        <Bone className="h-28" />
      </div>
    </Outline>
  );
}
